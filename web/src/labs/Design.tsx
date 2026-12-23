// 디자인 바꾸기(실험실, 2026-12-23 KK): 새 디자인과 이전 디자인(메인 화면)을 오간다. 스펙 docs/specs/2026-12-23-lab-one-look.md
// 글자 없는 아이콘 단추 하나다. 설명은 단추 바로 아래 말풍선이 맡는다. 마우스는 올리면, 터치는 누른 뒤에 되돌리기와 같이 뜬다. 처음 여는 기기에는 한 번만 먼저 알린다.
// 아래쪽 토스트를 쓰지 않는 까닭: 412×689 에서 파란 단추를 덮는다
import { useEffect, useRef, useState } from 'react'
import type { MouseEvent } from 'react'
import { IconButton } from './components/ui/icon-button'
import { cn } from './lib/cn'
import { LAB } from './lab'

const KEY = 'jj-design', SAID = 'jj-design-said'   // SAID: 새로 고친 뒤 말풍선을 한 번 보이려고 남긴다. 'key' 면 키보드로 눌렀다
const STAY = 8000
interface Note { text: string; undo?: string }

export function DesignButton() {
  const box = useRef<HTMLSpanElement>(null), btn = useRef<HTMLButtonElement>(null)
  const [note, setNote] = useState<Note | null>(null)
  const [hold, setHold] = useState(false)   // 말풍선에 마우스나 포커스가 있는 동안은 닫지 않는다
  const [hush, setHush] = useState(false)   // Esc 로 닫은 설명은 다시 올릴 때까지 보이지 않는다
  const flip = (e: MouseEvent) => {
    try { sessionStorage.setItem(SAID, e.detail === 0 ? 'key' : 'tap'); localStorage.setItem(KEY, LAB ? 'old' : 'new') } catch {
      try { sessionStorage.removeItem(SAID) } catch { /* 저장 불가 */ }
      setNote({ text: '이 브라우저는 저장을 막아 두어 디자인을 바꿀 수 없어요.' }); return
    }
    window.scrollTo(0, 0); location.reload()
  }
  useEffect(() => {
    try {
      const said = sessionStorage.getItem(SAID)
      if (said) {
        sessionStorage.removeItem(SAID)
        if (said === 'key') btn.current?.focus({ preventScroll: true })
        setNote({ text: LAB ? '새 디자인이에요' : '이전 디자인이에요', undo: '되돌리기' })
      } else if (localStorage.getItem(KEY) == null) {
        localStorage.setItem(KEY, 'new')
        setNote({ text: '새 디자인이에요', undo: '이전 디자인 보기' })
      }
    } catch { /* 저장 불가: 알리지 않는다 */ }
  }, [])
  useEffect(() => {
    if (!note) { setHold(false); return }
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setNote(null) }
    // 누른 뒤에는 새로 고쳐 포커스가 body 에 있다. Esc 는 문서에서 듣고, 말풍선 안에 포커스가 있었으면 단추로 돌려준다
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (box.current?.contains(document.activeElement)) { btn.current?.focus(); setHush(true) } else if (box.current?.matches(':hover')) setHush(true)
      setNote(null)
    }
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', esc)
    const t = hold ? undefined : window.setTimeout(() => setNote(null), STAY)
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', esc); window.clearTimeout(t) }
  }, [note, hold])
  const label = LAB ? '이전 디자인으로 바꾸기' : '새 디자인으로 바꾸기'
  const bubble = 'absolute right-0 top-full z-40 w-max max-w-[17rem] rounded-md bg-inverse text-fg-inverse font-semibold shadow-md'
  return (
    <span ref={box} className="group relative inline-flex" onMouseEnter={() => setHush(false)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setHush(false) }} onKeyDown={(e) => { if (e.key === 'Escape') setHush(true) }}>
      <IconButton ref={btn} onClick={flip} aria-label={label}>
        <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3a9 9 0 0 0 0 18c.9 0 1.5-.7 1.5-1.5 0-.4-.15-.75-.4-1-.25-.3-.4-.6-.4-1 0-.85.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4.4-4-8-9-8Z" />
          <g fill="currentColor" stroke="none"><circle cx="7.6" cy="12" r="1.2" /><circle cx="9.6" cy="7.9" r="1.2" /><circle cx="14.4" cy="7.4" r="1.2" /><circle cx="17.2" cy="11" r="1.2" /></g>
        </svg>
      </IconButton>
      <span role="status">
        {note && <span onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}
          className={cn(bubble, 'flex min-h-12 animate-pop-in items-center gap-1 py-0.5 pl-4 pr-1 text-label1', !note.undo && 'py-2 pr-4')}>
          <span>{note.text}</span>
          {note.undo && <button type="button" onClick={flip} className="min-h-touch shrink-0 rounded-10 px-3 font-bold underline underline-offset-2">{note.undo}</button>}
        </span>}
      </span>
      {!note && !hush && <span aria-hidden className={cn(bubble, 'hidden px-2.5 py-1.5 text-caption1 group-hover:block group-has-focus-visible:block')}>{label}</span>}
    </span>
  )
}
