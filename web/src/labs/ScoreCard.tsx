// 시초가 범위 채점 카드(2026-12-11, 스펙 docs/specs/2026-12-11-score-share-dart.md, KK "세 개 다 진행").
// 벤치마킹: 같은 범주 미니앱 '내일 주가 미리보기'는 게이지와 최근 12거래일 O/X 로 '과거 일치율'(개장 방향과 마감 방향이 같았던 비율)을 내세운다.
// 우리 채점은 더 엄격하다(실제 시초가가 아침 범위 안에 들었는지). 그 차이가 차트 아래 한 줄에 묻혀 있어 카드로 따로 뺐다.
// 값은 day.json 의 k20.rows 에서 계산한다(회차 경로, day.json 형식은 바꾸지 않는다). 집계 문장 k20.cap(render.py)과 같은 10회를 쓴다.
// 처음에는 미니앱 빌드와 실험실에만 보였고(TOSS || LAB), 2026-12-12 메인 전환 7.28 로 메인 웹에도 나온다.
// 2026-12-12(KK, 미니앱 QR 화면): 첫 카드로 두니 첫 화면 절반을 차지해 차트가 잘렸다. 카드는 20거래일 기록 바로 위로 내리고,
// 맨 위에는 한 줄(ScoreLine)만 둔다. 누르면 카드로 내려간다.
import type { DayData, K20Row } from '../types'
import { md, nf } from '../lib/fmt'
import { Card, CardHeader } from './components/ui/card'
import { cn } from './lib/cn'

const N = 10

type Done = K20Row & { low: number; high: number; open: number }
/** 범위와 실제 시초가가 모두 있는 지난 회차(오늘 제외), 오래된 것부터 최근 N개 */
export function recent(rows: K20Row[], n = N): Done[] {
  return rows.filter((r): r is Done => !r.today && r.low != null && r.high != null && r.open != null && r.in_range != null).slice(-n)
}

/** 평균 오차: 범위 가운데((low+high)/2)와 실제 시초가의 차이 평균(포인트, %). 범위 폭 평균도 같이 낸다(폭이 넓으면 '범위 안'이 쉽다) */
export function errStats(rs: Done[]) {
  if (!rs.length) return null
  const mid = (r: Done) => (r.low + r.high) / 2
  const pt = rs.reduce((s, r) => s + Math.abs(r.open - mid(r)), 0) / rs.length
  const pct = rs.reduce((s, r) => s + Math.abs(r.open - mid(r)) / mid(r) * 100, 0) / rs.length
  const width = rs.reduce((s, r) => s + (r.high - r.low), 0) / rs.length
  return { pt, pct, width }
}

export function ScoreCard({ data }: { data: DayData }) {
  const rs = recent(data.k20.rows)
  // 10회가 모이기 전에는 그리지 않는다. 3회 중 3회 같은 적은 표본이 머리 숫자로 서지 않게(policy-reviewer 권장, 2026-12-11)
  if (rs.length < N) return null
  const hit = rs.filter((r) => r.in_range).length
  const e = errStats(rs)!
  return (
    <Card id="score" tabIndex={-1} aria-label="시초가 범위 채점 기록" className="scroll-mt-4 py-4 sm:py-5">
      <CardHeader title="시초가 범위 채점" aside={<span className="text-label1 font-bold text-fg"><span className="num">{rs.length}</span>회 중 <span className="num">{hit}</span>회 범위 안</span>} />
      <p className="-mt-2 mb-3 text-caption1 leading-relaxed text-fg-2">아침 7:45에 낸 범위 안에 그날 실제 코스피 시초가가 들었는지 거래일마다 채점해요.</p>
      <ol aria-label={`최근 ${rs.length}회 채점, 오래된 날부터`} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${rs.length}, minmax(0, 1fr))` }}>
        {rs.map((r, i) => (
          <li key={r.date} className="flex min-w-0 flex-col items-center gap-1">
            <span aria-hidden className={cn('flex aspect-square w-full max-w-9 items-center justify-center rounded-sm text-label1 font-bold',
              r.in_range ? 'bg-positive-subtle text-fg' : 'bg-fill text-fg-2 ring-1 ring-inset ring-line-2')}>{r.in_range ? 'O' : 'X'}</span>
            {/* 날짜는 첫 칸과 끝 칸만(390px 에서 열 칸에 다 넣으면 글자 단계 밖으로 줄여야 한다) */}
            <span aria-hidden className={cn('num text-caption1 leading-none text-fg-2', i !== 0 && i !== rs.length - 1 && 'invisible')}>{md(r.date)}</span>
            <span className="sr-only">{md(r.date)} 시초가 {nf(r.open, 2)}, 범위 {nf(r.low, 0)}~{nf(r.high, 0)} {r.in_range ? '안' : '밖'}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-label2 font-semibold text-fg">평균 오차 <span className="num">{nf(e.pt, 0)}</span>포인트(<span className="num">{nf(e.pct, 1)}</span>%)</p>
      <p className="text-caption1 leading-relaxed text-fg-2">범위 가운데와 실제 시초가의 차이예요. 같은 기간 범위 폭은 평균 <span className="num">{nf(e.width, 0)}</span>포인트예요.</p>
      <p className="mt-1 text-caption1 text-fg-2">과거 기록이에요. 앞으로의 결과를 보장하지 않아요.</p>
    </Card>
  )
}

/** 맨 위 한 줄 채점. 카드(#score)가 그려질 때만(10회 이상) 보인다 */
export function ScoreLine({ data }: { data: DayData }) {
  const rs = recent(data.k20.rows)
  if (rs.length < N) return null
  const hit = rs.filter((r) => r.in_range).length
  const go = () => {
    const el = document.getElementById('score')
    if (!el) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
    el.focus({ preventScroll: true })
  }
  // 넓은 화면(lg)에서는 오른쪽 칸 맨 위에 카드가 바로 보이므로 한 줄을 숨긴다.
  // 2026-12-12 KK QR 테스트: 위아래 여백이 커서 첫 화면 맨 아래 수급 줄이 잘렸다. 누르는 영역(44px)은 두고 바깥 여백만 -my-3 으로 줄였다
  // 2026-12-17(12/12 QR 화면에서 미룬 손질): 아래쪽도 12px 당기니 바로 아래 카드가 단추 아래 12px 과 겹쳐 글자에 거의 붙었다.
  // 위는 그대로 두고 아래는 mb-0 으로 둔다. 부모 space-y-4 의 아래 16px 대신 0 이 되어 카드와 겹치지 않고, 누르는 높이 44px 이 다 남는다
  return (
    <button type="button" onClick={go} className="-mt-3 mb-0 flex min-h-touch w-full items-center gap-2 rounded-md px-1 text-left lg:hidden">
      <span aria-hidden className="size-2 shrink-0 rounded-full bg-fg-3" />
      <span className="min-w-0 flex-1 text-label2 text-fg">지난 <span className="num font-bold">{rs.length}</span>회 채점: <span className="num font-bold">{hit}</span>회 범위 안, 과거 기록</span>
      <span className="shrink-0 text-caption1 text-fg-2">채점 기록 보기</span>
    </button>
  )
}
