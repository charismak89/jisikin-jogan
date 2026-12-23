// 토스형 첫 화면(실험실만, 스펙 docs/specs/2026-12-22-toss-style-today.md). 첫 줄이 답이고 파란 단추는 하나다.
// 시세 계산과 차트는 NowCard 의 build(), Chart, FlowRow 를 그대로 쓰고, 여기서는 문구와 배치만 정한다.
import { useCallback, useEffect, useState } from 'react'
import type { DayData, Ent } from '../types'
import { band, type Live } from '../lib/live'
import { hm, nf, sg } from '../lib/fmt'
import { frame, inMin, minsTo, type Frame, type Phase } from './clock'
import type { NightFeed } from './night'
import { KEY, Chart, FlowRow, build, lvl, useNow, useVer, type Model, type View } from './NowCard'
import { Read } from './Read'
import { recent, ScoreCard } from './ScoreCard'
import { K20Chart } from './components/K20Chart'
import { Market } from './components/Market'
import { ChartSheet } from './components/ChartSheet'
import { FullPage } from './components/FullPage'
import { ZoomButton } from './components/ui/zoom-button'
import { Button } from './components/ui/button'
import { Card } from './components/ui/card'
import { Disclosure } from './components/ui/disclosure'
import { List, ListRow } from './components/ui/list-row'
import { Tick } from './components/ui/tick'
import { tone } from './lib/tone'
import { cn } from './lib/cn'

const DOW = ['일', '월', '화', '수', '목', '금', '토']
/** 2026-12-22 → 12월 22일 */
const kd = (iso: string) => `${+iso.slice(5, 7)}월 ${+iso.slice(8, 10)}일`
/** ms → 12월 21일(월) */
const kdDow = (t: number) => { const d = new Date(t + 9 * 3600e3); return `${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일(${DOW[d.getUTCDay()]})` }
/** 앞 거래일 이름: 발행일 하루 전이면 '어제', 아니면 '12월 18일' */
function prevName(e: Ent, issue: string) {
  const m = /^(\d+)\/(\d+)/.exec(e.prev_label)
  if (!m) return '앞 거래일'
  const y = new Date(Date.parse(issue + 'T00:00:00Z') - 864e5)
  return y.getUTCMonth() + 1 === +m[1] && y.getUTCDate() === +m[2] ? '어제' : `${+m[1]}월 ${+m[2]}일`
}

interface Answer { small: string; big: string; num: boolean; long?: boolean; dir?: number | null; sub?: React.ReactNode; chart: string | null }   // chart: 첫 줄이 말하지 않은 차트 이름. 첫 줄과 같은 값을 그리면 null
const Pct = ({ p, tail = '' }: { p: number; tail?: string }) => <span className={cn('num', tone(p))}>{sg(p)}{tail}</span>

/** 종목을 골랐을 때의 첫 줄(2026-12-23 KK "종목누르기는 이전처럼"). 밤, 새벽, 주말에는 종목 야간시장이 없어 해외 추종가다 */
function stockAnswer(view: View, F: Frame, data: DayData, live: Live, now: number, M: Model, E: Ent): Answer {
  if (view === 'overnight') {
    const has = E.lo_v != null && E.hi_v != null
    return { small: `${F.phase === 'pre' || F.phase === 'live' ? '오늘' : kd(data.issue)} ${E.name} 시초가 범위`, big: has ? `${nf(E.lo_v!)} ~ ${nf(E.hi_v!)}${E.unit}` : '범위를 못 냈어요', num: has, long: true,
      sub: has && M.bigDir != null ? <span className={tone(M.bigDir)}>{prevName(E, data.issue)} 종가보다 <span className="num">{sg(M.bigDir)}</span> 안팎</span> : null, chart: '밤사이 흐름(해외 추종가)' }
  }
  if (view === 'session') return sessionAnswer(data, live, now, M, E)
  return { small: `${E.name} 해외 추종가`, big: M.big, num: true, dir: M.bigDir, sub: M.bigDir == null ? null : <span className="num">{M.level ? `${M.level}, ` : ''}{kd(data.issue)} 종가 대비</span>, chart: null }
}
function sessionAnswer(data: DayData, live: Live, now: number, M: Model, E: Ent): Answer {
  const p = M.bigDir, o = live.openPct(E), krx = live.useKrx(E), done = now >= data.day.t_close
  const open = !krx ? '추종가로 보는 중' : o == null ? '시초가를 기다려요' : E.lo == null || E.hi == null ? `시초가 ${sg(o)}`
    : band(E, o) === '안' ? `시초가 ${sg(o)}는 아침 범위 안` : `시초가는 아침 범위보다 ${band(E, o)}`
  return { small: done ? `${kd(data.issue)} ${E.name} 마감` : `${E.name} 지금`, big: p == null ? '—' : lvl(E, E.prev, p, !krx), num: true, dir: p,
    sub: p == null ? null : <><Pct p={p} />, <span className="num">{open}</span></>, chart: null }
}

/** 스펙 2장 문구 표. M 은 지금 차트가 쓰는 build() 결과 */
function answer(view: View, ph: Phase, F: Frame, data: DayData, live: Live, feed: NightFeed | null, now: number, M: Model): Answer {
  const E = data.day.ent.find((e) => e.key === KEY) ?? data.day.ent[0], f = data.forecast
  if (view === 'overnight') {
    const has = f.low != null && f.high != null
    return { small: `${ph === 'pre' || ph === 'live' ? '오늘' : kd(data.issue)} 코스피 시초가 범위${data.signals.k200n_pct != null ? '(야간선물 기준)' : ''}`,
      big: has ? `${nf(f.low!)} ~ ${nf(f.high!)}` : '범위를 못 냈어요', num: has,
      sub: has && M.bigDir != null ? <span className={tone(M.bigDir)}>{prevName(E, data.issue)} 종가보다 <span className="num">{sg(M.bigDir)}</span> 안팎</span> : null,
      chart: '밤사이 흐름(해외 추종가)' }
  }
  if (view === 'session') return sessionAnswer(data, live, now, M, E)
  const fut = M.badge === '야간선물', q = M.bigDir
  const proxyChart = `해외 추종가, ${kd(data.issue)} 종가 대비`
  if (ph === 'dawn') {
    if (now >= F.nextBrief) return { small: '오늘 코스피 시초가 범위', big: '곧 나와요', num: false, sub: `${hm(F.nextBrief)} 범위를 올리는 중이에요`, chart: fut ? '끝난 야간선물' : proxyChart }
    const at6 = feed?.at(E.key, F.nightEnd), l = feed?.S[E.key].last
    const post = at6 != null && l != null ? l - at6 : null
    return { small: '오늘 코스피 시초가 범위', big: `${hm(F.nextBrief)}에 나와요`, num: false, chart: fut ? '끝난 야간선물' : proxyChart,
      sub: fut && q != null ? <>야간선물은 <Pct p={q} />로 끝났{post != null ? <>고, 그 뒤 추종가는 <Pct p={post} tail="p" /></> : '어요'}</>
        : q != null ? <>밤사이 추종가는 <Pct p={q} />예요</> : null }
  }
  if (ph === 'weekend') return { small: '다음 코스피 시초가 범위', big: `${kdDow(F.nextBrief)} ${hm(F.nextBrief)}에 나와요`, num: false,
    sub: q != null ? <>금요일 마감 뒤 해외 추종가는 <Pct p={q} />예요</> : null, chart: proxyChart }
  if (ph === 'late') return { small: '오늘 코스피 시초가 범위', big: '오늘은 없어요', num: false, sub: '발행 전이거나 쉬는 날이에요', chart: proxyChart }
  // 밤
  if (fut) return { small: '코스피200 야간선물', big: M.big, num: true, dir: q,
    sub: <span className="num">{M.level}, {feed?.fut?.state === 'closed' ? '거래가 끝났어요' : `${hm(F.nightEnd)}까지`}</span>, chart: null }
  const waiting = feed?.fut?.session === data.issue && feed.fut.state === 'waiting'
  return { small: '코스피200 추종가', big: M.big, num: true, dir: q,
    sub: q == null ? null : <span className="num">{M.level ? `${M.level}, ` : ''}{waiting ? '야간선물 첫 체결 전' : `${kd(data.issue)} 종가 대비`}</span>, chart: null }
}

/** 차트 아래 작은 글 한 줄: 상태와 갱신 시각 */
function caption(view: View, ph: Phase, F: Frame, data: DayData, now: number, M: Model) {
  const S = data.day.sess ?? { open: '09:00', close: '15:30', why: null }
  const left = (t: number) => inMin(minsTo(t, now)).replace(' 0분', '')
  const st = ph === 'pre' ? `${S.open} 개장까지 ${left(data.day.t_open)}${S.why ? `, ${S.why}` : ''}`
    : ph === 'live' ? `${S.close}까지 정규장` : ph === 'closed' ? `야간선물은 ${left(F.nightStart)} 뒤에 시작해요` : null
  return [st, view === 'session' && M.foot ? '시세 연결 전' : null, M.fresh].filter(Boolean).join(', ').replace(/ · /g, ', ')
}

const Chevron = () => (
  <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-fg-2"><path d="m9 6 6 6-6 6" /></svg>
)

export function Today({ data, live, feed, onBrief }: { data: DayData; live: Live; feed: NightFeed | null; onBrief: () => void }) {
  const now = useNow(15e3)
  useVer(live); useVer(feed)
  const F = frame(data.day, now), ph = F.phase, K = data.day.ent.find((e) => e.key === KEY) ?? data.day.ent[0]
  const primary: View = ph === 'pre' ? 'overnight' : ph === 'live' || ph === 'closed' ? 'session' : 'proxy'
  const alt: View | null = ph === 'pre' ? null : primary === 'session' ? 'overnight' : 'session'
  const [flip, setFlip] = useState(false)
  useEffect(() => setFlip(false), [ph])
  const view = flip && alt ? alt : primary
  const mk = (v: View, e: Ent) => build(v, ph, F, data, live, feed, now, e)
  // 장중과 마감 뒤에 중계기도 추종가도 못 받으면 build() 는 07:45 때의 추종가를 돌려준다. '지금'이나 '마감' 값이 아니라서 비운다(스펙 3장)
  const seen = (e: Ent) => live.useKrx(e) || live.S[e.key].pts.length > 0
  // 아래 칸에서 고른 종목(코스피가 기본). 새로 고침하면 코스피로 돌아간다(메인 첫 카드와 같다)
  const [sel, setSel] = useState(KEY)
  const E = data.day.ent.find((e) => e.key === sel) ?? K, isK = E.key === K.key
  const M0 = mk(view, E), M = view === 'session' && !seen(E) ? { ...M0, big: '—', bigDir: null } : M0
  const failed = view === 'proxy' ? feed?.ok === false : view === 'session' && !seen(E) && live.liveOK === false
  const A = isK ? answer(view, ph, F, data, live, feed, now, M) : stockAnswer(view, F, data, live, now, M, E)
  const old = ph === 'dawn' || ph === 'weekend' || ph === 'late'   // 화면의 값이 지난 회차 것인 때

  const [zoom, setZoom] = useState(false)   // 지금 차트 크게 보기
  const [page, setPage] = useState<'read' | 'score' | 'market' | null>(null)
  const closeZoom = useCallback(() => setZoom(false), [])
  const closePage = useCallback(() => setPage(null), [])

  // 종목 칸(메인 첫 카드와 같은 세 칸). 추종가인 칸은 아래에 작게 적는다
  const futNow = view === 'proxy' && (isK ? M : mk(view, K)).badge === '야간선물'
  const tiles = M.tiles.map((t) => {
    const e = data.day.ent.find((x) => x.key === t.key)!, p = view === 'session' && !seen(e) ? null : t.p
    return { ...t, p, proxy: p != null && (t.tag != null || (view === 'proxy' && !(t.key === KEY && futNow))) }
  })
  const noVal = view === 'proxy' && feed?.ok === false ? '미확보' : '—'
  const rs = recent(data.k20.rows), hit = rs.filter((r) => r.in_range).length, scored = rs.length >= 10
  const hasK20 = data.k20.rows.filter((r) => r.close != null).length >= 2
  const mkt = ([['K200N', '코스피 야간선물'], ['SOX', '반도체지수(SOX)'], ['USDKRW', '원달러']] as const).flatMap(([k, l]) => { const m = data.market.find((x) => x.key === k); return m ? [{ m, l }] : [] })
  const hasRange = data.forecast.low != null && data.forecast.high != null
  const cta = !data.concl.length ? '브리핑 읽기' : !hasRange && !old ? '오늘 결론 3분에 읽기' : old ? `${kd(data.issue)} 브리핑 읽기` : '왜 이 범위인지 3분에 읽기'
  const openRead = data.concl.length ? () => setPage('read') : onBrief
  // 칸이 한 줄이라 어떤 값인지는 칸 위의 작은 글에 한 번만 쓴다(2026-12-23 KK)
  const px = tiles.filter((t) => t.proxy)
  const tileNote = view === 'overnight' ? '아래 %는 시초가 범위의 가운데' : !px.length ? null : futNow ? '코스피는 야간선물, 종목은 해외 추종가'
    : px.length === tiles.filter((t) => t.p != null).length ? '아래 %는 해외 추종가' : `${px.map((t) => t.name).join(', ')} 추종가`
  const cap = [caption(view, ph, F, data, now, M), tileNote].filter(Boolean).join(', ')
  const proxyBadge = M.badge === '추종가' || (view === 'session' && !!M.foot && seen(E))

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
      <section aria-label="지금 시장" data-part="answer" className="-mx-4 rounded-b-2xl bg-card px-4 pb-5 sm:-mx-6 sm:px-6 lg:mx-0 lg:rounded-lg lg:p-6 lg:shadow-xs lg:ring-1 lg:ring-line-2">
        <div className="flex min-h-touch items-center justify-between gap-2">
          <h2 className="min-w-0 text-label1 font-semibold text-fg-2">{A.small}</h2>
          {alt && <Button variant="assistive" size="small" onClick={() => setFlip((v) => !v)}
            className="relative shrink-0 after:absolute after:-inset-1.5">⇆ {flip ? '돌아가기' : primary === 'session' ? '아침 범위' : isK ? '낮 코스피' : '낮 시세'}</Button>}
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className={cn('min-w-0 font-bold tracking-tight', A.num ? (A.long ? 'num text-title3' : 'num text-display3') : 'text-title3', A.big.startsWith('—') && 'text-fg-2', view === 'proxy' && A.num && tone(A.dir))}>
            <Tick key={view + A.small} value={A.num && typeof A.dir === 'number' ? A.dir : null}>{A.big}</Tick>
          </p>
          <ZoomButton onClick={() => setZoom(true)} tight={A.long || view === 'overnight'} />
        </div>
        {A.sub && <p className="mt-0.5 text-body1 font-semibold text-fg-2">{A.sub}</p>}
        {view === 'overnight' && data.post_note && <p className="mt-2 rounded-md bg-cautionary-subtle px-3 py-2 text-label2 leading-snug text-fg">{data.post_note.text}</p>}

        {A.chart && <h3 className="mt-2 text-caption1 font-semibold text-fg-2">{A.chart}</h3>}
        <Chart M={M} now={now} empty={failed ? '시세를 못 받았어요' : undefined} />
        {(cap || proxyBadge) && <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-caption1 text-fg-2">
          {proxyBadge && <span className="rounded-full border border-line px-2 py-0.5 font-bold">추종가</span>}<span className="num">{cap}</span>
        </p>}
        <div role="group" aria-label="차트 종목 고르기" className="mt-3 grid grid-cols-3 gap-1.5">
          {tiles.map((t) => (
            <button key={t.key} type="button" aria-pressed={t.key === E.key} onClick={() => setSel(t.key)}
              className={cn('flex min-h-touch min-w-0 flex-wrap items-center justify-center gap-x-0.5 rounded-md bg-card px-0.5 py-1 min-[25rem]:gap-x-1 leading-tight transition-colors duration-(--motion-fast) ease-standard hover:bg-fill', t.key === E.key ? 'ring-2 ring-brand' : 'ring-1 ring-line-2')}>
              <span className="text-caption1 font-semibold text-fg-2">{t.name.replace(/^SK/, '')}</span>
              <b className={cn('num text-label1', tone(t.p))}>{t.p == null ? noVal : sg(t.p)}</b>
              <span className="sr-only">{t.p == null ? '' : view === 'overnight' ? '범위 가운데' : t.proxy ? '추종가' : futNow ? '야간선물' : ''}</span>
            </button>
          ))}
        </div>
        {/* 수급은 어느 시간대, 어느 차트를 보든 나온다(2026-12-23 KK). 60초마다 다시 받아 개장 전 값이 '오늘'로 남지 않게 한다(회차 없는 날, 숨긴 탭 포함) */}
        <FlowRow relay={data.day.relay} issue={data.issue} live show anyDay={{ tOpen: data.day.t_open }} />
        <button type="button" data-part="cta" onClick={openRead}
          className="mt-3 flex h-14 w-full items-center justify-center rounded-lg bg-brand-btn px-4 text-body1 font-bold text-on-brand transition-[filter,scale] duration-(--motion-fast) ease-standard hover:brightness-95 active:scale-[0.98]">{cta}</button>
        {/* 글래스 스킨(휴대폰)에서만 보이는 떠 있는 단추. 그때 위 단추는 숨는다(skin.css) */}
        <button type="button" data-part="cta-float" onClick={openRead}>
          <b className="font-bold">{data.concl.length ? '3분 읽기' : '브리핑'}</b>
          <span className="font-semibold">{old ? `${kd(data.issue)} 결론` : data.concl.length ? '오늘 결론' : '읽기'}</span>
        </button>
      </section>

      <div className="space-y-4">
        {(scored || hasK20) && (
          <button type="button" onClick={() => setPage('score')} className="flex w-full items-center gap-3 rounded-lg bg-card p-5 text-left shadow-xs ring-1 ring-line-2 transition-colors duration-(--motion-fast) ease-standard hover:bg-fill sm:p-6">
            <span className="min-w-0 flex-1">
              <span className="block text-body2 font-bold text-fg">{scored ? <>지난 <span className="num">{rs.length}</span>번 중 <span className="num">{hit}</span>번 범위 안<span className="font-semibold text-fg-2">, 과거 기록</span></> : '코스피 20거래일 기록'}</span>
              {scored && <span aria-hidden className="mt-2 flex gap-1.5">{rs.map((r) => <span key={r.date} className={cn('size-2.5 rounded-full', r.in_range ? 'bg-fg' : 'ring-[1.5px] ring-inset ring-fg-3')} />)}</span>}
            </span>
            <Chevron />
          </button>
        )}

        {data.market.length > 0 && (
          <Card aria-label="간밤 시장" className="pb-2 sm:pb-3">
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
              <h2 className="text-headline1 font-bold text-fg">간밤 시장</h2>
              <span className="text-label2 text-fg-2">{data.global_tag}</span>
            </div>
            <List label="간밤 시장 세 가지" className="divide-y-0">
              {mkt.map(({ m, l }) => {
                const has = m.close != null && m.pct != null
                return <ListRow key={m.key} title={l} sub={m.key === 'K200N' && m.asof ? `${m.asof} 마감` : undefined}
                  value={<span className={tone(has ? m.pct : null)}>{has ? sg(m.pct!) : m.close != null && m.asof ? m.asof : '미확보'}</span>}
                  valueSub={<span className="text-fg-2">{m.close != null ? nf(m.close, 2) : '—'}</span>} />
              })}
            </List>
            <button type="button" onClick={() => setPage('market')} className="mt-1 flex min-h-touch w-full items-center justify-center gap-1 rounded-10 text-label1 font-semibold text-fg-2 hover:bg-fill hover:text-fg">모두 보기<Chevron /></button>
          </Card>
        )}
        <Disclosure summary="시초가 범위 계산 방법" className="px-2">
          <p>{data.signals.k200n_pct != null ? '코스피 범위는 야간선물 등락률에 마감 뒤 추종가 변화의 절반을 더해 가운데를 잡고, 야간선물이 크게 움직인 날일수록 넓혀요. 월요일에는 주말에 추종가가 움직인 만큼 더 넓혀요.'
            : '코스피 범위는 야간선물이 없는 날이라 미국 시장 신호를 보고 평소보다 넓게 잡았어요.'}</p>
          <p className="mt-2">{data.stock_note || '종목 범위는 야간선물과 해외 추종가의 평균에 최근 오차를 더하고 뺀 값이에요.'}</p>
        </Disclosure>
      </div>

      {page === 'read' && <Read data={data} dateLabel={kd(data.issue)} onClose={closePage} onBrief={onBrief} />}
      {page === 'score' && <FullPage title={scored ? '채점 기록' : '코스피 20거래일 기록'} onClose={closePage}><ScoreCard data={data} /><K20Chart data={data} /></FullPage>}
      {page === 'market' && <FullPage title="간밤 시장" onClose={closePage}><Market data={data} /></FullPage>}
      {zoom && <ChartSheet onClose={closeZoom} spec={{ kind: 'line', title: M.label, note: [M.note, M.fresh].filter(Boolean).join(', ') || null,
        pts: M.lines, x0: M.x0, x1: M.x1, band: M.band ? { lo: M.band.lo, hi: M.band.hi } : null, pin: M.pin ?? null, us: M.us,
        level: view === 'session' ? (p: number) => lvl(E, E.prev, p, false) : undefined, candles: M.cand ?? null }} />}
    </div>
  )
}
