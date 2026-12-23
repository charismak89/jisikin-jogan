import type { DayData } from '../../types'
import { nf, sg } from '../../lib/fmt'
import { Card, CardHeader } from './ui/card'
import { tone } from '../lib/tone'
import { NEW } from '../lab'

// 간밤 시장(2026-11-27 압축): 큰 숫자 타일 6개 → 3×3 작은 칸. 이름, 등락률(굵게), 종가 순.
// 순서는 render.py MARKET_ORDER(야간선물, SOX, 원달러 / 엔비디아, 마이크론, TSMC / DRAM, 앤트로픽, EWY).
// 등락률이 비고 asof 가 있으면(미국 휴장 뒤 참고 시세) '11/25 종가'처럼 그 날짜를 쓴다
/** 실험실 이름(2026-12-23 KK "코스피 야간선물, 반도체지수(SOX) 가 더 좋지 않을까"). 칸이 좁아(360px 에서 잘림) 짧게 쓴다 */
const NAME: Record<string, string> = NEW ? { K200N: '코스피 야간', SOX: '반도체(SOX)' } : {}

export function Market({ data }: { data: DayData }) {
  return (
    <Card aria-label="간밤 시장">
      <CardHeader title="간밤 시장" aside={data.global_tag} />
      <div className="grid grid-cols-3 gap-1.5">
        {data.market.map((m) => {
          const has = m.close != null && m.pct != null
          return (
            <div key={m.key} className="min-w-0 rounded-md px-2.5 py-2 ring-1 ring-line-2">
              <div className="truncate text-caption1 font-semibold text-fg-2" title={m.key === 'K200N' && m.asof ? `${NAME[m.key] ?? m.label} ${m.asof}` : NAME[m.key] ?? m.label}>{NAME[m.key] ?? m.label}</div>
              <div className={`num text-label1 font-bold ${tone(has ? m.pct : null)}`}>{has ? sg(m.pct as number) : m.close != null && m.asof ? m.asof : '미확보'}</div>
              <div className="num truncate text-caption1 text-fg-2">{m.close != null ? nf(m.close, 2) : '—'}</div>
            </div>
          )
        })}
      </div>
      {data.market.some((m) => m.key === 'K200N' && m.asof) && <p className="mt-2 text-caption1 text-fg-2">야간 {data.market.find((m) => m.key === 'K200N')?.asof} 마감 · 미국 전일 종가</p>}
    </Card>
  )
}
