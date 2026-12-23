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
//   read_open: 새 디자인의 '3분에 읽기'를 연 순간(2026-12-23). 브리핑 탭 대신 이 화면에서 읽는 사람이 생겨 brief_open 이 줄 수 있다. 누를 때마다 보낸다
//   design 파라미터: range_view, brief_open, schedule_open 에 new, old 를 붙인다. 디자인을 바꾸면 새로 고쳐 range_view 가 한 번 더 간다
//   alarm_on: 아침 알림에 새로 동의한 순간(TossAlarm, ALARM_CODE 가 있을 때만)
//   home_guide: 공유 카드의 '홈 화면에 추가하는 법'을 펼친 순간(2026-12-12). 콘솔 등록은 하지 않아도 된다
//   share_tap: 공유를 누른 순간(2026-12-11, params.where = header 머리글 아이콘 | card 대시보드 카드). 콘솔 등록은 하지 않아도 된다(보조 확인용)
export function tlog(name: 'range_view' | 'brief_open' | 'schedule_open' | 'alarm_on' | 'share_tap' | 'read_open' | 'home_guide', params: Record<string, string> = {}) {
  if (!TOSS) return
  import('@apps-in-toss/web-framework').then(({ Analytics }) => Analytics.log({ log_name: name, log_type: 'event', params })).catch(() => { /* 기록 실패는 화면에 영향 없음 */ })
}

// 아침 알림(2026-12-11, 스펙 docs/specs/2026-12-11-toss-morning-alarm.md). 출시 여부는 12/17 전후 수치를 보고 KK가 정한다.
// ALARM_CODE: 콘솔 '푸시알림'의 발송 코드. 2026-12-17 KK가 콘솔에 등록하고 알려 준 값이다(정기 발송, 평일 08:10, 12/30 종료).
// 비우면 아침 알림 카드가 어느 빌드에도 나오지 않는다.
//   켜는 순서: 콘솔에서 알림 동의문과 정기 발송 요청을 만들어 검수 요청 → 이 값에 발송 코드를 넣는 PR → (가능하면 검수 승인 뒤) toss-deploy → 검토 요청.
//   검수 승인 전에 다른 까닭으로 toss-deploy 하거나, 반려되거나, 12/30 캠페인을 늘리지 않으면 이 값을 비운다.
// ALARM_TIME: 카드 문구에 쓰는 시각. 콘솔 정기 발송 시각과 반드시 같게 둔다(docs/appintoss/store.md '아침 알림').
export const ALARM_CODE: string = 'premarket-3min-push'
export const ALARM_TIME = '8시 10분'
