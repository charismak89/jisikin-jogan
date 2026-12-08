// 저장소 루트 기준 주소. 앱 스크립트는 언제나 v6/assets/ 또는 labs/assets/(실험실)에 있으니 스크립트 위치에서 두 단계 올라가면 루트다.
// 루트(/jisikin-jogan/), /v6/, /labs/ 어디서 열든 같은 파일을 가리킨다(2026-10-19 v6 메인 전환, 2026-11-27 실험실 앱 메인 전환).
/** 화면 버전(web/versions.json). '7.0-beta.1' → 'v7.0 beta.1' */
import V from '../../versions.json'
export const versions = { main: V.main, labs: V.labs }
export const vlabel = (v: string) => 'v' + v.replace('-beta.', ' beta.')
// 앱인토스 미니앱(toss 빌드)은 토스 도메인에서 열리니 데이터는 공개 사이트 주소로 받는다(GitHub Pages 는 CORS 를 연다)
export const site = (p: string) => import.meta.env.MODE === 'toss' ? 'https://charismak89.github.io/jisikin-jogan/' + p : new URL('../../' + p, import.meta.url).href
