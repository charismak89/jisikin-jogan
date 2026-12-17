// 아침 알림 받기 카드(2026-12-11 "아침 알림 미리 만들기", 스펙 docs/specs/2026-12-11-toss-morning-alarm.md).
// 미니앱 빌드(TOSS)이고 toss.ts 의 ALARM_CODE 가 비어 있지 않을 때만 그린다. 2026-12-17 콘솔 등록 뒤 ALARM_CODE 를 채워
// 미니앱 빌드에서만 보인다(웹 메인, 실험실에는 없음). 알림 검수 반려나 12/30 종료 뒤엔 ALARM_CODE 를 비워 카드를 내린다.
// 발송은 서버가 하지 않는다. 콘솔 '토스에게 발송 요청'의 정기 발송(평일 ALARM_TIME)이 동의한 사용자에게 보낸다.
// 동의 화면은 토스가 그린다(Notification.requestAgreement). 진입하자마자 띄우지 않고 사용자가 단추를 누를 때만 연다(앱인토스 비게임 가이드 P6).
import { useState } from 'react'
import { Card } from './components/ui/card'
import { Button } from './components/ui/button'
import { useToast } from './components/ui/toast'
import { ALARM_CODE, ALARM_TIME, tlog } from './toss'

const KEY = 'pm3-alarm'   // 이 기기에서 동의를 마쳤는지(토스가 동의 상태를 돌려주는 조회 API 는 없어 기기에 기억한다)

export function TossAlarm() {
  const toast = useToast()
  const [on, setOn] = useState(() => { try { return localStorage.getItem(KEY) === '1' } catch { return false } })
  const [busy, setBusy] = useState(false)
  const done = () => { try { localStorage.setItem(KEY, '1') } catch { /* 저장 불가 */ } setOn(true) }

  const ask = async () => {
    if (busy) return
    setBusy(true)
    try {
      const { Notification } = await import('@apps-in-toss/web-framework')
      if (!Notification.requestAgreement.isSupported()) {
        toast('토스 앱을 최신 버전으로 업데이트하면 알림을 받을 수 있어요.', { tone: 'negative' })
        setBusy(false)
        return
      }
      // cleanup 은 SDK 가 이벤트를 비동기로 보내 정해진 뒤에 불리지만, 호스트 구현에 기대지 않게 let 으로 둔다(reviewer 권장)
      let cleanup: (() => void) | undefined
      cleanup = Notification.requestAgreement({
        options: { templateCode: ALARM_CODE },
        onEvent: ({ type }) => {
          cleanup?.()
          setBusy(false)
          if (type === 'newAgreement' || type === 'alreadyAgreed') {
            done()
            if (type === 'newAgreement') tlog('alarm_on')
            toast(`평일 오전 ${ALARM_TIME}에 알려 드릴게요.`)
          } else {
            toast('알림을 켜지 않았어요. 언제든 다시 켤 수 있어요.')
          }
        },
        onError: () => {
          cleanup?.()
          setBusy(false)
          toast('알림 신청 창을 열지 못했어요. 잠시 뒤 다시 눌러 주세요.', { tone: 'negative' })
        },
      })
    } catch {
      setBusy(false)
      toast('알림 신청 창을 열지 못했어요. 잠시 뒤 다시 눌러 주세요.', { tone: 'negative' })
    }
  }

  if (on) {
    return (
      <p role="note" className="rounded-md bg-fill px-3 py-2 text-caption1 leading-relaxed text-fg-2">
        이 기기에서 평일 오전 {ALARM_TIME} 알림을 신청했어요. 알림 설정은 토스 설정의 알림 메뉴에서 바꿀 수 있어요.
      </p>
    )
  }
  return (
    <Card aria-label="아침 알림">
      <h2 className="text-headline2 font-bold text-fg">아침 알림 받기</h2>
      <p className="mt-1 text-body2 leading-relaxed text-fg-2">평일 오전 {ALARM_TIME}에 시초가 범위 알림을 토스로 보내 드려요.</p>
      <Button variant="secondary" onClick={ask} disabled={busy} className="mt-3 min-h-touch w-full">알림 받기</Button>
    </Card>
  )
}
