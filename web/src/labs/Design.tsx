// 디자인 바꾸기(실험실, 2026-12-23 KK): 새 디자인과 이전 디자인(메인 화면)을 오간다. 스펙 docs/specs/2026-12-23-lab-one-look.md
// 글자 없는 아이콘 단추 하나다. 마우스는 올리면 설명이 뜨고, 터치는 누른 뒤 뜨는 글과 되돌리기가 설명을 맡는다. 처음 여는 기기에는 한 번만 먼저 알린다
import { useEffect, useRef } from 'react'
import { IconButton } from './components/ui/icon-button'
import { useToast } from './components/ui/toast'
import { LAB } from './lab'

const KEY = 'jj-design', SAID = 'jj-design-said'   // SAID: 새로 고친 뒤 뜨는 글을 한 번 보이려고 남긴다. 'key' 면 키보드로 눌렀다

export function DesignButton() {
  const toast = useToast()
  const ref = useRef<HTMLButtonElement>(null)
  const flip = (how: 'key' | 'tap') => {
    try { localStorage.setItem(KEY, LAB ? 'old' : 'new'); sessionStorage.setItem(SAID, how) } catch { toast('이 브라우저는 저장을 막아 두어 디자인을 바꿀 수 없어요.'); return }
    window.scrollTo(0, 0); location.reload()
  }
  useEffect(() => {
    try {
      const said = sessionStorage.getItem(SAID)
      if (said) {
        sessionStorage.removeItem(SAID)
        if (said === 'key') ref.current?.focus({ preventScroll: true })
        toast(LAB ? '새 디자인이에요' : '이전 디자인이에요', { action: { label: '되돌리기', onClick: () => flip('tap') } })
      } else if (localStorage.getItem(KEY) == null) {
        localStorage.setItem(KEY, 'new')
        toast('새 디자인이에요', { action: { label: '이전 디자인 보기', onClick: () => flip('tap') } })
      }
    } catch { /* 저장 불가: 알리지 않는다 */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const label = LAB ? '이전 디자인으로 바꾸기' : '새 디자인으로 바꾸기'
  return (
    <span className="group relative inline-flex">
      <IconButton ref={ref} onClick={(e) => flip(e.detail === 0 ? 'key' : 'tap')} aria-label={label}>
        <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3a9 9 0 0 0 0 18c.9 0 1.5-.7 1.5-1.5 0-.4-.15-.75-.4-1-.25-.3-.4-.6-.4-1 0-.85.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.4-4-8-9-8Z" />
          <g fill="currentColor" stroke="none"><circle cx="7.6" cy="12" r="1.2" /><circle cx="9.6" cy="7.9" r="1.2" /><circle cx="14.4" cy="7.4" r="1.2" /><circle cx="17.2" cy="11" r="1.2" /></g>
        </svg>
      </IconButton>
      <span aria-hidden className="pointer-events-none absolute right-0 top-full z-40 mt-1 hidden whitespace-nowrap rounded-sm bg-inverse px-2.5 py-1.5 text-caption1 font-semibold text-fg-inverse shadow-md group-hover:block group-has-focus-visible:block">{label}</span>
    </span>
  )
}
