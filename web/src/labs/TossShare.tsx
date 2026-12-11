// 미니앱 공유 단추(2026-12-09 사용자 결정 "다음 단계 준비": 공유 링크로 들어온 사람은 광고 조건 500명의 자연 유입에 들어간다).
// 미니앱 빌드(TOSS)에서만 그린다. SDK 는 동적 import 라 메인과 실험실 산출물에는 들어가지 않는다.
// Share.createLink 는 intoss:// 딥링크로 토스 공유 링크를 만든다. 정식 출시 전(QR 테스트)에는 실패할 수 있어 토스트로 알린다.
// 공유 문구는 앱 소개만 쓴다. 오늘 범위 숫자나 '맞았다' 같은 결과는 넣지 않는다(투자 권유 오해, 앱인토스 서비스 오픈 정책).
// 2026-12-11(스펙 docs/specs/2026-12-11-score-share-dart.md): 공유를 대시보드 카드로도 키우고(ShareCard), 홈 화면 추가 안내(HomeHint)를 더했다.
// 벤치마킹: '내일 주가 미리보기'는 첫 화면에 "친구에게도 알려주기" 카드와 홈 화면 추가 안내를 둔다. 둘 다 푸시 없이 재방문을 늘리는 장치다(policy.md P8 해당 없음).
import { useState } from 'react'
import { IconButton } from './components/ui/icon-button'
import { useToast } from './components/ui/toast'
import { Card } from './components/ui/card'
import { Button } from './components/ui/button'
import { tlog } from './toss'

const APP = 'intoss://premarket-3min'
// 2026-12-09 policy-reviewer 권장: 계산 근거(야간선물)와 AI 표기를 같이 넣는다
const MESSAGE = '개장 전 3분: 야간선물로 계산한 시초가 범위와 AI 아침 브리핑을 확인해 보세요.'

/** 공유 동작. where 는 지표 이벤트(share_tap)에 붙여 머리글 아이콘과 카드 중 어디서 눌렀는지 본다 */
function useShare(where: 'header' | 'card') {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const onShare = async () => {
    if (busy) return
    setBusy(true)
    tlog('share_tap', { where })
    try {
      const { Share } = await import('@apps-in-toss/web-framework')
      const link = await Share.createLink({ path: APP })
      await Share.sendMessage({ message: `${MESSAGE}\n${link}` })
    } catch {
      toast('공유 창을 열지 못했어요. 잠시 뒤 다시 눌러 주세요.', { tone: 'negative' })
    } finally {
      setBusy(false)
    }
  }
  return { busy, onShare }
}

export function TossShare() {
  const { busy, onShare } = useShare('header')
  return (
    <IconButton onClick={onShare} disabled={busy} aria-label="친구에게 공유하기" title="공유하기">
      <ShareIcon />
    </IconButton>
  )
}

const ShareIcon = () => (
  <svg aria-hidden width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 2.5v10M6.5 6 10 2.5 13.5 6M4 10v5.5a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V10" />
  </svg>
)

/** 대시보드 공유 카드. 문구는 앱 소개만(오늘 범위 숫자나 채점 결과를 넣지 않는다, 위 머리말 참고) */
export function ShareCard() {
  const { busy, onShare } = useShare('card')
  return (
    <Card aria-label="친구에게 알려 주기" className="py-4 sm:py-5">
      <p className="text-body1 font-bold text-fg">출근길에 같이 보는 사람에게 알려 주세요</p>
      <p className="mt-1 text-caption1 leading-relaxed text-fg-2">링크를 받은 사람은 토스에서 바로 열 수 있어요.</p>
      <Button variant="secondary" onClick={onShare} disabled={busy} className="mt-3 min-h-touch w-full"><ShareIcon />친구에게 공유하기</Button>
    </Card>
  )
}

// 홈 화면 추가 안내. SDK 3.12.2 에는 홈 화면 추가를 부르는 함수가 없고, 토스 내비게이션 바 더보기(⋯) 메뉴의 '홈 화면에 추가하기'가 그 기능을 맡는다
// (공식 문서 bedrock/reference/framework/UI/NavigationBar, 2026-12-11 확인). 그래서 안내 글만 둔다.
// 첫 진입에는 AI 안내 카드가 있어 두 번째 방문한 날부터, 그리고 AI 안내를 확인한 뒤에만 보인다(두 안내가 겹치지 않게). '닫기'를 누르면 이 기기에서 다시 안 보인다.
const HOME_OK = 'pm3-home-hint'
const SEEN = 'pm3-first-day'
const AI_OK = 'pm3-ai-notice'   // App.tsx AiNotice 와 같은 키
export function HomeHint({ today }: { today: string }) {
  const [show, setShow] = useState(() => {
    try {
      if (localStorage.getItem(HOME_OK) === '1') return false
      const first = localStorage.getItem(SEEN)
      if (!first) { localStorage.setItem(SEEN, today); return false }
      return first < today && localStorage.getItem(AI_OK) === '1'
    } catch { return false }
  })
  if (!show) return null
  const close = () => { try { localStorage.setItem(HOME_OK, '1') } catch { /* 저장 불가 */ } setShow(false) }
  return (
    <div role="note" className="mb-3 flex items-start gap-3 rounded-md border border-line bg-card px-3 py-3">
      <div className="min-w-0 flex-1">
        <p className="text-body2 font-semibold text-fg">홈 화면에 추가하면 아침마다 바로 열 수 있어요</p>
        <p className="mt-1 text-caption1 leading-relaxed text-fg-2">화면 위쪽 더보기(⋯)를 누르고 '홈 화면에 추가하기'를 고르세요.</p>
      </div>
      <Button size="small" variant="assistive" onClick={close} className="shrink-0">닫기</Button>
    </div>
  )
}
