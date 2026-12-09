// 앱인토스 미니앱 빌드(2026-12-08, 사용자 결정 "원형을 맞추고 라이트는 패키징만").
// `vite build --mode toss` 일 때만 참이다. 메인과 실험실 산출물에서는 상수 false 로 빠진다.
// 이 빌드에서 끄는 것: 관심 탭, 의견 버튼, 테마 단추(라이트 고정), 지난 회차와 실험실 링크, DART 종목 일정, 실험실 띠.
// 앱인토스 규칙: 외부 도메인 이동과 iframe 금지, 라이트 모드, 자체 로그인 금지(developers-apps-in-toss.toss.im 비게임 체크리스트).
export const TOSS = import.meta.env.MODE === 'toss'
// 실시간 차트 스위치(2026-12-08 결정 "켜 두되 바로 끌 수 있게"): VITE_TOSS_LIVE=perp npm run build:toss 로 빌드하면
// 토스 중계기를 부르지 않고 해외 추종가만 쓴다(src/lib/live.ts 의 KRX)
// 중계기 끄기: VITE_TOSS_LIVE=perp 이면 실시간 차트(live.ts)와 수급(NowCard FlowRow) 모두 토스 중계기를 부르지 않는다
export const RELAY_OFF = TOSS && import.meta.env.VITE_TOSS_LIVE === 'perp'

// 앱인토스 핵심 지표용 이벤트(2026-12-09 출시 뒤 "알아서 진행"). 콘솔 '핵심 지표'에서 이 log_name 으로 전환 지표를 만든다.
// 미니앱 빌드에서만 보낸다. SDK 는 동적 import 라 메인과 실험실 산출물에는 들어가지 않는다. 미지원 앱 버전은 SDK 가 조용히 무시한다.
//   range_view: 오늘 회차 데이터로 대시보드를 본 순간(대표 전환 후보, 핵심 행동 "출근길에 오늘 시초가 범위 확인")
//   brief_open, schedule_open: 브리핑, 일정 탭을 연 순간(보조 전환 후보)
export function tlog(name: 'range_view' | 'brief_open' | 'schedule_open', params: Record<string, string> = {}) {
  if (!TOSS) return
  import('@apps-in-toss/web-framework').then(({ Analytics }) => Analytics.log({ log_name: name, log_type: 'event', params })).catch(() => { /* 기록 실패는 화면에 영향 없음 */ })
}
