// 실험실 플래그(2026-11-27 사용자 결정 "실험실에 먼저 반영, 승인하면 메인 전환").
// 메인과 실험실이 같은 web/src/labs 를 빌드하므로, 승인 전 기능은 이 값 뒤에 둔다. 메인과 미니앱 빌드에서는 상수 false 라 산출물에서 빠진다.
// 2026-12-23(KK "유저가 누르면 이전 디자인으로 돌아가게"): 실험실 빌드에서는 '새 디자인을 보는 중'이라는 뜻이다. 이전 디자인을 고르면 false 라 메인과 같은 화면이 나온다.
// 값은 labs.html 이 첫 그림 전에 단 <html data-design> 에서 한 번 읽는다. 파일 맨 위에서 이 값으로 정하는 글이 있어, 바꿀 때는 새로 고친다(Design.tsx)
export const IS_LABS = import.meta.env.MODE === 'labs'
export const LAB = import.meta.env.MODE === 'labs' && document.documentElement.dataset.design !== 'old'
