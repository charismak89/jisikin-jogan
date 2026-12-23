// 첫 카드(시험 화면, 2026-11-26). 앤트위키 홈 첫 카드처럼 시간대마다 문구, 배경, 차트가 바뀐다.
// 앤트위키에 없는 것: 07:45 예측 구간 띠, 시가 채점, 야간선물 마감(06:00) 뒤 움직임, 주말 추종가.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { DayData, Ent, Ohlc, Pt } from '../types'
import type { Live } from '../lib/live'
import { band } from '../lib/live'
import { arrow, hm, kstDay, md, nf, sg, tk } from '../lib/fmt'
import { at, dayLabel, frame, inMin, minsTo, type Frame, type Phase } from './clock'
import type { NightFeed } from './night'
import { tone } from './lib/tone'
import { RELAY_OFF } from './toss'
import { NEW } from './lab'
import { usSessions, type UsSess } from './usmarket'
import { Button } from './components/ui/button'
import { ChartSheet } from './components/ChartSheet'
import { ZoomButton } from './components/ui/zoom-button'
import { Tick } from './components/ui/tick'

export type View = 'session' | 'overnight' | 'proxy'
type Sky = 'dawn' | 'day' | 'dusk' | 'night'
interface Mark { t: number; label: string; name?: string }   // name 이 있으면 시각 아래에 이름을 한 줄 더 쓴다(새 디자인)
export interface Model {
  sky: Sky; status: string; dot: 'live' | 'calm' | 'night'
  label: string; big: string; bigDir: number | null; level?: string; badge?: string
  note?: string | null; foot?: string | null
  lines: Pt[]; x0: number; x1: number; band?: { lo: number; hi: number; from: number; to?: number } | null
  marks: Mark[]; us?: UsSess[]; pin?: { t: number; p: number; label: string } | null
  tiles: { key: string; name: string; p: number | null; tag: string | null }[]
  fresh: string | null
  cand?: Ohlc[] | null   // 크게 보기 캔들(실험실, 2026-11-27). 없으면 선만
}

export const KEY = 'KOSPI'
const SKY: Record<Phase, Sky> = { pre: 'dawn', live: 'day', closed: 'dusk', night: 'night', dawn: 'dawn', weekend: 'dawn', late: 'day' }

export function useNow(ms: number) {
  const [n, setN] = useState(() => Date.now())
  useEffect(() => { const id = window.setInterval(() => setN(Date.now()), ms); return () => window.clearInterval(id) }, [ms])
  return n
}
export function useVer(src: { subscribe(fn: () => void): () => void } | null) {
  const [, set] = useState(0)
  useEffect(() => (src ? src.subscribe(() => set((v) => v + 1)) : undefined), [src])
}

/** 발행일 정규장 종가(%) — 토스 1분봉 마지막 값, 없으면 추종가 */
const closePct = (live: Live, e: Ent) => { const s = live.sessPts(e); return s.length ? s[s.length - 1][1] : null }

/** 종목 값 표시: 코스피는 지수(소수 2자리), 종목은 호가 단위 원. 추정치는 ≈ */
export const lvl = (e: Ent, base: number, p: number, approx: boolean) =>
  (approx ? '≈' : '') + (e.key === KEY ? nf(base * (1 + p / 100), 2) : nf(tk(e, base * (1 + p / 100)), 0) + (e.unit || ''))

/** 실험실 시간 축(2026-12-23 KK): 눈금마다 시각과 이름을 쓰고 미국 정규장 시작과 마감을 넣는다. 마감이 다른 눈금과 같은 시각이면 하나로 합친다 */
function axis(x0: number, x1: number, own: [number, string][]): { marks: Mark[]; us: UsSess[] } {
  const us = usSessions(x0, x1), marks: Mark[] = own.map(([t, name]) => ({ t, label: hm(t), name }))
  us.forEach((s) => ([[s.open, '미국장 시작'], [s.close, '미국장 마감']] as const).forEach(([t, name]) => {
    const same = marks.find((m) => Math.abs(m.t - t) < 6e5)
    if (same) same.name = name; else if (t >= x0 && t <= x1) marks.push({ t, label: hm(t), name })
  }))
  return { marks, us }
}

export function build(view: View, ph: Phase, F: Frame, data: DayData, live: Live, feed: NightFeed | null, now: number, E: Ent): Model {
  const D = data.day, isK = E.key === KEY
  const S = D.sess ?? { open: '09:00', close: '15:30', prev_close: '15:30', why: null }
  // 중계기 /v1/night(한국투자증권 야간선물)가 이 발행일 밤 세션 값을 주는지
  const fu = feed?.fut
  const futOK = !!fu && fu.session === data.issue && (fu.state === 'live' || fu.state === 'closed') && fu.pts.length > 0 && fu.pct != null
    && (ph === 'night' || ph === 'dawn' || ph === 'closed')
  const status = {
    pre: `${S.open} 개장까지 ${inMin(minsTo(D.t_open, now))}${S.why ? ` · ${S.why}` : ''}`,
    live: `정규장 · ${S.close}까지`,
    closed: `정규장 마감 · 야간선물 ${inMin(minsTo(F.nightStart, now))} 뒤`,
    night: futOK ? '야간선물 거래 중 · 06:00까지' : '밤 · 해외 추종가',
    dawn: now < F.nextBrief ? `야간선물 마감 · ${hm(F.nextBrief)} 전망 준비 중` : `${hm(F.nextBrief)} 전망 올리는 중`,
    weekend: `주말 · ${dayLabel(F.nextBrief)} ${hm(F.nextBrief)} 전망`,
    late: '오늘 전망 없음 · 발행 전이거나 휴장일',
  }[ph]
  // 주말과 회차 없는 날은 시계로 하늘을 정한다(18:00~06:00 밤)
  const hr = new Date(now + 9 * 3600e3).getUTCHours()
  const sky: Sky = ph === 'weekend' || ph === 'late' ? (hr >= 18 || hr < 6 ? 'night' : 'day') : SKY[ph]
  const dot = ph === 'live' ? 'live' : sky === 'night' ? 'night' : 'calm'
  // 코스피 전망 중심은 메인 화면(Hero)과 같은 forecast 값, 종목은 ent 구간
  const center = (e: Ent) => {
    const f = data.forecast
    if (e.key === KEY && f.low_pct != null && f.high_pct != null) return (f.low_pct + f.high_pct) / 2
    return e.lo != null && e.hi != null ? (e.lo + e.hi) / 2 : null
  }
  const tiles = (pick: (e: Ent) => number | null, tag: (e: Ent) => string | null) =>
    D.ent.map((e) => ({ key: e.key, name: e.name, p: pick(e), tag: tag(e) }))
  const base = { sky, status, dot } as const

  if (view === 'overnight') {
    const f = data.forecast, s = data.signals, c = center(E)
    return { ...base,
      label: `${md(data.issue)} ${S.open} ${E.name} 시초가 범위(야간선물 기준)`, big: c != null ? `${sg(c)} 안팎` : '범위 없음', bigDir: c,
      level: isK ? (f.low != null && f.high != null ? `${nf(f.low)} ~ ${nf(f.high)}` : undefined)
        : E.lo_v != null && E.hi_v != null ? `${nf(E.lo_v)} ~ ${nf(E.hi_v)}${E.unit}` : undefined,
      note: isK ? (s.k200n_pct != null ? `야간선물 ${sg(s.k200n_pct)}${s.k200n_asof ? ` · ${s.k200n_asof} 마감` : ''}` : '야간선물 미확보')
        : `${E.prev_label} 종가 ${nf(E.prev)}${E.unit}`,
      foot: data.post_note?.text ?? null,
      lines: [...E.path, ...live.tailPts(E).map((b) => [b[0], b[1]] as Pt)], x0: D.t_prev, x1: D.t_open,
      band: E.lo != null && E.hi != null ? { lo: E.lo, hi: E.hi, from: D.t_open - (D.t_open - D.t_prev) * 0.06 } : null,
      marks: [{ t: D.t_prev, label: `${S.prev_close} 마감` }, { t: D.t_night, label: `야간 ${hm(D.t_night)}` }, { t: D.t_open, label: `${S.open} 개장` }],
      ...(NEW && axis(D.t_prev, D.t_open, [[D.t_prev, '마감'], [D.t_night, '야간 마감'], [D.t_open, '개장']])),
      pin: E.night != null ? { t: D.t_night, p: E.night, label: '야간선물' } : null,
      tiles: tiles(center, () => null),
      fresh: `${data.signals.perp_asof ?? '07:45'} 회차`,
    }
  }
  if (view === 'session') {
    // 개장 전 '—' 는 코스피만(지수는 장 전 거래가 없다). 종목은 08:00 부터 NXT 실제가가 있어 그대로 보인다(live.ts preOpen).
    // 코스피 추정치(≈)는 토스 시세가 없을 때(!krx)뿐이다. 종목은 approx 가 아니다
    const p = live.preOpen(E) ? null : live.lastPct(E), o = live.openPct(E), krx = live.useKrx(E)
    const done = now >= D.t_close
    return { ...base,
      label: `${E.name} · ${done ? `${md(data.issue)} 마감` : '실시간'}`, big: p == null ? '—' : sg(p), bigDir: p,
      level: p == null ? undefined : lvl(E, E.prev, p, !krx),
      note: o != null && E.lo != null ? `시가 ${sg(o)} · 07:45 범위 ${band(E, o)}` : `07:45 범위 ${E.lo != null && E.hi != null ? `${sg(E.lo)} ~ ${sg(E.hi)}` : '없음'}`,
      foot: krx ? null : '시세 연결 전 · 추종가',
      lines: live.sessPts(E).map((b) => [b[0], b[1]] as Pt), x0: D.t_open, x1: D.t_close,
      band: E.lo != null && E.hi != null ? { lo: E.lo, hi: E.hi, from: D.t_open, to: D.t_open + (D.t_close - D.t_open) * 0.1 } : null,
      marks: [{ t: D.t_open, label: `${S.open} 개장` }, { t: D.t_open + 3 * 3600e3, label: '정오' }, { t: D.t_close, label: `${S.close} 마감` }],
      ...(NEW && axis(D.t_open, D.t_close, [[D.t_open, '개장'], [at(data.issue, 0, '12:00'), '정오'], [D.t_close, '마감']])),
      pin: o != null ? { t: D.t_open + 6e4, p: o, label: '시가' } : null,
      tiles: tiles((e) => (live.preOpen(e) ? null : live.lastPct(e)), (e) => (live.useKrx(e) ? null : '추종가')),
      fresh: done ? null : krx ? '15초마다' : null,
      cand: live.sessOhlc(E),
    }
  }
  // 코스피 + 야간선물(중계기 /v1/night, 이 발행일 밤 세션)이 있으면 실제 야간선물로 그린다. 주말과 회차 없는 날은 추종가(야간선물이 없는 시간까지 이어서 본다)
  const useFut = isK && futOK
  if (useFut && fu) {
    const x1 = F.nightEnd, done = fu.state === 'closed' && now >= F.nightEnd   // 밤 도중 closed(조기 종료 등)는 '06:00 마감'이라 쓰지 않는다
    const endLabel = (now - F.nightEnd > 864e5 / 2 ? dayLabel(F.nightEnd) + ' ' : '') + hm(F.nightEnd) + ' 마감'   // 월요일 새벽은 토 06:00 에 끝난 금요일 세션
    const postP = feed!.S[E.key].last, at6 = feed!.at(E.key, F.nightEnd)
    const post = done && postP != null && at6 != null ? postP - at6 : null
    return { ...base,
      label: done ? `코스피200 야간선물 · ${endLabel}` : '코스피200 야간선물', badge: '야간선물',
      big: sg(fu.pct as number), bigDir: fu.pct, level: nf(fu.last as number, 2),
      note: post != null ? `마감 뒤 해외 추종가 ${sg(post)}p` : done ? `${endLabel}값` : fu.state === 'closed' ? '야간선물 거래가 끝났습니다' : `주간 종가 ${nf(fu.base as number, 2)} 대비`,
      foot: null,
      lines: fu.pts, x0: F.nightStart, x1,
      band: null,
      marks: [{ t: F.nightStart, label: '18:00' }, { t: F.usOpen, label: `미국장 ${hm(F.usOpen)}` }, { t: F.nightEnd, label: '06:00' }],
      ...(NEW && axis(F.nightStart, x1, [[F.nightStart, '야간 시작'], [F.nightEnd, '야간 마감']])),
      pin: null,
      tiles: tiles((e) => (e.key === KEY ? fu.pct : feed?.S[e.key].last ?? null), () => null),
      fresh: done ? endLabel : fu.asof ? `${hm(fu.asof)} 기준${fu.state === 'live' ? ' · 10초마다' : ''}` : null,
      cand: fu.ohlc.length ? fu.ohlc : null,
    }
  }
  // proxy — 발행일 마감 대비 밤 추종가
  const st = feed?.S[E.key], q = st?.last ?? null
  const waiting = isK && fu && fu.session === data.issue && fu.state === 'waiting' && ph === 'night'
  const cl = closePct(live, E)
  const x1 = ph === 'night' || ph === 'closed' ? F.nightEnd : Math.max(now, F.nightEnd)
  const post = feed && (ph === 'dawn' || ph === 'weekend' || ph === 'late') ? (() => { const a = feed.at(E.key, F.nightEnd); return a != null && q != null ? q - a : null })() : null
  return { ...base,
    label: `${isK ? '코스피200' : E.name} 추종가 · ${md(data.issue)} ${S.close} 대비`, badge: '추종가', big: q == null ? (feed?.ok === false ? '미확보' : '—') : sg(q), bigDir: q,
    level: q != null && cl != null ? lvl(E, E.prev * (1 + cl / 100), q, true) : undefined,
    note: post != null ? `야간선물 마감(${now - F.nightEnd > 864e5 / 2 ? dayLabel(F.nightEnd) + ' ' : ''}${hm(F.nightEnd)}) 뒤 ${sg(post)}p`
      : !isK ? '야간시장 없음 · 해외 추종가' : waiting ? '야간선물 첫 체결 전' : null,
    foot: null,
    lines: st?.pts ?? [], x0: F.base, x1,
    band: null,
    marks: [{ t: F.base, label: `${S.close} 마감` }, { t: F.nightStart, label: '18:00' }, { t: F.usOpen, label: `미국장 ${hm(F.usOpen)}` }, { t: F.nightEnd, label: '06:00' },
      ...(x1 > F.nightEnd + 3600e3 ? [{ t: x1, label: '지금' }] : [])],
    ...(NEW && axis(F.base, x1, [[F.base, '마감'], [F.nightStart, '야간 시작'], [F.nightEnd, '야간 마감'], ...(x1 > F.nightEnd + 3600e3 ? [[x1, '지금'] as [number, string]] : [])])),
    pin: null,
    tiles: tiles((e) => (e.key === KEY && futOK && fu ? fu.pct : feed?.S[e.key].last ?? null), () => null),
    fresh: st?.lastT ? `${hm(st.lastT)} 기준${feed && feed.fails >= 3 ? ' · 지연' : ''}` : null,
    cand: st?.ohlc.length ? st.ohlc : null,
  }
}

export function NowCard({ data, live, feed }: { data: DayData; live: Live; feed: NightFeed | null }) {
  const now = useNow(15e3)
  useVer(live); useVer(feed)
  const F = frame(data.day, now), ph = F.phase
  const primary: View = ph === 'pre' ? 'overnight' : ph === 'live' || ph === 'closed' ? 'session' : 'proxy'
  const alt: View | null = ph === 'pre' ? null : primary === 'session' ? 'overnight' : 'session'
  const [flip, setFlip] = useState(false)
  useEffect(() => setFlip(false), [ph])
  const view = flip && alt ? alt : primary
  // 아래 칸에서 고른 종목(코스피가 기본). 새로 고침하면 코스피로 돌아간다
  const [sel, setSel] = useState(KEY)
  const E = data.day.ent.find((e) => e.key === sel) ?? data.day.ent[0]
  const M = build(view, ph, F, data, live, feed, now, E)
  const name = (v: View) => (v === 'overnight' ? '밤사이' : v === 'proxy' ? '밤 추종가' : ph === 'live' ? '코스피' : '낮 코스피')
  const otherLabel = alt ? name(flip ? primary : alt) : ''
  const [big, setBig] = useState(false)
  const closeBig = useCallback(() => setBig(false), [])

  return (
    <section aria-label="지금 시장" data-sky={M.sky} className="sky relative overflow-hidden rounded-lg p-4 shadow-xs ring-1 ring-line-2 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <div className={`flex min-w-0 items-center gap-1.5 font-semibold text-fg-2 text-label2 max-[380px]:text-caption1`}>
          <span aria-hidden className={`sky-dot sky-dot-${M.dot} size-2 shrink-0 rounded-full`} />
          <span className="min-w-0 leading-snug">{M.status}</span>
        </div>
        {alt && (
          <Button variant="assistive" size="small" onClick={() => setFlip((v) => !v)} aria-pressed={flip}
            className="shrink-0" aria-label={`${otherLabel} 보기`}>⇆ {otherLabel}</Button>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        {/* 7.21(2026-12-09 사용자 "제미나이 피드백 반영"): 390px 에서 제목이 '크게 보기'에 밀려 잘리던 것을 두 줄까지 감싸게 한다(문구는 심사 결과까지 그대로). 메인 전환 7.22 */}
        <div className="min-w-0 text-caption1 font-semibold text-fg-2 break-keep">{M.label}</div>
        <ZoomButton onClick={() => setBig(true)} />
      </div>
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className={`num text-title1 font-bold leading-tight tracking-tight ${M.bigDir == null ? 'text-fg' : tone(M.bigDir)}`}>
          {M.bigDir != null && view !== 'overnight' && <span className="text-headline1">{arrow(M.bigDir)}</span>}
          {/* 7.9-beta.2: 값이 바뀐 순간 옅은 등락색으로 400ms 깜빡인다(표준 A Tick). 보기나 지표가 바뀌면 key 로 새로 시작해 칠하지 않는다 */}
          <Tick key={view + M.label} value={typeof M.bigDir === 'number' ? M.bigDir : null}>{M.big}</Tick>
        </span>
        {M.level && <span className="num text-body2 font-bold text-fg-2">{M.level}</span>}
        {M.badge && <span className="rounded-full border border-line px-2 py-0.5 text-caption1 font-bold text-fg-2">{M.badge}</span>}
      </div>
      {M.note && <div className="text-label2 font-semibold text-fg-2">{M.note}</div>}

      <Chart M={M} now={now} />
      {big && <ChartSheet onClose={closeBig} spec={{ kind: 'line', title: M.label, note: [M.note, M.fresh].filter(Boolean).join(', ') || null,
        pts: M.lines, x0: M.x0, x1: M.x1, band: M.band ? { lo: M.band.lo, hi: M.band.hi } : null, pin: M.pin ?? null,
        level: view === 'session' ? (p: number) => lvl(E, E.prev, p, false) : undefined, candles: M.cand ?? null }} />}

      <div role="group" aria-label="차트 종목 고르기" className="mt-3 grid grid-cols-3 gap-1.5">
        {M.tiles.map((t) => (
          <button key={t.key} type="button" aria-pressed={t.key === E.key} onClick={() => setSel(t.key)}
            className={`min-w-0 rounded-md bg-card px-2.5 py-2 text-left ${t.key === E.key ? 'ring-2 ring-brand' : 'ring-1 ring-line-2'}`}>
            <div className="flex items-center justify-between gap-1 text-caption1"><span className="truncate font-semibold text-fg-2">{t.name}</span>{t.tag && <span className="shrink-0 text-caption1 text-fg-2">{t.tag}</span>}</div>
            <b className={`num block text-body1 ${tone(t.p)}`}>{t.p == null ? '—' : sg(t.p)}</b>
          </button>
        ))}
      </div>

      <FlowRow relay={data.day.relay} issue={data.issue} live={ph === 'live'} show={now >= data.day.t_open} />
      {M.foot && <p className="mt-2 text-caption1 leading-snug text-fg-2">{M.foot}</p>}
      {/* 실험실 시범: '브리핑 보기'는 바로 아래 요약 카드의 단추와 겹쳐 뺐다. 갱신 시각만 남긴다 */}
      {M.fresh && <p className="mt-3 text-caption1 text-fg-2">{M.fresh}</p>}
    </section>
  )
}

function useWidth() {
  const ref = useRef<HTMLDivElement>(null), [w, setW] = useState(320)
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth || 320)); ro.observe(el); setW(el.clientWidth || 320)
    return () => ro.disconnect()
  }, [])
  return [ref, w] as const
}

// '기준 0%'(폭 약 48px)를 둘 자리. 평소 자리(오른쪽 끝, 개장 전에는 전망 구간을 피해 왼쪽 끝)가 비었으면 그대로 두고,
// 다른 글자와 겹치면 기준선 위아래에서 겹치지 않고 시세 선이 가장 적게 지나는 곳을 고른다. 빈 곳이 없으면 평소 자리에 둔다
const ZERO_W = 48
function zeroSpot(W: number, X: (t: number) => number, Y: (p: number) => number, pts: [number, number][], band: Model['band'], busy: [number, number, number][]): [number, number] {
  const right = W - 10 - ZERO_W, up = Y(0) - 4, down = Y(0) + 13
  const free = ([x, y]: [number, number]) => busy.every(([a, b, by]) => Math.abs(by - y) >= 14 || x >= b + 4 || x + ZERO_W <= a - 4)
  const home: [number, number] = [band && !band.to ? 2 : right, up]
  if (free(home)) return home
  // 전망 구간이 오른쪽 끝까지 닿으면 그 왼쪽까지만 본다
  const end = band && !band.to ? Math.min(right, X(band.from) - ZERO_W - 6) : right
  const spots: [number, number][] = []
  for (let x = 2; x <= end; x += 8) spots.push([x, up], [x, down])
  // 점 사이가 넓어도 선이 지나가는 것을 세게 구간마다 4등분해 본다
  const line = pts.flatMap((p, i) => (i ? [0.25, 0.5, 0.75, 1] : [1]).map((k) => { const q = pts[i - 1] ?? p; return [X(q[0] + (p[0] - q[0]) * k), Y(q[1] + (p[1] - q[1]) * k)] }))
  const cross = ([x, y]: [number, number]) => line.filter(([lx, ly]) => lx > x - 2 && lx < x + ZERO_W + 2 && ly > y - 13 && ly < y + 4).length
  const ok = spots.filter(free).map((s) => ({ s, n: cross(s) }))
  return ok.length ? ok.reduce((a, b) => (b.n < a.n ? b : a)).s : home
}

/** 최고, 최저, 07:45 범위 글자 자리(새 디자인, 2026-12-23 KK 화면: 장 초반에 셋이 왼쪽 끝에서 겹쳤다). cand 의 왼쪽 끝과 밑줄 가운데
 *  이미 놓은 글자(busy)와 겹치지 않고, 상자(범위)와 시세 선을 가장 적게 지나는 곳을 고른다. 앞의 것이 평소 자리라 같으면 앞을 쓴다 */
function pickSpot(cand: [number, number][], w: number, W: number, H: number, busy: [number, number, number][], line: [number, number][], zero: number, box: [number, number, number, number] | null): [number, number] {
  const cost = ([x, y]: [number, number], i: number) => {
    if (x < 0 || x + w > W || y < 11 || y > H) return 1e4 + i
    const hit = busy.some(([a, b, by]) => Math.abs(by - y) < 14 && x < b + 4 && x + w > a - 4) ? 1e3 : 0
    const inBox = box && x < box[1] + 2 && x + w > box[0] - 2 && y - 11 < box[3] && y + 3 > box[2] ? 30 : 0
    const dash = zero > y - 12 && zero < y + 3 ? 15 : 0   // 기준선 점선이 글자 사이로 비친다
    return hit + inBox + dash + line.filter(([lx, ly]) => lx > x - 2 && lx < x + w + 2 && ly > y - 13 && ly < y + 4).length * 4 + i * 0.5
  }
  return cand.map((c, i) => ({ c, n: cost(c, i) })).reduce((a, b) => (b.n < a.n ? b : a)).c
}

/** 두 줄 눈금 글자(시각, 이름) 자리. 양 끝, 미국장, 나머지 순서로 놓고 겹치면 18px(하나로 묶은 미국장은 40px)까지 옆으로 민다. 그래도 겹치면 뺀다.
 *  미국장 글자가 빠지면 미국장을 먼저 놓고 다시 한다(서머타임 05:00 마감과 06:00 끝 눈금, 새벽 07:30 의 '지금'. 이때는 끝 눈금 글자가 빠진다).
 *  주말처럼 축이 길어 미국장 시작과 마감이 붙으면 '23:30~06:00 미국장' 하나로 묶는다 */
interface Spot { t: number; label: string; name: string; left: number; w: number }
function placeTicks(ticks: (Mark & { x: number })[], us: UsSess[], X: (t: number) => number, W: number): Spot[] {
  const wide = (s: string) => [...s].reduce((n, c) => n + (c >= '가' ? 11.5 : c === ' ' || c === ':' ? 3.5 : 7.5), 0)
  const tight = us.filter((s) => X(s.close) - X(s.open) < 62)
  const list = ticks.filter((m) => !tight.some((s) => (m.name ?? '').startsWith('미국장') && (m.t === s.open || Math.abs(m.t - s.close) < 6e5)))
    .map((m, i, a) => ({ t: m.t, x: m.x, label: m.label, name: m.name ?? '', rank: i === 0 || i === a.length - 1 ? 0 : m.name?.startsWith('미국장') ? 1 : 2 }))
  tight.forEach((s) => list.push({ t: s.open, x: (X(s.open) + X(s.close)) / 2, label: `${hm(s.open)}~${hm(s.close)}`, name: '미국장', rank: 1 }))
  const place = (rank: (m: (typeof list)[number]) => number) => list.sort((a, b) => rank(a) - rank(b) || a.t - b.t).reduce<Spot[]>((out, m) => {
    const w = Math.ceil(Math.max(wide(m.label), wide(m.name))) + 2, home = Math.min(Math.max(m.x - w / 2, 0), W - w)
    const free = (l: number) => l >= 0 && l + w <= W && out.every((o) => l >= o.left + o.w + 3 || l + w + 3 <= o.left)
    for (let d = 0; d <= (m.name === '미국장' ? 40 : 18); d++) for (const l of [home - d, home + d]) if (free(l)) { out.push({ t: m.t, label: m.label, name: m.name, left: l, w }); return out }
    return out
  }, [])
  const isUs = (m: { name: string }) => m.name.startsWith('미국장'), n = list.filter(isUs).length
  const first = place((m) => m.rank), again = first.filter(isUs).length < n ? place((m) => (isUs(m) ? -1 : m.rank)) : first
  return again.filter(isUs).length > first.filter(isUs).length ? again : first
}

export function Chart({ M, now, empty = '시세를 받는 중' }: { M: Model; now: number; empty?: string }) {
  const [ref, W] = useWidth()
  const H = 128, T = 18, B = 16
  const ys = [0, ...M.lines.map((p) => p[1]), ...(M.band ? [M.band.lo, M.band.hi] : []), ...(M.pin ? [M.pin.p] : [])]
  let lo = Math.min(...ys), hi = Math.max(...ys)
  const pad = Math.max(0.15, (hi - lo) * 0.12); lo -= pad; hi += pad
  const X = (t: number) => ((Math.min(Math.max(t, M.x0), M.x1) - M.x0) / (M.x1 - M.x0)) * (W - 8)
  const Y = (p: number) => T + (1 - (p - lo) / (hi - lo)) * (H - T - B)
  const pts = M.lines.filter((p) => p[0] >= M.x0 && p[0] <= M.x1)
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join('')
  const last = pts[pts.length - 1]
  const mx = pts.length ? pts.reduce((a, b) => (b[1] > a[1] ? b : a)) : null, mn = pts.length ? pts.reduce((a, b) => (b[1] < a[1] ? b : a)) : null
  const col = last ? (last[1] < 0 ? 'var(--mt-fin-down)' : 'var(--mt-fin-up)') : 'var(--mt-foreground-neutral-secondary)'
  const nowX = X(now), prog = Math.max(0, Math.min(1, (now - M.x0) / (M.x1 - M.x0)))
  // 눈금 글자는 64px 안에서 겹치면 앞의 것을 숨긴다(끝 눈금은 항상 보인다)
  const ticks = M.marks.filter((m) => m.t >= M.x0 && m.t <= M.x1).map((m) => ({ ...m, x: X(m.t) })).sort((a, b) => a.x - b.x)
  const shown: typeof ticks = []
  ticks.forEach((t, i) => { const prev = shown[shown.length - 1]; if (!prev || t.x - prev.x >= 64) shown.push(t); else if (i === ticks.length - 1) { shown.pop(); shown.push(t) } })
  const two = NEW && M.marks.some((m) => m.name) ? placeTicks(ticks, M.us ?? [], X, W - 8) : null
  const lbl = (v: number) => sg(v)
  // 글자 자리(12px 기준 [왼쪽, 오른쪽, 밑줄 y]). 최고, 최저, 07:45 범위 자리를 먼저 정하고 '기준 0%'는 겹치지 않는 곳에 둔다(2026-12-22: 개장 전 왼쪽 끝에서 '최고'와 겹쳤다)
  type Box = [number, number, number]
  const cx = (t: number) => Math.min(Math.max(X(t), 42), Math.max(42, W - 50))
  const ext = mx && mn && mx !== mn ? { hi: [cx(mx[0]), Y(mx[1]) - 5], lo: [cx(mn[0]), Y(mn[1]) + 13] } : null
  let bandX = M.band ? X(M.band.from) : 0
  let bandY = M.band?.to ? (Y(M.band.hi) - 5 >= 11 ? Y(M.band.hi) - 5 : Y(M.band.lo) + 13) : null
  const busy: Box[] = []
  if (NEW && M.band) {
    const b = M.band, x0 = X(b.from), x1 = X(b.to ?? M.x1), box: [number, number, number, number] = [x0, x1, Y(b.hi), Y(b.lo)]
    const line = pts.flatMap((p, i) => (i ? [0.5, 1] : [1]).map((k): [number, number] => { const q = pts[i - 1] ?? p; return [X(q[0] + (p[0] - q[0]) * k), Y(q[1] + (p[1] - q[1]) * k)] }))
    // 선에 붙은 글자는 옆으로 조금씩 밀어 본다. 최고와 최저를 먼저 놓고 범위 글자는 상자 위, 아래, 오른쪽에서 고른다
    const slide = (x: number, ys: number[]) => [0, 12, 24, 36, 48, 60].flatMap((d) => ys.flatMap((y): [number, number][] => (d ? [[x - 36 + d, y], [x - 36 - d, y]] : [[x - 36, y]])))
    if (ext) (['hi', 'lo'] as const).forEach((k) => {
      const [x, y] = ext[k], p = pickSpot(slide(x, k === 'hi' ? [y] : [y, y - 8, y + 8]), 72, W, H - B + 5, busy, line, Y(0), box)
      ext[k] = [p[0] + 36, p[1]]; busy.push([p[0], p[0] + 72, p[1]])
    })
    const mid = (Y(b.hi) + Y(b.lo)) / 2 + 4
    if (b.to) [bandX, bandY] = pickSpot([[x0, Y(b.hi) - 5], [x0, Y(b.lo) + 13], [x1 + 6, mid], [x1 + 6, Y(b.lo) + 4], [x1 + 6, Y(b.lo) + 13], [x1 + 6, Y(b.hi) + 4]], 58, W, H - B + 5, busy, line, Y(0), null)
  } else if (ext) busy.push(...[ext.hi, ext.lo].map(([x, y]): Box => [x - 36, x + 36, y]))
  if (bandY != null) busy.push([bandX, bandX + 60, bandY])
  const zero = zeroSpot(W, X, Y, pts, M.band, busy), zeroEnd = zero[0] === W - 10 - ZERO_W // 오른쪽 끝이면 끝을 맞춘다
  // 새 디자인은 시세 면에 가리지 않게 맨 위에 그린다
  const bandText = bandY != null && <text x={bandX} y={bandY} fontSize={12} fill="var(--mt-foreground-neutral-secondary)" stroke="var(--mt-surface-elevated-primary)" strokeWidth={3} paintOrder="stroke">07:45 범위</text>
  return (
    <div ref={ref} className="mt-2">
      <svg className="viz block" width={W} height={H} role="img" aria-label={`${M.label} ${M.big}`}>
        {M.band && (
          <rect x={X(M.band.from)} width={Math.max(4, X(M.band.to ?? M.x1) - X(M.band.from))} y={Y(M.band.hi)} height={Math.max(2, Y(M.band.lo) - Y(M.band.hi))}
            className="fill-band stroke-band-line" strokeWidth={1} rx={3} />
        )}
        {two && M.us?.map((s) => <rect key={s.open} x={X(s.open)} width={Math.max(0, X(s.close) - X(s.open))} y={T} height={H - B - T} fill="var(--mt-surface-neutral-secondary)" />)}
        {!NEW && bandText}
        <line x1={0} x2={W - 8} y1={Y(0)} y2={Y(0)} stroke="var(--mt-foreground-neutral-secondary)" strokeOpacity={0.5} strokeDasharray="3 3" />
        <text x={zeroEnd ? W - 10 : zero[0]} y={zero[1]} textAnchor={zeroEnd ? 'end' : undefined} fontSize={12} fill="var(--mt-foreground-neutral-secondary)" stroke="var(--mt-surface-elevated-primary)" strokeWidth={3} paintOrder="stroke">기준 0%</text>
        {ticks.slice(1, -1).map((t, i) => <line key={i} x1={t.x} x2={t.x} y1={T} y2={H - B} stroke="var(--mt-line-neutral-primary)" />)}
        {path && <path d={path + `L${X(last[0]).toFixed(1)} ${Y(lo)}L${X(pts[0][0]).toFixed(1)} ${Y(lo)}Z`} fill={col} opacity={0.08} />}
        {path && <path d={path} fill="none" stroke={col} strokeWidth={2} strokeLinejoin="round" />}
        {ext && (<>
          <text x={ext.hi[0]} y={ext.hi[1]} fontSize={12} fill="var(--mt-foreground-neutral-secondary)" textAnchor="middle" stroke="var(--mt-surface-elevated-primary)" strokeWidth={3} paintOrder="stroke">최고 {lbl(mx![1])}</text>
          <text x={ext.lo[0]} y={ext.lo[1]} fontSize={12} fill="var(--mt-foreground-neutral-secondary)" textAnchor="middle" stroke="var(--mt-surface-elevated-primary)" strokeWidth={3} paintOrder="stroke">최저 {lbl(mn![1])}</text>
        </>)}
        {NEW && bandText}
        {M.pin && <g><circle cx={X(M.pin.t)} cy={Y(M.pin.p)} r={4} fill="var(--mt-foreground-brand-primary)" stroke="var(--mt-surface-elevated-primary)" strokeWidth={2} /></g>}
        {last && <circle className="sky-pulse" cx={X(last[0])} cy={Y(last[1])} r={4} fill={col} />}
        {!pts.length && <text x={(W - 8) / 2} y={H / 2} fontSize={13} fill="var(--mt-foreground-neutral-secondary)" textAnchor="middle">{empty}</text>}
      </svg>
      <div className="relative mt-1 h-[2px] rounded bg-line" style={{ width: W - 8 }}>
        <div className="absolute inset-y-0 left-0 rounded bg-fg-3" style={{ width: `${prog * 100}%` }} />
        {ticks.map((t, i) => <span key={i} className="absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg-3" style={{ left: t.x }} />)}
        {now > M.x0 && now < M.x1 && <span className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-inverse" style={{ left: nowX }} />}
      </div>
      {two ? <div className="relative mt-1 h-8 text-caption1 leading-4 text-fg-2" style={{ width: W - 8 }}>
        {two.map((t) => <span key={t.t} className="absolute whitespace-nowrap text-center" style={{ left: t.left, width: t.w }}><span className="num">{t.label}</span><br />{t.name}</span>)}
      </div> : <div className="relative mt-1 h-4 text-caption1 text-fg-2" style={{ width: W - 8 }}>
        {shown.map((t, i) => (
          <span key={i} className={`absolute whitespace-nowrap ${i === 0 && t.x < 30 ? '' : t.x > W - 60 ? '-translate-x-full' : '-translate-x-1/2'}`} style={{ left: t.x }}>{t.label}</span>
        ))}
      </div>}
    </div>
  )
}

// 코스피 수급 줄(2026-11-27 실험실, 사용자 요청 '토스처럼 차트 밑에 가볍게'). 중계기 /v1/flow(토스 투자자별 매매, 억원).
// 메인: 발행일 것만 보인다(개장 전에는 숨김). 장중에는 60초마다, 그 밖에는 처음 한 번만 받는다.
// 새 디자인 첫 화면(anyDay, 2026-12-23 KK "기존에 있던 수급이 사라진게 아쉽고"): 시간대와 상관없이 중계기의 최신 값을 날짜와 같이 보인다.
// 중계기는 08시대에 벌써 그날 값을 준다(12/23 08:51 실측). 정규장 값으로 읽히지 않게 t_open 전에는 '개장 전'으로 쓴다.
interface Flow { date?: string; foreign?: number | null; inst?: number | null; retail?: number | null }
export function FlowRow({ relay, issue, live, show, anyDay }: { relay?: string | null; issue: string; live: boolean; show: boolean; anyDay?: { tOpen: number } }) {
  const [f, setF] = useState<Flow | null>(null)
  useEffect(() => {
    if (!relay || !show || RELAY_OFF) return
    let dead = false, timer: number | undefined
    const get = () => {
      if (!document.hidden) fetch(relay + '/v1/flow', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (!dead && j) setF(j) }, () => {})
      if (live) timer = window.setTimeout(get, 60e3)
    }
    get()
    return () => { dead = true; window.clearTimeout(timer) }
  }, [relay, live, show])
  if (!show || !f || (anyDay ? !f.date || ![f.foreign, f.inst, f.retail].some(Boolean) : f.date !== issue)) return null
  const today = kstDay(Date.now()), date = anyDay ? f.date! : issue
  const when = date !== today ? md(date) : anyDay && hm(Date.now()) < hm(anyDay.tOpen) ? '개장 전' : '오늘'
  const cells: [string, number | null | undefined][] = [['외국인', f.foreign], ['기관', f.inst], ['개인', f.retail]]
  const max = Math.max(1, ...cells.map(([, v]) => Math.abs(v ?? 0)))
  return (
    <div className="mt-2 grid grid-cols-[auto_1fr_1fr_1fr] items-center gap-1.5" role="group" aria-label={`코스피 ${when} 수급, 억원`}>
      <span className="pr-0.5 text-caption1 font-semibold leading-tight text-fg-2">{when}<br />수급</span>
      {cells.map(([n, v]) => (
        <div key={n} className="relative min-w-0 overflow-hidden rounded-sm bg-card px-1.5 py-1 ring-1 ring-line-2">
          {v != null && v !== 0 && <span aria-hidden className={`absolute inset-y-0 left-0 ${v > 0 ? 'bg-up/15' : 'bg-down/15'}`} style={{ width: `${(Math.abs(v) / max) * 100}%` }} />}
          <span className="relative block truncate text-caption1 text-fg-2">{n}</span>
          <b className={`num relative block truncate text-label2 ${tone(v)}`}>{v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + nf(Math.abs(v))}</b>
        </div>
      ))}
    </div>
  )
}
