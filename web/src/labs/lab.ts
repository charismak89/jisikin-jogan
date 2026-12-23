// 실험실 플래그(2026-11-27 사용자 결정 "실험실에 먼저 반영, 승인하면 메인 전환").
// 메인과 실험실이 같은 web/src/labs 를 빌드하므로, 승인 전 기능은 LAB 뒤에 둔다. 메인과 미니앱 빌드에서는 상수 false 라 산출물에서 빠진다.
export const LAB = import.meta.env.MODE === 'labs'
// 디자인(2026-12-23 KK "바로 메인 반영해주고", "이전 디자인은 기한 없이 유지"): NEW 는 새 디자인을 보는 중, 아니면 이전 디자인(7.34 까지의 화면)이다.
// 값은 index.html 과 labs.html 이 첫 그림 전에 단 <html data-design> 에서 한 번 읽는다. 파일 맨 위에서 이 값으로 정하는 글이 있어, 바꿀 때는 새로 고친다(Design.tsx).
// 새 기능은 두 디자인에 다 넣을지 먼저 정한다. 화면을 고치면 두 디자인을 다 본다. 미니앱은 아직 이전 디자인이다
export const NEW = import.meta.env.MODE !== 'toss' && document.documentElement.dataset.design !== 'old'
