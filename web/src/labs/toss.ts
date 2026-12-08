// 앱인토스 미니앱 빌드(2026-12-08, 사용자 결정 "원형을 맞추고 라이트는 패키징만").
// `vite build --mode toss` 일 때만 참이다. 메인과 실험실 산출물에서는 상수 false 로 빠진다.
// 이 빌드에서 끄는 것: 관심 탭, 의견 버튼, 테마 단추(라이트 고정), 지난 회차와 실험실 링크, DART 종목 일정, 실험실 띠.
// 앱인토스 규칙: 외부 도메인 이동과 iframe 금지, 라이트 모드, 자체 로그인 금지(developers-apps-in-toss.toss.im 비게임 체크리스트).
export const TOSS = import.meta.env.MODE === 'toss'
// 실시간 차트 스위치(2026-12-08 결정 "켜 두되 바로 끌 수 있게"): VITE_TOSS_LIVE=perp npm run build:toss 로 빌드하면
// 토스 중계기를 부르지 않고 해외 추종가만 쓴다(src/lib/live.ts 의 KRX)
// 중계기 끄기: VITE_TOSS_LIVE=perp 이면 실시간 차트(live.ts)와 수급(NowCard FlowRow) 모두 토스 중계기를 부르지 않는다
export const RELAY_OFF = TOSS && import.meta.env.VITE_TOSS_LIVE === 'perp'
