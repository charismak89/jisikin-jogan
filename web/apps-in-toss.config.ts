// 앱인토스 미니앱 설정(2026-12-08). `npm run build:toss` 가 vite 로 dist-toss 를 만든 뒤 `ait build` 가 이 파일을 읽어 premarket-3min.ait 를 만든다.
// appName 은 콘솔에 등록한 값과 같아야 하고 바꿀 수 없다(사용자 결정: 앱 이름 "개장 전 3분").
import { defineConfig } from '@apps-in-toss/web-framework/config'

export default defineConfig({
  appName: 'premarket-3min',
  permissions: [],
  webBundleDir: 'dist-toss',
  // 비게임 체크리스트: 앱인토스 내비게이션 바 사용, 라이트 모드
  navigationBar: { withBackButton: true, withHomeButton: true, theme: 'light' },
})
