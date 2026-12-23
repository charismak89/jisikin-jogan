// 실험실(labs, 처음 이름 stg) 앱. 메인 App.tsx 를 바탕으로 첫 화면만 바꾼다(2026-11-26).
//  - 머리말을 한 줄로 줄여 첫 카드가 첫 화면 위쪽에 오게 한다(390px 에서 메인은 카드가 약 230px 아래).
//  - 첫 카드(NowCard)는 시간대마다 바뀐다. 기존 전망 카드는 '오늘 브리핑 요약'으로 줄여 아래에 둔다.
//  - '예측 → 실시간' 카드(LiveChart)는 뺐다. 종목 선택과 종목별 전망 구간, 시가 채점은 첫 카드로 옮겼다(2026-11-26)
import { useEffect, useMemo, useRef, useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs'
import { Button } from './components/ui/button'
import type { DayData } from '../types'
import { Live, dropOldKey } from '../lib/live'
import { K20Chart } from './components/K20Chart'
import { Market } from './components/Market'
import { BriefTab } from './components/BriefTab'
import { Feedback } from './components/Feedback'
import { Card } from './components/ui/card'
import { site, versions, vlabel } from '../lib/site'
import { Watch } from './Watch'
import { Schedule } from './Schedule'
import { IconButton } from './components/ui/icon-button'
import { Loading } from './components/ui/skeleton'
import { Disclosure } from './components/ui/disclosure'
import { ValueChip } from './components/ui/chip'
import { ToastProvider } from './components/ui/toast'
import { Badge } from './components/ui/badge'

// 2026-11-27 메인 전환 뒤 메인(vite 기본 모드)과 실험실(--mode labs)이 이 앱을 같이 쓴다. 실험실에서만 띠와 '메인으로'를 보인다
const IS_LABS = import.meta.env.MODE === 'labs'
import { kstDay, md, sg } from '../lib/fmt'
import { NowCard } from './NowCard'
import { Today } from './Today'
import { LAB } from './lab'
import { SkinButton } from './Skin'
import { NightFeed } from './night'
import { frame } from './clock'
import { TOSS, tlog, ALARM_CODE } from './toss'
import { TossShare, ShareCard } from './TossShare'
import { ScoreCard, ScoreLine } from './ScoreCard'
import { TossAlarm } from './TossAlarm'

// 탭 이름과 아래 탭바 아이콘(7.10, 2026-12-07 메인 전환). 아이콘은 1024px 미만에서만 보인다
const NAV: [string, string, React.ReactNode][] = [
  ['dash', LAB ? '오늘' : '대시보드', <><rect x="3" y="3" width="6" height="6" rx="1.5" /><rect x="11" y="3" width="6" height="6" rx="1.5" /><rect x="3" y="11" width="6" height="6" rx="1.5" /><rect x="11" y="11" width="6" height="6" rx="1.5" /></>],
  ...(TOSS ? [] : [['watch', '관심', <path d="m10 2.8 2.2 4.5 4.9.7-3.6 3.5.9 4.9L10 14.1l-4.4 2.3.9-4.9L2.9 8l4.9-.7z" />] as [string, string, React.ReactNode]]),
  ['schedule', '일정', <><rect x="3" y="4" width="14" height="13" rx="2" /><path d="M3 8h14M7 2.5v3M13 2.5v3" /></>],
  ['brief', '브리핑', <><path d="M5 2.5h7l3 3v12H5z" /><path d="M8 9h5M8 12h5M8 15h3" /></>],
]

type Mode = 'system' | 'light' | 'dark'
const MODES: Mode[] = ['system', 'light', 'dark']
const MODE_L: Record<Mode, string> = { system: '시스템', light: '라이트', dark: '다크' }
// 표준 A: 라이트, 다크를 고르면 data-theme 을 적고, 시스템이면 지운다(montage.css 의 prefers-color-scheme 이 정한다).
// 저장 키는 메인과 같은 jj-theme 라 메인에서 고른 테마가 이어진다
const readMode = (): Mode => { try { const v = localStorage.getItem('jj-theme'); return v === 'light' || v === 'dark' ? v : 'system' } catch { return 'system' } }
const applyTheme = (m: Mode) => {
  if (m === 'system') delete document.documentElement.dataset.theme
  else document.documentElement.dataset.theme = m
}

/** 테마는 버튼 하나로 돌린다(시스템 → 라이트 → 다크). 메인의 세 칸 스위치가 모바일 머리말 오른쪽을 차지해서 줄였다 */
function ThemeButton() {
  const [m, setM] = useState<Mode>(readMode)
  const next = () => { const v = MODES[(MODES.indexOf(m) + 1) % 3]; setM(v); try { localStorage.setItem('jj-theme', v) } catch { /* 저장 불가 */ } applyTheme(v) }
  // 실험실 시범(2026-12-07): '테마 시스템' 글자 단추는 상태 이름이 행동처럼 읽혀 아이콘 단추로 줄였다. 누르는 영역 44px
  return (
    <IconButton onClick={next} aria-label={`화면 테마: ${MODE_L[m]} (누르면 바뀜)`} title={`테마 ${MODE_L[m]}`}>
      <ThemeIcon m={m} />
    </IconButton>
  )
}

/** 테마 아이콘: 시스템(반쪽 원), 라이트(해), 다크(달). 선 굵기 1.8, currentColor */
function ThemeIcon({ m }: { m: Mode }) {
  return (
    <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {m === 'light' ? <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></>
        : m === 'dark' ? <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />
        : <><circle cx="12" cy="12" r="8.5" /><path d="M12 3.5v17A8.5 8.5 0 0 0 12 3.5Z" fill="currentColor" /></>}
    </svg>
  )
}

/** 기존 전망 카드의 나머지(결론 3줄, 신호 칩, 브리핑 링크) */
function Summary({ data, onBrief }: { data: DayData; onBrief: () => void }) {
  const s = data.signals
  // EWY 시사는 야간선물이 없는 날(휴장 뒤)에만 보인다 — 47회차 오차가 야간선물의 두 배가 넘었다(2026-11-27)
  const chips: [string, number | null][] = [['야간선물', s.k200n_pct], ...(s.k200n_pct == null ? [['EWY 시사', s.ewy_implied_pct] as [string, number | null]] : []), ['ADR 시사', s.adr_implied_pct]]
  return (
    <Card aria-label="오늘 브리핑 요약">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        {/* 7.12-beta.1(앱인토스 대비, 2026-12-08): AI 가 쓴 카드에 배지(앱인토스 서비스 오픈 정책 2-4 생성형 AI 표시) */}
        <h2 className="flex items-center gap-2 text-headline1 font-bold text-fg">오늘 브리핑 요약<Badge tone="brand"><span className="sr-only">, </span>AI 작성</Badge></h2>
        <span className="text-caption1 text-fg-2">{md(data.issue)} 07:45</span>
      </div>
      <ol className="space-y-2.5">
        {data.concl.map((c, i) => (
          <li key={i} className="flex gap-3 text-body2 leading-snug text-fg">
            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-caption1 font-bold text-fg">{i + 1}</span>
            <span className="font-semibold">{c.h}</span>
          </li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap gap-x-3 gap-y-1 border-t border-line pt-3 text-caption1 text-fg-2">
        {/* 7.9-beta.2: 표준 A ValueChip(라벨과 값 한 쌍) */}
        <div className="flex w-full flex-wrap gap-1.5">{chips.map(([l, v]) => <ValueChip key={l} label={l} value={v == null ? '미확보' : sg(v)} />)}</div>
        <span>시사 = 미국에 상장된 한국 상품 등락을 코스피로 옮긴 값</span>
      </div>
      {/* 실험실 시범: 첫 카드의 '브리핑 보기'와 겹쳐 브리핑으로 가는 길을 여기 하나로 모았다. 글자 링크(13px)를 44px 단추로 */}
      <Button variant="secondary" onClick={onBrief} className="mt-4 min-h-touch w-full">근거와 시나리오 보기 ›</Button>
    </Card>
  )
}

export default function App() {
  const [data, setData] = useState<DayData | null>(null)
  const [err, setErr] = useState('')
  // 관심, 일정 탭(2026-11-27 메인 전환). #watch 나 목록 링크(#w=)로 열면 바로 관심 탭
  const [tab, setTab] = useState(() => (location.hash === '#brief' ? 'brief' : !TOSS && /^#(watch|w=)/.test(location.hash) ? 'watch' : location.hash === '#schedule' ? 'schedule' : 'dash'))

  useEffect(() => {
    fetch(site('day.json'), { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json() })
      .then(setData, () => setErr('오늘 데이터(day.json)가 아직 없습니다. 다음 회차(평일 07:45) 발행부터 보입니다.'))
  }, [])
  useEffect(dropOldKey, [])
  // 미니앱 핵심 지표(toss.ts tlog): 탭마다 세션에 한 번만 보낸다. 미니앱 빌드가 아니면 tlog 가 아무것도 하지 않는다
  const logged = useRef(new Set<string>())
  useEffect(() => {
    if (!TOSS || !data) return
    const name = tab === 'dash' ? 'range_view' : tab === 'brief' ? 'brief_open' : tab === 'schedule' ? 'schedule_open' : null
    if (!name || logged.current.has(name)) return
    logged.current.add(name)
    tlog(name, { issue: data.issue })
  }, [data, tab])
  const live = useMemo(() => (data ? new Live(data.day) : null), [data])
  useEffect(() => (live ? live.start() : undefined), [live])
  // 밤 추종가는 정규장 마감 뒤에만 받는다(장중과 장 전에는 부르지 않는다)
  // 페이지를 장중에 열어 두어도 마감 뒤 1분 안에 받기 시작한다
  const [feed, setFeed] = useState<NightFeed | null>(null)
  useEffect(() => {
    if (!data) return
    const chk = () => { if (Date.now() >= data.day.t_close) setFeed((f) => f ?? new NightFeed(data.day, frame(data.day, Date.now()).base)) }
    chk(); const id = window.setInterval(chk, 60e3)
    return () => window.clearInterval(id)
  }, [data])
  useEffect(() => (feed ? feed.start() : undefined), [feed])
  const past = !!data && kstDay(Date.now()) > data.issue
  const go = (v: string) => { setTab(v); try { history.replaceState(null, '', v === 'brief' ? '#brief' : v === 'watch' ? '#watch' : v === 'schedule' ? '#schedule' : location.pathname + location.search) } catch { /* 무시 */ } window.scrollTo(0, 0) }

  const page = (
    <>
      {/* 실험실 띠: 버전과 메인과의 관계. 두 버전이 같으면 메인과 같은 화면이다(web/versions.json) */}
      {IS_LABS && <div role="note" className="bg-inverse px-4 py-1 text-center text-caption1 font-semibold text-fg-inverse">
        실험실 {vlabel(versions.labs)} · {versions.labs === versions.main ? '메인과 같은 화면입니다' : `메인(${vlabel(versions.main)})과 다른 개발 중 화면`}
        {/* 실험실 시범: '메인으로'를 탭 줄에서 이 띠로 옮겨 탭 줄에는 탭만 둔다 */}
        <a href={site('')} className="ml-2 inline-flex min-h-6 items-center underline underline-offset-2">메인으로</a>
      </div>}
      <div className="mx-auto w-full max-w-[1120px] px-4 pb-28 pt-3 sm:px-6 lg:pb-16">
        {/* 실험실 토스형 첫 화면(2026-12-22): 머리말과 면책 줄도 답과 같은 흰 면에 둔다(1024px 부터는 지금처럼 회색 바탕). 메인은 묶는 상자만 있고 모양은 같다 */}
        <div data-part="head" className={LAB && data && tab === 'dash' ? 'flow-root max-lg:-mx-4 max-lg:-mt-3 max-lg:bg-card max-lg:px-4 max-lg:pt-3 sm:max-lg:-mx-6 sm:max-lg:px-6' : 'flow-root'}>
        <header className={`${LAB && data && tab === 'dash' ? 'mb-1' : 'mb-3'} flex items-center justify-between gap-2`}>
          <div className="min-w-0">
            <div className="text-headline1 font-bold tracking-tight text-fg">개장 전 3분</div>
            {data && <h1 className="truncate text-caption1 font-semibold text-fg-2">제 {data.issue_no} 호 · {LAB ? data.date_label.replace(/^\d{4}년 /, '') : data.date_label}</h1>}
          </div>
          <div data-part="tools" className="flex shrink-0 items-center gap-1.5">
            {/* 앱인토스: 의견은 더보기의 신고 기능이, 테마는 라이트 고정이 맡는다 */}
            {!TOSS && live && live.KRX && <Feedback live={live} tab={tab} />}
            {LAB && <SkinButton />}
            {!TOSS && <ThemeButton />}
            {TOSS && <TossShare />}
          </div>
        </header>
        {/* 7.12(2026-12-08 사용자 결정 "면책은 위, AI 고지는 맨 아래"): 첫 화면 위 한 줄 면책(앱인토스 선례 '내일 주가 미리보기'와 같은 자리). AI 고지는 맨 아래 줄과 AI 작성 배지가 맡는다 */}
        {/* 실험실 웹은 맨 아래로 옮겼다(2026-12-23 KK, 412×689 에서 첫 화면이 잘림). 미니앱은 위 자리 그대로다. 메인 전환 때 LAB 을 지워도 TOSS 조건은 남긴다 */}
        {(TOSS || !LAB) && <p role="note" data-part="note" className="mb-3 rounded-md bg-fill px-3 py-2 text-caption1 leading-relaxed text-fg-2">참고용 정보예요. 투자 권유가 아니에요.</p>}
        </div>
        {TOSS && <AiNotice />}
        {!data ? (
          // 7.9-beta.2: 불러오는 동안은 카드 자리를 먼저 그린다(Skeleton). 실패 글은 그대로
          !err ? <div className="grid grid-cols-1 gap-4 lg:grid-cols-2"><Card><Loading label="오늘 데이터를 불러오는 중" lines={4} /></Card><Card><Loading lines={3} /></Card></div>
          : <Card className="text-center text-body2 text-fg-2">{err || '불러오는 중…'}{!TOSS && <div className="mt-3"><a className="font-bold text-brand-fg" href={site('archive/')}>지난 회차 보기 →</a></div>}</Card>
        ) : (
          <Tabs value={tab} onValueChange={go}>
            {/* 실험실 시범: 탭 줄을 화면 위에 붙이고(sticky) 네 칸을 같은 폭으로 나눠 엄지 영역을 넓혔다(44px)
                7.10(2026-12-07 사용자 결정 "아래 탭바로 옮기기 진행"): 1024px 미만은 화면 아래에 붙이고 아이콘을 단다.
                1024px 부터는 지금처럼 위에 붙는다. 포커스가 탭줄에 가리지 않게 labs.css 의 [data-nav] 가 scroll-padding 을 준다(WCAG 2.4.11) */}
            <div data-part="nav" data-cta={LAB && tab === 'dash' ? '' : undefined} className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg-2/95 px-3 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur lg:sticky lg:top-0 lg:bottom-auto lg:-mx-6 lg:mb-3 lg:border-0 lg:bg-bg-2/90 lg:px-6 lg:py-2">
              <TabsList aria-label="보기 전환" className={`mx-auto grid w-full max-w-[560px] ${TOSS ? 'grid-cols-3' : 'grid-cols-4'} lg:max-w-none`}>
                {/* 탭이 넷이라 360px 에 맞게 '브리핑 전문'을 '브리핑'으로 줄였다(2026-11-27) */}
                {NAV.map(([v, l, icon]) => (
                  <TabsTrigger key={v} value={v} className="flex h-13 flex-col items-center justify-center gap-0.5 px-1 text-label2 lg:h-touch lg:flex-row lg:text-label1">
                    <svg aria-hidden width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="lg:hidden">{icon}</svg>
                    {l}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            <TabsContent value="dash">
              {/* 실험실 토스형 첫 화면(스펙 docs/specs/2026-12-22-toss-style-today.md). 메인 전환 때 아래 옛 배치를 미니앱에 남길지 정한다 */}
              {LAB ? live && <Today data={data} live={live} feed={feed} onBrief={() => { go('brief'); requestAnimationFrame(() => document.querySelector<HTMLElement>('[role=tab][data-state=active]')?.focus({ preventScroll: true })) }} /> : <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start">
                <div className="space-y-4">
                  {/* 시초가 범위 채점(2026-12-11 벤치마킹, 2026-12-12 KK 위치 조정): 맨 위엔 한 줄, 카드는 20거래일 기록 바로 위.
                      2026-12-12 메인 전환 7.28(KK "지식인 조간 실험실도 메인 머지해도될듯"): LAB 조건을 지워 메인 웹에도 나온다 */}
                  <ScoreLine data={data} />
                  {live && <NowCard data={data} live={live} feed={feed} />}
                  <Summary data={data} onBrief={() => go('brief')} />
                  {/* 아침 알림(2026-12-11): 미니앱 빌드에서 ALARM_CODE 가 있을 때만 보인다(12/17 채움, 웹 빌드에는 없음) */}
                  {TOSS && !!ALARM_CODE && <TossAlarm />}
                </div>
                <div className="space-y-4">
                  <ScoreCard data={data} />
                  <K20Chart data={data} />
                  {/* 공유 카드(2026-12-11, 2026-12-12 2단): 채점과 기록을 본 다음에 둔다. 미니앱 빌드에서만 */}
                  {TOSS && <ShareCard />}
                  <Market data={data} />
                  {data.stock_note && <Disclosure summary="시초가 범위 계산 방법" className="px-2">{data.stock_note}</Disclosure>}
                </div>
              </div>}
            </TabsContent>
            {!TOSS && <TabsContent value="watch"><Watch data={data} /></TabsContent>}
            <TabsContent value="schedule"><Schedule data={data} /></TabsContent>
            <TabsContent value="brief"><BriefTab data={data} /></TabsContent>
            {past && <p className="mt-4 px-2 text-center text-caption1 text-fg-2">{md(data.issue)} 회차가 마지막 발행입니다.</p>}
            {/* 7.19(2026-12-09 사용자 결정 "미니앱 링크 먼저"): 웹 방문자를 토스 미니앱으로 보낸다(토스 밖 유입은 광고 조건 500명의 자연 유입에 들어간다).
                문구는 앱인토스 외부 광고 가이드 대표 문구("'토스'에서 [서비스명]을 검색해보세요")를 따른다. intoss:// 링크는 출시 뒤에만 열려 검색 안내로 둔다.
                2026-12-09 미니앱 출시 뒤 메인 전환(7.22). 미니앱 빌드에서는 빠진다 */}
            {!TOSS && <p className="mt-6 rounded-md bg-fill px-3 py-2 text-center text-caption1 leading-relaxed text-fg-2">토스 미니앱으로도 볼 수 있어요. 토스에서 <b className="font-semibold text-fg">개장 전 3분</b>을 검색해 보세요.</p>}
            {/* R2(7.10, 2026-12-07 메인 전환): AI 가 쓴 글이라는 것과 확인할 곳을 맨 아래 면책 줄 위에 둔다(네이버 뉴스 AI 요약, NN/g 2025-12) */}
            <p className="mt-6 px-2 text-center text-caption1 leading-relaxed text-fg-2">범위와 브리핑은 AI가 공개 자료로 평일 07:45에 계산하고 씁니다. 틀릴 수 있으니 출처와 채점 기록을 같이 보세요.</p>
            {TOSS ? <p className="mt-1 px-2 text-center text-caption1 leading-relaxed text-fg-2">투자 권유가 아니고, 실제 거래소 가격과 다를 수 있어요.</p>
            : <p className="mt-1 px-2 text-center text-caption1 leading-relaxed text-fg-2">{LAB ? <span role="note">참고용 정보예요. 투자 권유가 아니에요.<br /></span> : '투자 권유 아님 · '}<a className="underline" href={site('archive/')}>지난 회차</a> · {IS_LABS ? '실험실' : '화면'} {vlabel(IS_LABS ? versions.labs : versions.main)}{!IS_LABS && <> · <a className="underline" href={site('labs/')}>실험실</a></>}</p>}
          </Tabs>
        )}
      </div>
    </>
  )
  // 7.9-beta.2: 토스트(의견 보내기 결과 등)는 화면에 하나만 뜬다
  return <ToastProvider>{page}</ToastProvider>
}

// 앱인토스 정책 2-4(생성형 AI 사전 고지): 미니앱 첫 진입 때 한 번만 보이는 안내. 바텀시트는 진입 즉시 띄우지 말라는 규칙이 있어 화면 안 카드로 둔다.
// 확인을 누르면 이 기기에 기억한다(localStorage). 메인과 실험실 빌드에서는 TOSS 가 상수 false 라 빠진다.
const AI_OK = 'pm3-ai-notice'
function AiNotice() {
  const [show, setShow] = useState(() => { try { return localStorage.getItem(AI_OK) !== '1' } catch { return true } })
  if (!show) return null
  const ok = () => { try { localStorage.setItem(AI_OK, '1') } catch { /* 저장 불가 */ } setShow(false) }
  return (
    <div role="note" className="mb-3 rounded-md border border-line bg-card px-3 py-3">
      <p className="text-body2 font-semibold text-fg">AI가 계산하고 쓴 정보예요</p>
      <p className="mt-1 text-caption1 leading-relaxed text-fg-2">시초가 범위와 브리핑은 AI가 공개 자료로 평일 07:45에 계산하고 씁니다. 틀릴 수 있으니 출처와 채점 기록을 같이 보세요.</p>
      <Button size="small" variant="secondary" className="mt-2" onClick={ok}>확인했어요</Button>
    </div>
  )
}
