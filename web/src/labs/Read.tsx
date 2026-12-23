// 3분 읽기(새 디자인, 스펙 docs/specs/2026-12-22-toss-style-today.md 2장 4). 오늘 결론(concl)을 한 장에 하나씩 보인다.
import { useEffect, useRef, useState } from 'react'
import type { DayData } from '../types'
import { sg } from '../lib/fmt'
import { FullPage } from './components/FullPage'
import { Badge } from './components/ui/badge'
import { Disclosure } from './components/ui/disclosure'
import { IconButton } from './components/ui/icon-button'
import { tone } from './lib/tone'
import { TOSS } from './toss'
import { cn } from './lib/cn'
import { Cta } from './components/ui/cta'

/** 첫 장의 막대. 가운데가 0%, 가장 크게 움직인 값이 반쪽을 채운다 */
function Moves({ data }: { data: DayData }) {
  const s = data.signals
  const rows = ([['야간선물', s.k200n_pct], ['EWY 시사', s.ewy_implied_pct], ['하이닉스 ADR 시사', s.adr_implied_pct], ['S&P500 선물', s.es_pct], ['나스닥 선물', s.nq_pct]] as [string, number | null][])
    .filter((r): r is [string, number] => r[1] != null)
  if (!rows.length) return null
  const max = Math.max(0.01, ...rows.map(([, v]) => Math.abs(v)))
  return (
    <section className="mt-8">
      <h3 className="text-body2 font-bold text-fg">밤사이 이렇게 움직였어요</h3>
      <ul className="mt-2">
        {rows.map(([l, v]) => (
          <li key={l} className="grid min-h-10 grid-cols-[7.5rem_minmax(0,1fr)_4.25rem] items-center gap-2">
            <span className="text-label1 text-fg-2">{l}</span>
            <span aria-hidden className="relative h-7">
              <span className="absolute inset-y-0 left-1/2 w-px bg-line" />
              {v !== 0 && <span className={cn('absolute top-2 h-3 rounded-[3px]', v < 0 ? 'right-1/2 bg-down' : 'left-1/2 bg-up')} style={{ width: `${Math.max(2, (Math.abs(v) / max) * 50)}%` }} />}
            </span>
            <span className={cn('num text-right text-body2 font-bold', tone(v))}>{sg(v)}</span>
          </li>
        ))}
      </ul>
      {(s.ewy_implied_pct != null || s.adr_implied_pct != null) && <p className="mt-2 text-caption1 leading-relaxed text-fg-2">EWY 시사는 미국에 상장된 한국 ETF의 등락을 코스피로, 하이닉스 ADR 시사는 ADR 등락을 본주로 옮긴 값이에요.</p>}
    </section>
  )
}

const LINK = 'flex min-h-touch flex-1 items-center justify-center rounded-10 text-label1 font-semibold text-fg-2 hover:bg-fill hover:text-fg'

export function Read({ data, dateLabel, onClose, onBrief }: { data: DayData; dateLabel: string; onClose: () => void; onBrief: () => void }) {
  const [i, setI] = useState(0)
  const h = useRef<HTMLHeadingElement>(null), first = useRef(true)
  const toBrief = useRef(false)
  const close = useRef(() => {}); close.current = () => { onClose(); if (toBrief.current) onBrief() }
  const [onDone] = useState(() => () => close.current())   // FullPage 는 onClose 가 바뀌면 다시 열리므로 고정한다
  // 장을 넘기면 맨 위로 올리고 제목으로 포커스를 옮긴다(화면 읽기가 새 장부터 읽게)
  useEffect(() => { if (first.current) { first.current = false; return } h.current?.focus({ preventScroll: true }); h.current?.closest('[data-scroll]')?.scrollTo(0, 0) }, [i])
  const n = data.concl.length, c = data.concl[i], last = i === n - 1

  return (
    <FullPage title={`${dateLabel} 브리핑 3분 읽기`} onClose={onDone}
      head={<div className="flex min-w-0 flex-1 items-center gap-2">
        {/* 토스 내비게이션 바의 뒤로 단추와 앱의 뒤로 단추가 같이 보이면 안 된다(비게임 체크리스트). 미니앱은 화살표 대신 아래에 '앞 장'을 글자로 둔다 */}
        {i > 0 && !TOSS ? <IconButton aria-label="앞 장" onClick={() => setI(i - 1)} className="-ml-3"><svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 6-6 6 6 6" /></svg></IconButton> : null}
        <div role="img" aria-label={`${n}장 중 ${i + 1}장`} className="flex flex-1 gap-1.5">
          {data.concl.map((_, k) => <span key={k} className={cn('h-1 flex-1 rounded-full', k <= i ? 'bg-fg' : 'bg-fill-strong')} />)}
        </div>
      </div>}
      footer={<>
        <Cta onClick={() => (last ? history.back() : setI(i + 1))}>{last ? '다 읽었어요' : '다음'}</Cta>
        <div className="mt-1 flex">
          {TOSS && i > 0 && <button type="button" onClick={() => setI(i - 1)} className={LINK}>앞 장</button>}
          <button type="button" onClick={() => { toBrief.current = true; history.back() }} className={LINK}>전체 글 보기</button>
        </div>
      </>}>
      <article className="pt-4">
        <Badge tone="brand">AI 작성</Badge>
        <h2 ref={h} tabIndex={-1} className="mt-3 text-title3 font-bold leading-snug tracking-tight text-fg outline-none">{c.h}</h2>
        <p className="mt-3 text-body1 leading-relaxed text-fg-2">{c.b}</p>
        {i === 0 && <Moves data={data} />}
        <div className="mt-8 rounded-md bg-fill px-4 py-2">
          <p className="pt-1 text-label2 text-fg-2">AI가 {dateLabel} 07:45에 계산하고 썼어요. 틀릴 수 있고, 투자 권유가 아니에요.</p>
          <Disclosure key={i} summary="출처 보기"><p className="text-label2 leading-relaxed">{data.footer.sources}</p></Disclosure>
        </div>
      </article>
    </FullPage>
  )
}
