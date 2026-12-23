// 일정 탭(2026-11-27 실험실, 사용자 결정 "캘린더 1단계 계획대로, 간결하게").
// 토스증권(주 단위 줄 + 날짜별 목록 + 분류 칩), 앤트위키(분류, 출처 표기), 네이버(MY 종목만)를 참고해 줄였다.
//  - 시장 일정: 휴장(holidays.json), 장 시간 변경(market_hours.json), 코스피200 만기(둘째 목요일, 휴장이면 앞 영업일). 회차가 이미 쓰는 파일이다.
//  - 종목 일정: 중계기 /v1/events(DART 공시: IR 개최, 잠정실적, 배당 기준일과 지급일). 관심 그룹 전체의 국내 종목 + 삼성전자, SK하이닉스.
//  - 해외 일정(2026-12-08, 7.13 메인 전환, 사용자 결정 '1단계: 만기, MSCI, BOJ, 행사 3개'): event_calendar.json(일본은행, MSCI 분기 리뷰, 반도체 행사). 공식 페이지로 날짜를 확인 못 한 항목은 '날짜 미확인'. 행사는 흐린 점의 '행사' 분류.
//  - 해외 실적일(2026-12-14, 7.30 메인 전환, 사용자 결정 'IR 공지를 주간 점검이 기록'): event_calendar.json 의 EARN(주요종목 12, 미국 현지 날짜).
//    amc(장 마감 뒤)는 한국 다음날로 옮긴다. 미니앱에는 넣지 않는다(!TOSS). 스펙 docs/specs/2026-12-14-us-earnings.md
//  - 경제 일정(2026-12-07, 7.11 메인 전환, 사용자 결정 "CPI, 고용지표까지 한 번에"): macro_events.json(FOMC, 금통위, 미국 CPI, 고용). 미국 일정은 macrocheck.py 가 채운 한국시간(kst)으로 둔다.
import { useEffect, useMemo, useState } from 'react'
import { TOSS, RELAY_OFF } from './toss'
import type { DayData } from '../types'
import { kstDay } from '../lib/fmt'
import { site } from '../lib/site'
import { Card, Cap } from './components/ui/card'
import { Button } from './components/ui/button'
import { cn } from './lib/cn'
import { isKr, loadStore } from './Watch'
import { useNow } from './NowCard'
import { Lead } from './components/ui/lead'
import { NEW } from './lab'

type Kind = 'MKT' | 'IR' | 'EARN' | 'DIV' | 'ECO' | 'EVT'
interface Ev { date: string; kind: Kind; title: string; name?: string; code?: string; rcept_no?: string; approx?: boolean; time?: string; note?: string; src?: string; srcL?: string }
type Filter = 'all' | 'mkt' | 'eco' | 'ir' | 'div' | 'evt'

const DOW = ['일', '월', '화', '수', '목', '금', '토']
// 미니앱 빌드는 종목 일정 중 실적과 IR 만 켠다(2026-12-11, 벤치마킹 후보 3). 배당은 보이지 않아 칩도 뺀다
const IR_L = NEW ? '실적, IR' : '실적·IR'
const FILTERS: [Filter, string][] = [['all', '전체'], ['mkt', '시장'], ['eco', '경제'], ['ir', IR_L], ...(TOSS ? [] : [['div', '배당'] as [Filter, string]]), ['evt', '행사']]
const match = (f: Filter, k: Kind) => f === 'all' || (f === 'mkt' ? k === 'MKT' : f === 'eco' ? k === 'ECO' : f === 'ir' ? k === 'IR' || k === 'EARN' : f === 'evt' ? k === 'EVT' : k === 'DIV')
// 분류 색: 시장은 브랜드, 실적·IR 은 주의색, 배당은 긍정색, 경제는 중립 회색, 행사는 더 흐린 회색(DESIGN.md 의 등락색 빨강, 파랑은 쓰지 않는다)
const DOT: Record<Kind, string> = { MKT: 'bg-brand', IR: 'bg-cautionary', EARN: 'bg-cautionary', DIV: 'bg-positive', ECO: 'bg-fg-2', EVT: 'bg-fg-3' }
const KIND_L: Record<Kind, string> = { MKT: '시장', IR: IR_L, EARN: IR_L, DIV: '배당', ECO: '경제', EVT: '행사' }

interface Macro { kind: string; title: string; et?: string; kst?: string; date?: string; note?: string; src?: string }
/** macro_events.json → 일정. 미국 일정은 kst(한국시간, macrocheck.py 가 채움), 국내는 date */
const SRC_L: Record<string, string> = { FOMC: '연준 일정', CPI: 'BLS 일정', JOBS: 'BLS 일정', BOK: '한국은행 일정' }
function macroEvents(j: { items?: Macro[] }): Ev[] {
  return (j.items || []).flatMap((m) => {
    const at = m.kst || m.date || ''
    if (!/^\d{4}-\d{2}-\d{2}/.test(at)) return []
    return [{ date: at.slice(0, 10), kind: 'ECO' as Kind, title: m.title, time: at.slice(11, 16) || undefined, note: m.note, src: !TOSS && m.src?.startsWith('https://') ? m.src : undefined, name: SRC_L[m.kind] }]
  })
}
interface Extra { kind: string; date: string; end?: string; title: string; note?: string; src?: string; unverified?: boolean; when?: string }
/** event_calendar.json → 일정. 일본은행은 경제, MSCI 는 시장, 행사는 행사 분류. 기간 행사는 첫날에만 '~끝날'로 둔다 */
const XK: Record<string, [Kind, string]> = { BOJ: ['ECO', '일본은행 일정'], MSCI: ['MKT', 'MSCI 일정'], EVENT: ['EVT', '행사 공식 사이트'], EARN: ['EARN', '회사 IR'] }
// 해외 실적(EARN): 미국 장 마감 뒤(amc)는 한국 시각으로 다음날 아침(05~06시)이라 하루 뒤로, 장 시작 전(bmo)은 그날 밤이라 그대로 둔다
const WHEN: Record<string, string> = { amc: '미국 장 마감 뒤', bmo: '미국 장 시작 전' }
function extraEvents(j: { items?: Extra[] }): Ev[] {
  return (j.items || []).flatMap((x) => {
    const k = XK[x.kind]
    if (!k || !/^\d{4}-\d{2}-\d{2}$/.test(x.date || '')) return []
    if (x.kind === 'EARN') {
      if (TOSS) return []
      const note = [x.when && WHEN[x.when], x.note].filter(Boolean).join(', ')
      return [{ date: x.when === 'amc' ? addDays(x.date, 1) : x.date, kind: k[0], title: x.title, note: note || undefined, src: x.src?.startsWith('https://') ? x.src : undefined, srcL: k[1] }]
    }
    const end = x.end && x.end > x.date ? `~${+x.end.slice(5, 7)}/${+x.end.slice(8)}` : ''
    const note = [end, x.note, x.unverified ? '날짜 미확인' : ''].filter(Boolean).join(', ')
    return [{ date: x.date, kind: k[0], title: x.title, note: note || undefined, src: !TOSS && x.src?.startsWith('https://') ? x.src : undefined, srcL: k[1] }]
  })
}
const BASE_CODES = ['005930', '000660']

const toD = (s: string) => new Date(s + 'T00:00:00Z')
const iso = (d: Date) => d.toISOString().slice(0, 10)
const addDays = (s: string, n: number) => { const d = toD(s); d.setUTCDate(d.getUTCDate() + n); return iso(d) }
const dow = (s: string) => toD(s).getUTCDay()
const monday = (s: string) => addDays(s, -((dow(s) + 6) % 7))
// 주차는 그 주 목요일이 든 달 기준(12/7~11 은 목요일 12/10 이라 12월 2주차, 11/30~12/4 는 12월 1주차)
const weekLabel = (mon: string) => { const d = toD(mon); d.setUTCDate(d.getUTCDate() + 3); return `${d.getUTCMonth() + 1}월 ${Math.floor((d.getUTCDate() - 1) / 7) + 1}주차` }

/** 그달 1일, 달 이동 */
const month1 = (s: string) => s.slice(0, 8) + '01'
const addMonths = (s: string, n: number) => { const d = toD(month1(s)); d.setUTCMonth(d.getUTCMonth() + n, 1); return iso(d) }

/** 시장 일정: 휴장, 장 시간 변경, 만기(둘째 목요일, 휴장이면 앞 영업일) */
function marketEvents(hol: Record<string, string>, hrs: Record<string, { open: string; close: string; why?: string }>, from: string, to: string): Ev[] {
  const out: Ev[] = []
  const isHol = (s: string) => dow(s) === 0 || dow(s) === 6 || s in hol
  for (const [d, v] of Object.entries(hol)) if (!d.startsWith('_') && d >= from && d <= to && dow(d) > 0 && dow(d) < 6) out.push({ date: d, kind: 'MKT', title: '국내 휴장' + (typeof v === 'string' && v.length < 20 && !v.includes('자동') ? ` (${v})` : '') })
  for (const [d, v] of Object.entries(hrs)) if (!d.startsWith('_') && d >= from && d <= to) out.push({ date: d, kind: 'MKT', title: `장 시간 변경 ${v.open}~${v.close}${v.why ? ` (${v.why})` : ''}` })
  for (let m = toD(from); m <= toD(to); m.setUTCMonth(m.getUTCMonth() + 1, 1)) {
    const first = iso(new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), 1)))
    let e = addDays(first, ((4 - dow(first) + 7) % 7) + 7)   // 둘째 목요일
    while (isHol(e)) e = addDays(e, -1)
    const mm = toD(e).getUTCMonth() + 1
    if (e >= from && e <= to) out.push({ date: e, kind: 'MKT', title: [3, 6, 9, 12].includes(mm) ? '코스피200 선물, 옵션 동시 만기' : '코스피200 옵션 만기',
      // 6월, 12월 만기 다음 매매일에 코스피200 정기변경이 반영된다(2026-12-08, 7.13)
      note: mm === 6 || mm === 12 ? '다음 매매일 코스피200 정기변경' : undefined })
  }
  return out
}

/** 새 디자인은 첫 탭과 같은 '~요' 와 쉼표로 쓴다(2026-12-23). 이전 디자인은 뒤 글 */
const say = (lab: string, main: string) => (NEW ? lab : main)
const SEP = NEW ? ', ' : ' · '
/** 종목 일정은 종목 이름을 앞에 붙인다 */
const full = (e: Ev) => (e.kind !== 'ECO' && !e.srcL && e.name ? `${e.name} ` : '') + e.title

/** 새 디자인 첫머리의 답: 지금부터 가장 가까운 일정. 오늘 이미 지난 시각의 일정은 뺀다. 분류 고르기와 보는 주에 따라 바뀌지 않는다 */
function NextUp({ all, today, ready }: { all: Ev[]; today: string; ready: boolean }) {
  useNow(60e3)   // 켜 둔 채로 시각이 지나면 다음 것으로 넘긴다
  // 두 쪽 일정이 다 온 뒤에 고른다(먼저 온 것만 보고 틀린 답을 띄웠다 바꾸지 않게). 중계기가 늦으면 5초 뒤 받은 것으로 고른다
  const [late, setLate] = useState(false)
  useEffect(() => { const t = window.setTimeout(() => setLate(true), 5000); return () => window.clearTimeout(t) }, [])
  if (!ready && !(late && all.length)) return <Lead label="다음 일정" big="일정을 받고 있어요" muted />
  const hm = new Date(Date.now() + 9 * 3600e3).toISOString().slice(11, 16)
  // DART 실적과 공시일 일정은 날짜가 공시한 날이라 오늘 것이면 이미 나온 것이다
  const out = (e: Ev) => !!e.rcept_no && (e.kind === 'EARN' || !!e.approx)
  const ahead = all.filter((e) => e.date > today || (e.date === today && !out(e) && (!e.time || e.time > hm)))
  const d = ahead.reduce<string | null>((m, e) => (m == null || e.date < m ? e.date : m), null)
  if (d == null) return <Lead label="다음 일정" big="예정된 일정이 없어요" muted />
  const evs = ahead.filter((e) => e.date === d), e = evs[0], n = (+toD(d) - +toD(today)) / 864e5
  const when = n === 0 ? '오늘' : n === 1 ? '내일' : n === 2 ? '모레' : `${n}일 뒤`
  return <Lead label="다음 일정" big={full(e)}
    sub={<>{when}, {+d.slice(5, 7)}월 {+d.slice(8)}일 {DOW[dow(d)]}요일{e.time && <span className="num"> {e.time}</span>}{e.note?.includes('날짜 미확인') && ', 날짜 미확인'}{e.rcept_no && ', DART 공시 기준'}{evs.length > 1 && `, 같은 날 ${evs.length - 1}건 더`}</>} />
}

export function Schedule({ data }: { data: DayData }) {
  const relay = data.day.relay
  const today = kstDay(Date.now())
  const [mon, setMon] = useState(() => monday(today))
  // 주/월 전환(2026-11-27 실험실, 사용자 요청 '기본은 주간'). 월간은 날짜를 누르면 그날 일정만 아래에 보인다
  const [mode, setMode] = useState<'week' | 'month'>('week')
  const [ym, setYm] = useState(() => month1(today))
  const [sel, setSel] = useState(today)
  const [f, setF] = useState<Filter>('all')
  const [mkt, setMkt] = useState<Ev[]>([])
  const [mktIn, setMktIn] = useState(false)   // 저장소 일정을 받았는지(새 디자인 첫머리가 쓴다)
  const [dart, setDart] = useState<Ev[] | null>(null)
  const [dartErr, setDartErr] = useState('')

  // 관심 그룹 전체의 국내 종목(최대 30) — 이 탭을 열 때 한 번 읽는다
  const codes = useMemo(() => {
    if (TOSS) return BASE_CODES   // 미니앱에는 관심 탭이 없어 기본 두 종목만
    const s = loadStore()
    return [...new Set([...BASE_CODES, ...s.g.flatMap((g) => g.items.map((i) => i[0]).filter(isKr))])].slice(0, 30)
  }, [])

  useEffect(() => {
    let dead = false
    const j = (p: string) => fetch(site(p), { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
    Promise.all([j('holidays.json'), j('market_hours.json'), j('macro_events.json'), j('event_calendar.json')]).then(([h, m, x, y]) => {
      if (!dead) setMkt([...marketEvents(h, m, addDays(today, -400), addDays(today, 400)), ...macroEvents(x), ...extraEvents(y)].sort((a, b) => a.date.localeCompare(b.date) || (a.time || '').localeCompare(b.time || ''))); if (!dead) setMktIn(true)
    })
    return () => { dead = true }
  }, [today])

  useEffect(() => {
    // 2026-12-11(스펙 docs/specs/2026-12-11-score-share-dart.md): 미니앱 빌드도 삼성전자, SK하이닉스의 실적과 IR 일정을 켠다(전에는 꺼 둠).
    // 중계기를 끄는 빌드(VITE_TOSS_LIVE=perp)에서는 부르지 않는다. 미니앱에서는 DART 원문 링크를 글자로만 남긴다(policy.md P4)
    if (RELAY_OFF) { setDart([]); return }
    if (!relay) { setDart([]); setDartErr(say('종목 일정을 못 받았어요. 연결할 주소가 없어요.', '중계기 주소가 없어 종목 일정을 받지 못했습니다.')); return }
    let dead = false
    fetch(relay + '/v1/events?symbols=' + codes.join(','), { cache: 'no-store' })
      .then((r) => { if (!r.ok) throw new Error(r.status === 503 ? say('DART 연결 준비 안 됨', 'DART 키가 중계기에 없습니다.') : 'HTTP ' + r.status); return r.json() })
      .then((j: { items: Ev[] }) => { if (!dead) setDart(TOSS ? j.items.filter((e) => e.kind === 'IR' || e.kind === 'EARN') : j.items) }, (e: Error) => { if (!dead) { setDart([]); setDartErr(say('종목 일정을 못 받았어요', '종목 일정을 받지 못했습니다') + (e.message.startsWith('DART') ? `(${e.message})` : '') + '.') } })
    return () => { dead = true }
  }, [relay, codes])

  const days = [0, 1, 2, 3, 4].map((i) => addDays(mon, i))
  const all = useMemo(() => [...mkt, ...(dart || [])], [mkt, dart])
  const inWeek = (d: string) => d >= days[0] && d <= days[4]
  const shown = all.filter((e) => inWeek(e.date) && match(f, e.kind))
  const byDay = days.map((d) => ({ d, evs: shown.filter((e) => e.date === d) }))
  const thisWeek = mon === monday(today)
  const isMonth = mode === 'month'
  // 월간 칸: 그달 1일이 든 주 월요일부터 마지막 날이 든 주 일요일까지
  const cells = useMemo(() => {
    if (!isMonth) return []
    const end = addDays(addMonths(ym, 1), -1), out: string[] = []
    for (let d = addDays(ym, -((dow(ym) + 6) % 7)); d <= end || dow(d) !== 1; d = addDays(d, 1)) out.push(d)
    return out
  }, [isMonth, ym])
  const selEvs = all.filter((e) => e.date === sel && match(f, e.kind))
  const goMonth = (n: number) => { const m = addMonths(ym, n); setYm(m); setSel(m === month1(today) ? today : m) }
  const setView = (m: 'week' | 'month') => {
    setMode(m)
    if (m === 'month') { const base = thisWeek ? today : mon; setYm(month1(thisWeek ? today : addDays(mon, 3))); setSel(base) }
    else setMon(monday(sel))
  }

  const card = (
    <Card aria-label={isMonth ? '월간 일정' : '이번 주 일정'} className="px-0 sm:px-0">
      <div className="mb-3 flex items-center justify-between gap-2 px-4 sm:px-6">
        <h2 className="min-w-0 text-headline1 font-bold text-fg">{isMonth ? `${+ym.slice(5, 7)}월 일정` : `${weekLabel(mon)} 일정`}</h2>
        <span className="flex shrink-0 items-center gap-1.5">
          <span role="group" aria-label="보기" className={cn('flex bg-fill p-0.5', NEW ? 'rounded-10' : 'rounded-full')}>
            {(['week', 'month'] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setView(m)}
                className={cn('min-h-8 px-3 text-label2 font-semibold', NEW ? 'rounded-sm' : 'rounded-full', mode === m ? 'bg-card text-fg shadow-xs' : 'text-fg-2')}>{m === 'week' ? '주' : '월'}</button>
            ))}
          </span>
          {isMonth ? <>
            <Button variant="assistive" size="small" aria-label="지난달" onClick={() => goMonth(-1)}>‹</Button>
            <Button variant="assistive" size="small" aria-label="다음 달" onClick={() => goMonth(1)}>›</Button>
          </> : <>
            <Button variant="assistive" size="small" aria-label="지난주" onClick={() => setMon(addDays(mon, -7))}>‹</Button>
            <Button variant="assistive" size="small" aria-label="다음 주" onClick={() => setMon(addDays(mon, 7))}>›</Button>
          </>}
        </span>
      </div>
      {((isMonth && ym !== month1(today)) || (!isMonth && !thisWeek)) && (
        <div className="-mt-1 mb-2 px-4 sm:px-6">
          <button type="button" className="text-label2 font-semibold text-fg-2 underline" onClick={() => { if (isMonth) { setYm(month1(today)); setSel(today) } else setMon(monday(today)) }}>{isMonth ? '이번 달로' : '이번 주로'}</button>
        </div>
      )}
      {isMonth && (
        <div className="border-y border-line px-2 py-2 sm:px-4">
          <div className="grid grid-cols-7 text-center text-caption1 text-fg-2">{['월', '화', '수', '목', '금', '토', '일'].map((x) => <span key={x}>{x}</span>)}</div>
          <div className="grid grid-cols-7">
            {cells.map((d) => {
              const out = d.slice(0, 7) !== ym.slice(0, 7)
              const ks = [...new Set(all.filter((e) => e.date === d && match(f, e.kind)).map((e) => DOT[e.kind]))]
              return (
                <button key={d} type="button" onClick={() => setSel(d)} aria-pressed={d === sel}
                  aria-label={`${+d.slice(5, 7)}월 ${+d.slice(8)}일 일정 ${ks.length ? '있음' : '없음'}`}
                  className={cn('flex flex-col items-center gap-0.5 py-1', out && 'opacity-40')}>
                  <span className={cn('num flex size-8 items-center justify-center rounded-full text-label1 font-semibold',
                    d === sel ? 'bg-inverse text-fg-inverse' : d === today ? 'ring-1 ring-fg text-fg' : dow(d) === 0 || dow(d) === 6 ? 'text-fg-2' : 'text-fg')}>{+d.slice(8)}</span>
                  <span className="flex h-1.5 gap-0.5">{ks.map((k) => <span key={k} className={cn('size-1.5 rounded-full', k)} />)}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}
      {/* 주 단위 줄: 날짜마다 분류 점(앤트위키처럼). 누르면 그 날짜로 내려간다 */}
      {!isMonth && <div className="grid grid-cols-5 border-y border-line px-2 py-2 sm:px-4">
        {days.map((d) => {
          const ks = [...new Set(all.filter((e) => e.date === d && match(f, e.kind)).map((e) => DOT[e.kind]))]
          return (
            <a key={d} href={`#day-${d}`} onClick={(e) => { e.preventDefault(); document.getElementById(`day-${d}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }}
              className="flex flex-col items-center gap-1 py-1" aria-label={`${+d.slice(8)}일 ${DOW[dow(d)]}요일 일정 ${ks.length ? '있음' : '없음'}`}>
              <span className="text-caption1 text-fg-2">{d === today ? '오늘' : DOW[dow(d)]}</span>
              <span className={cn('flex size-9 items-center justify-center rounded-full text-body2 font-bold num', d === today ? 'bg-inverse text-fg-inverse' : 'text-fg')}>{+d.slice(8)}</span>
              <span className="flex h-1.5 gap-1">{ks.map((k) => <span key={k} className={cn('size-1.5 rounded-full', k)} />)}</span>
            </a>
          )
        })}
      </div>}
      <div className="flex gap-1.5 overflow-x-auto px-4 py-3 sm:px-6" role="group" aria-label="분류">
        {FILTERS.map(([v, l]) => (
          <button key={v} type="button" aria-pressed={f === v} onClick={() => setF(v)}
            className={cn('min-h-9 shrink-0 rounded-full px-3 text-label2 font-semibold', f === v ? 'bg-inverse text-fg-inverse' : 'bg-fill text-fg-2')}>{l}</button>
        ))}
      </div>
      <div className="px-4 sm:px-6">
        {(isMonth ? [{ d: sel, evs: selEvs }] : byDay.filter((x) => x.evs.length || x.d === today)).map(({ d, evs }) => (
          <section key={d} id={`day-${d}`} className="scroll-mt-4 border-t border-line py-3 first:border-t-0">
            <h3 className="mb-2 flex items-center gap-2 text-label1 font-bold text-fg-2">
              {+d.slice(5, 7)}/{+d.slice(8)} {DOW[dow(d)]}{d === today && <span className="rounded bg-fill px-1.5 py-px text-caption1 font-semibold">오늘</span>}
              {/* 7.21(2026-12-09 사용자 "제미나이 피드백 반영"): 일정 없는 날은 제목 줄 옆 한 줄로 줄여 다음 일정이 첫 화면에 보이게 한다. 메인 전환 7.22 */}
              {!evs.length && <span className="text-body2 font-normal">일정 없음</span>}
            </h3>
            {!evs.length ? null : (
              <ul className="space-y-2.5">
                {evs.map((e, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', DOT[e.kind])} aria-hidden />
                    <div className="min-w-0">
                      <p className="text-body2 font-semibold text-fg">{full(e)}{e.approx && <span className="font-normal text-fg-2"> (공시일)</span>}{e.note && <span className="font-normal text-fg-2"> ({e.note})</span>}</p>
                      <p className="text-caption1 text-fg-2">{KIND_L[e.kind]}{e.time && <>{SEP}한국시간 <span className="num">{e.time}</span></>}{e.rcept_no && <>{SEP}{TOSS ? 'DART 공시' : <a className="underline" href={`https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${e.rcept_no}`} target="_blank" rel="noopener noreferrer">DART 공시</a>}</>}{e.src && <>{SEP}<a className="underline" href={e.src} target="_blank" rel="noopener noreferrer">{e.srcL || e.name || '공식 일정'}</a></>}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
        {!isMonth && !shown.length && !byDay.some((x) => x.d === today) && <p className="border-t border-line py-4 text-body2 text-fg-2">{say('이번 주 일정이 없어요', '이번 주 일정이 없습니다')}</p>}
        {dart == null && <p className="py-2 text-caption1 text-fg-2">{say('종목 일정을 받고 있어요', '종목 일정 받는 중…')}</p>}
        {/* 12px 빨강 글자는 AA 미달(3.44:1)이라 글자는 text-fg, 빨강은 점으로만 */}
        {dartErr && <p className="flex items-center gap-1.5 py-2 text-caption1 text-fg"><span aria-hidden className="size-1.5 shrink-0 rounded-full bg-negative" />{dartErr}</p>}
        <Cap>{TOSS ? '삼성전자, SK하이닉스의 실적과 IR 일정은 DART 공시에서 자동으로 읽어요. 날짜는 금융감독원 DART 공시 원문과 다를 수 있어요.' : say('종목 일정 날짜는 DART 공시에서 자동으로 읽어요. 원문을 같이 확인하세요.', '종목 일정 날짜는 DART 공시에서 자동으로 읽어 원문 확인이 필요합니다')}</Cap>
      </div>
    </Card>
  )
  return NEW ? <div><NextUp all={all} today={today} ready={mktIn && dart != null} />{card}</div> : card
}
