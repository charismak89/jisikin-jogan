import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import type { Live } from '../../lib/live'
import { Button } from './ui/button'
import { SheetContent } from './ui/sheet'
import { Chip, ChipGroup } from './ui/chip'
import { Input, Textarea } from './ui/input'
import { useToast } from './ui/toast'

// 글은 중계기 VM 에만 저장된다(저장소에는 올리지 않는다). 키 없이 보낸다(중계기 PUBLIC_VIEW). 지인 키는 2026-11-10 없앴다.
const CATS = ['제안', '오류', '예측', '기타']

export function Feedback({ live, tab }: { live: Live; tab: string }) {
  const [open, setOpen] = useState(false)
  const [cat, setCat] = useState(CATS[0])
  const [text, setText] = useState('')
  const [nick, setNick] = useState(() => { try { return localStorage.getItem('jj-nick') || '' } catch { return '' } })
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  const send = (ev: React.FormEvent) => {
    ev.preventDefault()
    const t = text.trim()
    if (!t) return
    try { localStorage.setItem('jj-nick', nick.trim()) } catch { /* 저장 불가 */ }
    setBusy(true); setMsg('보내는 중…')
    fetch(live.D.relay + '/v1/feedback', {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' },   // text/plain — 사전 요청 없이 보낸다
      body: JSON.stringify({ cat, text: t, nick: nick.trim(), ctx: { issue: live.D.issue, tab: tab === 'brief' ? 'brief' : 'dash', mode: live.krxOK === false ? 'krx-fail' : 'krx', w: String(window.innerWidth), page: location.pathname } }),
    }).then((r) => {
      if (r.ok) {
        setText('')
        // 7.9-beta.2: 보내면 창을 바로 닫고 결과는 토스트로(1.6초 기다리지 않는다). 실패는 지금처럼 창 안 글로 남긴다
        // 토스트는 창이 닫힌 뒤(퇴장 150ms) 띄운다. 창이 열려 있는 동안은 화면 읽기가 창 밖 토스트를 읽지 않는다
        setOpen(false); setTimeout(() => toast('받았습니다. 토요일 점검 때 읽겠습니다.'), 200); return
      }
      setMsg(r.status === 429 ? '지금은 더 보낼 수 없어요. 잠시 뒤나 내일 다시 보내 주세요.' : `보내지 못했어요 (오류 ${r.status}). 잠시 뒤 다시 시도해 주세요.`)
    }, () => setMsg('보내지 못했어요. 연결을 확인하고 다시 시도해 주세요.')).then(() => setBusy(false))
  }

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { setOpen(o); if (o) setMsg('') }}>
      <Dialog.Trigger asChild><Button variant="assistive" size="small">의견</Button></Dialog.Trigger>
      {/* 표준 A Sheet(휴대폰 아래 시트, 넓은 화면 가운데 창), Chip, Textarea, Input */}
        <SheetContent title="의견 보내기" closeLabel="" description="틀린 값, 보고 싶은 것, 예측이 맞았는지 무엇이든 적어 주세요. 운영자와 Claude가 읽고 매주 토요일 개선 계획에 반영합니다." className="sm:max-w-xl">
          <form onSubmit={send}>
            <ChipGroup label="분류">
              {CATS.map((c) => <Chip key={c} selected={cat === c} onClick={() => setCat(c)}>{c}</Chip>)}
            </ChipGroup>
            <label className="sr-only" htmlFor="fb-text">의견 내용</label>
            <Textarea id="fb-text" value={text} onChange={(e) => setText(e.target.value)} maxLength={1000} rows={4} autoFocus
              placeholder="예) 하이닉스 시가가 증권 앱과 달라요 / 코스닥도 보고 싶어요" className="mt-2 sm:min-h-40" />
            <label className="sr-only" htmlFor="fb-nick">닉네임 (선택)</label>
            <Input id="fb-nick" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={20} placeholder="닉네임 (선택)" autoComplete="nickname" className="mt-2" />
            <div className="mt-3 flex gap-2">
              <Dialog.Close asChild><Button type="button" variant="assistive" className="flex-1">닫기</Button></Dialog.Close>
              <Button type="submit" disabled={busy || !text.trim()} className="flex-1">보내기</Button>
            </div>
            <p role="status" aria-live="polite" className="mt-2 min-h-5 text-label2 text-fg-2">{msg}</p>
          </form>
        </SheetContent>
    </Dialog.Root>
  )
}
