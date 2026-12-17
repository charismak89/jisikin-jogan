// 미니앱 공유 단추(2026-12-09 사용자 결정 "다음 단계 준비": 공유 링크로 들어온 사람은 광고 조건 500명의 자연 유입에 들어간다).
// 미니앱 빌드(TOSS)에서만 그린다. SDK 는 동적 import 라 메인과 실험실 산출물에는 들어가지 않는다.
// Share.createLink 는 intoss:// 딥링크로 토스 공유 링크를 만든다. 정식 출시 전(QR 테스트)에는 실패할 수 있어 토스트로 알린다.
// 공유 문구는 앱 소개만 쓴다. 오늘 범위 숫자나 '맞았다' 같은 결과는 넣지 않는다(투자 권유 오해, 앱인토스 서비스 오픈 정책).
// 2026-12-11(스펙 docs/specs/2026-12-11-score-share-dart.md): 공유를 대시보드 카드로도 키웠다(ShareCard).
// 2026-12-12(스펙 docs/specs/2026-12-12-score-share-layout.md): 맨 위 홈 화면 안내 띠를 없애고, 공유 카드를 2단(공유, 홈 화면에 추가하는 법)으로 바꿨다.
// 벤치마킹: '내일 주가 미리보기'는 첫 화면에 "친구에게도 알려주기" 카드와 홈 화면 추가 안내를 둔다. 둘 다 푸시 없이 재방문을 늘리는 장치다(policy.md P8 해당 없음).
import { useState } from 'react'
import { IconButton } from './components/ui/icon-button'
import { useToast } from './components/ui/toast'
import { Card } from './components/ui/card'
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

/** 대시보드 공유 카드(2026-12-12 KK 시안 요청으로 2단). 왼쪽 '친구에게 공유', 오른쪽 '홈 화면에 추가하는 법'.
 *  홈 화면 칸은 추가 기능이 아니라 안내다. SDK 3.12.2 에는 홈 화면 추가 함수가 없고 토스 내비게이션 바 더보기(⋯) 메뉴의 '휴대폰 홈 화면에 추가'가 그 일을 한다
 *  (공식 문서 bedrock/reference/framework/UI/NavigationBar, 메뉴 이름은 2026-12-12 QR 테스트 화면 기준). 앱 이름 옆 집 모양 단추는 미니앱 첫 화면으로 돌아가는 홈 버튼이라 안내에서 구분한다.
 *  칸 아이콘도 집 모양을 쓰지 않고 더보기 메뉴와 같은 원 안 더하기를 쓴다(2026-12-12 KK).
 *  누르면 같은 카드 안에 안내가 펼쳐진다(바텀시트를 띄우지 않는다, policy.md P6). 문구는 앱 소개만(오늘 범위 숫자나 채점 결과를 넣지 않는다, 위 머리말 참고) */
export function ShareCard() {
  const { busy, onShare } = useShare('card')
  const [guide, setGuide] = useState(false)
  const tile = 'flex min-h-touch min-w-0 flex-col items-start gap-1 rounded-md bg-fill px-3 py-3 text-left transition-colors hover:bg-fill-strong focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-60'
  return (
    <Card aria-label="친구에게 알려 주기와 홈 화면에 추가하는 법" className="py-4 sm:py-5">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className={tile} onClick={onShare} disabled={busy}>
          <span className="text-fg"><ShareIcon /></span>
          <span className="text-label1 font-bold text-fg">친구에게 공유</span>
          <span className="text-caption1 text-fg-2">토스에서 바로 열려요</span>
        </button>
        <button type="button" id="home-guide-btn" className={tile} aria-expanded={guide} aria-controls="home-guide"
          onClick={() => { if (!guide) tlog('home_guide'); setGuide(!guide) }}>
          <span className="flex w-full items-center justify-between text-fg"><AddIcon /><Chevron open={guide} /></span>
          <span className="text-label1 font-bold text-fg">홈 화면에 추가하는 법</span>
          <span className="text-caption1 text-fg-2">아침에 바로 열 수 있어요</span>
        </button>
      </div>
      {/* 2026-12-12 KK QR 테스트: 문장 아래 빈 공간이 커서 닫기가 떠 보였다. 아래 안쪽 여백을 줄이고 닫기를 문장 바로 아래에 붙였다(누르는 영역 44px 은 유지, -mr 로 글자 끝을 문장 끝에 맞춤).
          2026-12-17(12/12 QR 화면에서 미룬 손질): 닫기 아래가 아직 넓었다. 44px 단추 안 아래쪽 빈칸이 테두리 안에 다 들어가서다. 안쪽 아래 여백을 없애고 단추 줄을 -mb-1 로 내려 단추 아래 4px 이 테두리 밖으로 나가게 했다(누르는 영역은 그대로) */}
      <div id="home-guide" hidden={!guide} className="mt-3 rounded-md border border-line px-3 pb-0 pt-3">
        <p className="text-caption1 leading-relaxed text-fg">
          위쪽 더보기(⋯)에서 '휴대폰 홈 화면에 추가'를 누르세요. 앱 이름 옆 집 모양은 첫 화면으로 가는 버튼이에요.
        </p>
        <div className="-mb-1 -mr-2 flex justify-end">
          <button type="button" onClick={() => { setGuide(false); document.getElementById('home-guide-btn')?.focus() }} className="min-h-touch rounded-md px-2 text-caption1 font-bold text-fg-2 hover:bg-fill">닫기</button>
        </div>
      </div>
    </Card>
  )
}

/** 안내 칸이 펼쳐지는 단추라는 표시. 펼치면 위로 뒤집힌다 */
const Chevron = ({ open }: { open: boolean }) => (
  <svg aria-hidden width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"
    className={open ? 'rotate-180 transition-transform' : 'transition-transform'}>
    <path d="m4 6 4 4 4-4" />
  </svg>
)

/** 토스 더보기 메뉴의 '휴대폰 홈 화면에 추가'와 같은 모양: 채운 원 안 더하기. 더하기는 카드 바탕색으로 뚫어 다크 모드에서도 반전된다 */
const AddIcon = () => (
  <svg aria-hidden width="20" height="20" viewBox="0 0 20 20">
    <circle cx="10" cy="10" r="8.5" fill="currentColor" />
    <path d="M10 6.25v7.5M6.25 10h7.5" stroke="var(--color-card)" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
)
