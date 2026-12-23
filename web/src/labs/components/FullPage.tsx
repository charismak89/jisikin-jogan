// 덮는 화면(새 디자인, 스펙 docs/specs/2026-12-22-toss-style-today.md 2장 6). 휴대폰은 화면을 다 덮고, 1024px 부터 가운데 창이다.
// 닫기는 뒤로 가기, Esc, 닫기 단추. 여는 방식은 ChartSheet 와 같다(기록을 하나 쌓고 되돌린다).
// 이 위에 차트 크게 보기를 겹쳐 열 수 있다. 그때 기록 맨 위는 jjChart 라 이 화면은 Esc 와 Tab 을 받지 않고, 차트를 닫아 기록이 jjPage 로 돌아온 것으로는 닫히지 않는다.
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './ui/button'
import { cn } from '../lib/cn'

const FOCUS = 'button:not([disabled]), a[href], summary, [tabindex="0"]'
const top = () => (history.state as { jjPage?: number } | null)?.jjPage

/** head 를 주면 제목 글자 대신 그 내용을 머리에 둔다(3분 읽기의 진행 막대). 이때 바탕은 흰 면이고(새 디자인에서는 tone.css 가 두 경우 모두 그라데이션으로 덮는다) 1024px 부터 창 높이를 고정한다(장마다 창이 커졌다 줄지 않게) */
export function FullPage({ title, onClose, children, head, footer }: { title: string; onClose: () => void; children: React.ReactNode; head?: React.ReactNode; footer?: React.ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    let popped = false
    const id = Date.now(), onTop = () => top() === id   // 연 채로 새로 고치면 앞 기록에 옛 jjPage 가 남는다. 내가 쌓은 것만 센다
    try { history.pushState({ jjPage: id }, '') } catch { /* 무시 */ }
    const onPop = () => { if (onTop()) return; popped = true; onClose() }
    const onKey = (e: KeyboardEvent) => {
      if (!onTop()) return
      if (e.key === 'Escape') { e.preventDefault(); history.back() }
      // Tab 은 이 화면 안에서만 돈다
      if (e.key === 'Tab' && panel.current) {
        const f = [...panel.current.querySelectorAll<HTMLElement>(FOCUS)].filter((x) => x.getClientRects().length)
        if (!f.length) return
        const a = document.activeElement, out = !panel.current.contains(a)
        if (out || a === (e.shiftKey ? f[0] : f[f.length - 1])) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus() }
      }
    }
    window.addEventListener('popstate', onPop); window.addEventListener('keydown', onKey)
    const ov = document.body.style.overflow; document.body.style.overflow = 'hidden'
    closeBtn.current?.focus()
    return () => {
      window.removeEventListener('popstate', onPop); window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ov; back?.focus?.()
      if (!popped && onTop()) { try { history.back() } catch { /* 무시 */ } }
    }
  }, [onClose])

  return createPortal(
    <div className="fixed inset-0 z-40 flex items-stretch justify-center bg-scrim lg:items-center lg:p-8" onClick={() => history.back()}>
      <div ref={panel} data-part="page" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className={cn('flex h-full w-full flex-col lg:max-h-[88vh] lg:max-w-[640px] lg:rounded-lg lg:shadow-md', head ? 'bg-card lg:h-[720px]' : 'bg-bg-2 lg:h-auto')}>
        <div className="flex items-center justify-between gap-3 px-4 py-2 sm:px-6">
          {head ?? <h2 className="min-w-0 text-headline1 font-bold text-fg">{title}</h2>}
          <Button ref={closeBtn} variant="assistive" onClick={() => history.back()} className="min-h-touch shrink-0">닫기</Button>
        </div>
        <div data-scroll className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-6 pt-1 sm:px-6">{children}</div>
        {footer ? <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 sm:px-6">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  )
}
