// 덮는 화면(실험실, 스펙 docs/specs/2026-12-22-toss-style-today.md 2장 6). 휴대폰은 화면을 다 덮고, 1024px 부터 가운데 창이다.
// 닫기는 뒤로 가기, Esc, 닫기 단추. 여는 방식은 ChartSheet 와 같다(기록을 하나 쌓고 되돌린다).
// 이 위에 차트 크게 보기를 겹쳐 열 수 있다. 그때 기록 맨 위는 jjChart 라 이 화면은 Esc 와 Tab 을 받지 않고, 차트를 닫아 기록이 jjPage 로 돌아온 것으로는 닫히지 않는다.
import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { Button } from './ui/button'

const FOCUS = 'button:not([disabled]), a[href], summary, [tabindex="0"]'
const onTop = () => !!(history.state as { jjPage?: number } | null)?.jjPage

export function FullPage({ title, onClose, children, footer }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode }) {
  const panel = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null
    let popped = false
    try { history.pushState({ jjPage: 1 }, '') } catch { /* 무시 */ }
    const onPop = () => { if (onTop()) return; popped = true; onClose() }
    const onKey = (e: KeyboardEvent) => {
      if (!onTop()) return
      if (e.key === 'Escape') { e.preventDefault(); history.back() }
      // Tab 은 이 화면 안에서만 돈다
      if (e.key === 'Tab' && panel.current) {
        const f = [...panel.current.querySelectorAll<HTMLElement>(FOCUS)].filter((x) => x.getClientRects().length)
        if (!f.length) return
        const i = f.indexOf(document.activeElement as HTMLElement)
        if (e.shiftKey ? i <= 0 : i < 0 || i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus() }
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
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full flex-col bg-bg-2 lg:h-auto lg:max-h-[88vh] lg:max-w-[640px] lg:rounded-lg lg:shadow-md">
        <div className="flex items-center justify-between gap-3 px-4 py-2 sm:px-6">
          <h2 className="min-w-0 text-headline1 font-bold text-fg">{title}</h2>
          <Button ref={closeBtn} variant="assistive" onClick={() => history.back()} className="min-h-touch shrink-0">닫기</Button>
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-6 pt-1 sm:px-6">{children}</div>
        {footer ? <div className="px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 sm:px-6">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  )
}
