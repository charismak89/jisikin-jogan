// 디자인 바꾸기(2026-12-23 KK, 7.35 부터 메인): 새 디자인과 이전 디자인(7.34 까지의 화면)을 오간다. 스펙 docs/specs/2026-12-23-main-new-look.md
// 단추에는 누르면 갈 곳을 쓴다(다우오피스 방식, KK). 새 디자인에서는 뒤로 아이콘과 "이전 디자인", 이전 디자인에서는 전환 아이콘과 "새 디자인".
// 미니앱은 두 단추 다 전환 아이콘이다(토스 내비게이션 바의 뒤로 단추와 헷갈리지 않게, 비게임 체크리스트).
// 새 디자인으로 가는 단추는 진하게 채워 눈에 띄게, 돌아가는 단추는 채움 없이 테두리만 둔다(KK 12/23).
// 두 글자의 폭이 달라도 단추 폭을 같게 두어, 같은 자리를 다시 누르면 되돌아온다. 그래서 되돌리기 글을 따로 띄우지 않는다
import { useEffect, useRef } from 'react'
import type { MouseEvent } from 'react'
import { Button } from './components/ui/button'
import { useToast } from './components/ui/toast'
import { cn } from './lib/cn'
import { NEW } from './lab'
import { TOSS } from './toss'

const KEY = 'jj-design', BACK = 'jj-design-said'   // BACK: 키보드로 눌렀으면 새로 고친 뒤 포커스를 이 단추로 돌려준다

export function DesignButton() {
  const btn = useRef<HTMLButtonElement>(null)
  const toast = useToast()
  const flip = (e: MouseEvent) => {
    try { localStorage.setItem(KEY, NEW ? 'old' : 'new') } catch {
      toast('이 브라우저는 저장을 막아 두어 디자인을 바꿀 수 없어요.'); return
    }
    try { if (e.detail === 0) sessionStorage.setItem(BACK, 'key') } catch { /* 저장 불가: 포커스만 못 돌려준다 */ }
    window.scrollTo(0, 0); location.reload()
  }
  useEffect(() => {
    try { if (sessionStorage.getItem(BACK) === 'key') btn.current?.focus({ preventScroll: true }); sessionStorage.removeItem(BACK) } catch { /* 저장 불가 */ }
  }, [])
  return (
    <Button ref={btn} variant="assistive" size="small" className={cn('relative w-[6.625rem] gap-1 px-0 after:absolute after:-inset-y-1.5 after:inset-x-0', NEW ? 'border-fg-2/30 bg-transparent text-fg-2' : 'border-transparent bg-inverse text-fg-inverse hover:bg-inverse hover:opacity-90')} onClick={flip}>
      <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
        {NEW && !TOSS ? <path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /> : <path d="m17 2 4 4-4 4M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v1a4 4 0 0 1-4 4H3" />}
      </svg>
      {NEW ? '이전 디자인' : '새 디자인'}
    </Button>
  )
}
