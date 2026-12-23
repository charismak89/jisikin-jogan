# DESIGN — 지식인 조간 화면 규칙

이 저장소는 표준 A(원티드 몽타주, 정보형 화면)로 옮기는 중이다(2026-11-26 시작). 표준 A 의 원본은 `charismak89/etf-butler` 의 `design-standard-a/`(`DESIGN.md`, `web/scripts/gen-tokens.mjs`, `web/src/components/ui/`, 2026-12-01 mock-invest-bot 에서 옮김)다.
- 실험실(`web/src/labs/`, 주소 `/labs/`)은 표준 A 로 그린다. 1절과 2-1을 따른다.
- 메인 v6(`web/src/App.tsx`, `components/`, 루트 `index.html`, `v6/`)는 아직 옛 토스풍 토큰이다. 2-2를 따른다. 실험실을 메인으로 전환하는 PR 에서 2-2와 옛 코드를 지운다.
- 한 화면 안에 옛 토큰과 몽타주 토큰을 섞지 않는다. 실험실이 쓰던 공유 컴포넌트는 `web/src/labs/components/` 로 복사해 고쳤다.
- 지난 회차 HTML(`archive/`)과 그 스타일(`style.css`, `template-v5.html`)은 바꾸지 않으므로 이 규칙을 넣지 않는다.
고치는 절차(빌드, regress, uicheck, uishots)는 `.claude/rules/web.md` 에 있다. 토큰 갱신은 `cd web && npm run tokens`(생성 파일은 손으로 고치지 않는다), 확인은 `npm run tokens:check`(build 가 먼저 돈다).

## 1. 공통 규칙 (표준 A 저장소 같은 글)

이 절을 고치면 표준 A 를 쓰는 다른 저장소 `DESIGN.md` 1절도 같은 날 같은 글로 고친다. 저장소마다 다른 값은 2절 이하에 쓴다.

색
- 컴포넌트에는 색 값을 직접 쓰지 않는다. `index.css` `@theme inline` 이름(`bg-card`, `text-fg-2`, `text-up` 등)만 쓴다. 차트 SVG 도 `var(--mt-…)` 로 칠한다.
- 바탕은 `bg-bg-2`(옅은 회색), 카드는 `bg-card`(흰색), 행동은 파랑 하나(`bg-brand`)다. 몽타주처럼 면을 색으로 칠하지 않고 얇은 선(`ring-line-2`)과 옅은 채움(`bg-fill`)으로 나눈다.
- 등락은 `text-up`(빨강), `text-down`(파랑), `text-flat`만 쓴다. 국내 증시 관례다. `negative`(빨강)는 오류와 실패에만 쓴다. 등락과 오류를 같은 토큰으로 칠하지 않는다.
- 색만으로 뜻을 전하지 않는다. 등락은 부호와 ▲▼, 상태는 점과 글자를 같이 쓴다(`Badge`).
- 조간에서 올린 토큰: `bg-inverse`(말풍선, 토스트), `bg-scrim`(시트 뒤 어둡게, 검정 40%), `bg-band`와 `band-line`(차트 예상 구간 띠와 경계선). 앱에서 같은 쓰임을 따로 만들지 않는다.
- 다크는 같은 토큰 이름에 몽타주 다크 값을 덮는다. 테마는 시스템, 라이트, 다크 셋이고, 첫 화면 전에 `index.html` 인라인 스크립트가 `data-theme` 을 정한다.

대비 (WCAG 2.1 AA: 18px 미만 4.5:1, 18px 이상 굵은 글자 3:1)
- 정보가 되는 글자는 `text-fg`, `text-fg-2` 로 쓴다.
- `text-fg-3`(몽타주 tertiary, 라이트 3.67:1)은 18px 이상 글자나 없어도 되는 보조 표시에만 쓴다.
- `text-positive`(초록, 라이트 2.46:1)는 글자에 쓰지 않는다. 점, 아이콘, 옅은 배경(`bg-positive-subtle`)에만 쓴다.
- 배지(12px) 글자는 모두 `text-fg` 다. 상태 색은 점과 옅은 바탕으로만 나눈다. 색 글자는 옅은 바탕 위에서 4.5:1 이 안 나온다(라이트 brand-fg 4.49).
- 주 단추는 `bg-brand-btn` 이다. 라이트는 brand.primary, 다크는 brand.heavy 다. 다크 brand.primary(#3385FF) 위 흰 글자는 3.54:1 이다.
- `text-negative`(3.44:1), `text-cautionary`(2.24:1)도 18px 미만 글자에 쓰지 않는다. 오류 문장은 `text-fg` 글자에 빨강 점이나 아이콘을 붙인다. 삭제 아이콘은 `text-fg` 로 그리고 빨강은 누른 뒤 확인 단계에만 쓴다.
- 포커스 테두리는 `focus-ring`(불투명 brand) 2px, 간격 2px 이다(전역 `:focus-visible`, 흰 카드 4.83:1, 다크 4.50:1). 입력칸에 `focus:outline-none` 을 쓰지 않는다. 몽타주 `line-brand-strong`(반투명)은 1.92:1 이라 쓰지 않는다.
- 토큰이나 패키지 버전을 바꾸는 PR 에는 `--report` 결과를 붙인다.

글자 (몽타주 타입 스케일, Tailwind `text-<이름>`)
- `title1` 32, `title3` 24: 첫 화면 결론, 숫자 타일
- `heading2` 20, `headline1` 18: 카드 제목
- `body1` 16, `body2` 15: 본문, 목록
- `label1` 14, `label2` 13: 라벨, 칩, 보조 값
- `caption1` 12: 캡션, 배지
- 굵기: 숫자와 제목 700, 라벨 600, 본문 400~500. 숫자에는 `.num`(tabular-nums)을 붙인다. 한국어 문장은 `word-break: keep-all`.

숫자 표기 (`web/src/lib/fmt.ts`)
- 천 단위 쉼표(`ko-KR`). 양수 `+`, 음수 `−`(U+2212), 0 은 부호 없음.
- 시각은 KST. 값이 없으면 `-` 처럼 비었다는 것이 드러나게 쓴다. 0 으로 채우지 않는다.

배치
- 본문 최대 폭 1120px. 좌우 여백 16px, 640px 부터 24px. 1024px 부터 2단.
- 카드: 모서리 16px(`rounded-lg`), 안쪽 여백 20px(640px 부터 24px), 그림자 `shadow-xs`. 단추: 48 / 40 / 32px 높이, 모서리 12 / 10 / 8px(몽타주 Button 규격).
- 그리드는 `grid-cols-1`(minmax(0,1fr))부터 쓴다. 390px 폭에서 가로 스크롤 0.
- 휴대폰의 주 조작은 누르는 영역을 44px(`min-h-touch`, `min-w-touch`) 이상으로 둔다. 32px small 단추는 모양을 두고 바깥 여백이나 가상 요소로 영역만 넓힌다. 기존 화면은 고칠 때, 새 화면은 처음부터 적용한다.

움직임 (2026-12-07)
- 움직임은 상태가 바뀐 것을 알릴 때만 쓴다. 지워도 정보를 잃지 않는 움직임은 넣지 않는다.
- 길이는 모션 토큰 넷만 쓴다. `--motion-fast` 110ms(누름, 색 바뀜), `--motion-moderate` 150ms(펼침, 사라짐), `--motion-enter` 240ms(시트, 토스트 등장), `--motion-slow` 400ms(시세 깜빡임). 값은 IBM Carbon productive 모션을 따른다.
- 곡선은 셋이다. `ease-standard`(보이는 채로 바뀜), `ease-enter`(들어옴), `ease-exit`(나감). 나갈 때는 들어올 때보다 짧게 한다(240ms 와 150ms).
- 정해 둔 움직임은 `animate-sheet-up`/`sheet-down`, `pop-in`/`pop-out`, `fade-in`/`fade-out`, `tick-up`/`tick-down`, `pulse-soft` 다. 앱에서 keyframes 를 따로 만들지 않는다.
- 마이크로인터랙션은 세 가지다. 단추와 칩은 누르면 97~98% 로 줄었다 돌아온다. 시세 칸은 값이 바뀐 순간 옅은 등락색(`up-subtle`, `down-subtle`)으로 400ms 칠한다(`Tick`). 실시간 상태 점은 천천히 밝기가 바뀐다(`StatusDot live`).
- 쓰지 않는 것: 숫자가 굴러가는 카운터(바뀌는 동안 값을 읽을 수 없다), 넓은 면을 쓸고 지나가는 반짝임(shimmer), 유리 질감과 3D 장식, 화면 전체가 움직이는 전환, 한 화면에서 여러 곳이 동시에 움직이는 것.
- `prefers-reduced-motion` 이면 움직임을 끈다(`index.css` 에 전역 한 덩어리). 로딩 표시도 멈추니 로딩은 글자("불러오는 중")를 같이 둔다(`Loading` 이 화면 읽기용 글자를 넣는다).

컴포넌트 (`web/src/components/ui/`)
- 있는 것: `Button`(primary, secondary, assistive), `Card`, `CardHeader`, `Badge`, `Tabs`, `Stat`.
- 2026-12-07 더한 것(4개 앱에서 두 번 이상 따로 만든 부품):
  - `Sheet`: 휴대폰은 아래 시트, 640px 부터 가운데 창. Radix Dialog 라 Esc, 바깥 누르기, 포커스 가두기가 들어 있다. 시트를 직접 만들지 않는다.
  - `Chip`, `ChipGroup`: 고르는 칩(모양 36px, 누르는 영역 44px, `aria-pressed`). `ValueChip`: 라벨과 값 한 쌍.
  - `Input`, `Textarea`, `Field`: 입력칸 44px. 오류는 빨강 테두리에 점과 `text-fg` 글을 붙인다.
  - `List`, `ListRow`: 왼쪽 제목과 보조 글, 오른쪽 값. 누를 수 있으면 행 전체가 44px 영역이다.
  - `IconButton`: 44px, `aria-label` 필수.
  - `StatusDot`: 줄 안 상태(점 + 글자). 상자 모양이 필요하면 `Badge`.
  - `Toast`(`ToastProvider`, `useToast`): 한 일의 결과를 4초 알림. 하나씩만 띄운다. 놓치면 안 되는 오류는 그 자리 글로도 남긴다.
  - `Skeleton`, `Loading`: 올 자리를 먼저 그린다. 회전 표시는 쓰지 않는다.
  - `EmptyState`: 무엇이 없고 다음에 무엇을 하면 되는지.
  - `Disclosure`: 접기와 펼치기(details).
  - `Tick`: 시세 깜빡임.
- 새로 만들 때: 몽타주 문서(montage.wanted.co.kr)에서 같은 이름 컴포넌트의 규격(크기, 상태, 이름)을 먼저 찾고 따른다. 없으면 shadcn 구조로 만든다.

Figma
- 값의 원천은 코드다(2026-12-07 사용자 결정). Figma 파일 「표준 A 디자인 토큰 (코드 사본)」은 원본 `design-standard-a/tokens.json` 을 옮긴 사본이고, Figma 에서 값을 고치지 않는다. 시안에서 새 값이 필요하면 원본 PR 로 토큰을 먼저 더한 뒤 Figma 를 다시 맞춘다(etf-butler `design-standard-a/DESIGN.md` 5절).

## 2. 이 저장소 값

### 2-1. 실험실 (표준 A, 2026-11-26, `@montage-ui/theme` 4.4.0)

- 2026-12-07 1절 갱신분(포커스 테두리 `focus-ring` 2px, 누르는 영역 `min-h-touch` 44px, 움직임 줄이기, `text-negative` 작은 글자 금지)은 리디자인 시범(실험실 7.9-beta.1)에서 옮겼다. 메인 화면을 바꾸지 않으려고 포커스와 움직임 줄이기는 `labs.html` 의 `<html data-lab>` 에만 걸었다(`labs.css` 의 `:root[data-lab]` 덩어리). 메인은 아직 예전 3px `line-brand-strong`(1.92:1)이다. 메인 전환 PR 에서 예전 `:focus-visible` 을 지우고 `[data-lab]` 을 뗀다. `inverse`, `scrim`, `band`, `band-line` 은 이 저장소 `labs.css` 에서 원본으로 올린 것이라 값이 같다.
- 선택 상태(실험실 7.9-beta.1부터): 고른 카드(첫 카드 종목 칸)는 `ring-2 ring-brand`, 필터 칩(관심 그룹, 일정 분류)은 `bg-inverse` 채움, 탭과 주/월 전환은 흰 알약(`bg-card` + `shadow-xs`)이다. 같은 뜻에 다른 모양을 새로 만들지 않는다.
- 탭 줄(7.10, 2026-12-07 메인 전환): 1024px 미만은 화면 아래 탭바(아이콘과 글자, 칸 52px), 1024px 부터 위에 붙는 탭 줄이다. 선택 모양은 같은 흰 알약이다. 붙는 줄 때문에 포커스가 가리지 않게 `<html data-nav>` 의 scroll-padding 을 쓴다(WCAG 2.2 2.4.11). 아래에 떠야 하는 것(토스트)은 `--nav-h` 만큼 올린다.
- 휴대폰 첫 화면 기준 크기: 412×689(2026-12-23 KK, S26 Ultra 크롬에서 주소창과 아래 막대를 뺀 높이). 첫 화면은 여기서 파란 단추까지 탭바 위에 들어와야 한다.
- 새 디자인 첫 화면(7.35, 2026-12-23 메인 전환, `Today.tsx`): 첫 줄에 답을 두고 숫자는 `text-display3`(몽타주 display3 36px), 문장 답은 `text-title3` 다. 채운 파랑(`bg-brand-btn`)은 화면에 하나, 높이 56px, 모서리 16px 이다. 머리말부터 단추까지 카드 없이 배경 위에 바로 놓고 나머지는 흰 카드다. 시간대 하늘 배경(`sky.css`)은 쓰지 않는다.
- **새 디자인(7.35, 2026-12-23 KK, 1절의 예외)**: 배치, 탭바, 단추, 모서리는 표준 A 그대로고 배경과 색만 `web/src/labs/tone.css` 가 `html[data-design=new]` 에서 덮어 쓴다. 배경은 연보라, 살구, 옅은 회색 그라데이션이고 네 탭과 덮는 화면(`FullPage`)이 같다. 등락색은 라이트 오름 #C41616, 다크 오름 #FF7070, 다크 내림 #5C9DFF(배경 위 16px 글자 4.5:1). 유리(흐림), 떠 있는 단추, 탭마다 달라지는 탭바는 KK 가 써 보고 뺐다.
- **탭 첫머리(새 디자인)**: 탭은 배경 위의 작은 제목, 큰 답 한 줄(24px), 작은 설명으로 시작하고 자세한 내용은 아래 흰 카드에 둔다(`components/ui/lead.tsx`). 큰 파란 단추(`components/ui/cta.tsx`)는 한 화면에 하나다.
- **디자인 바꾸기**: 머리말 단추(`Design.tsx`)가 새 디자인과 이전 디자인(7.34 까지의 화면)을 바꾼다. 이전 디자인은 기한 없이 두고 다음 전면 개편 때 뺀다(KK). 단추에는 누르면 갈 곳을 아이콘과 같이 쓰고("이전 디자인", "새 디자인"), 두 디자인에서 자리와 폭을 같게 둔다. 새 디자인으로 가는 단추만 `bg-inverse` 로 채운다. 화면을 고치면 두 디자인을 라이트와 다크로 본다.
- 덮는 화면(`components/FullPage.tsx`): 자세한 내용은 1024px 미만에서 화면을 다 덮고 그 이상은 가운데 창(최대 640px)이다. 뒤로 가기, Esc, 닫기로 닫고 누른 곳으로 포커스가 돌아온다. 머리에 진행 막대를 두는 화면(3분 읽기, `Read.tsx`)은 `head` 를 준다. 바탕은 탭과 같은 그라데이션이다. 짧은 선택은 `Sheet` 를 쓴다.
- 차트(7.10, 2026-12-07 메인 전환): 손으로만 보이는 값은 키보드(좌우 화살표)와 '표로 보기'로도 보인다. 크게 보기의 확대와 이동은 단추로도 된다(2.5.7).
- 같은 곳으로 가는 단추는 화면에 하나만 둔다. 브리핑 탭으로 가는 길은 요약 카드의 secondary 단추 하나다(첫 카드의 '브리핑 보기'는 뺐다).
- 차트 설명은 문장 한 줄 대신 차트와 같은 모양의 견본(범례)으로 쓴다. 성적(적중 수)은 범례와 떼어 앞에 문장으로 둔다(`K20Chart.tsx` `Legend`).
- 시안 사본: Figma 표준 A 파일 「조간 시안 7.9 (2026-12-07)」 페이지. 코드를 옮긴 사본이라 값은 코드를 따른다.

파일
- `web/src/styles/montage.css`: `scripts/gen-tokens.mjs` 생성(표준 A 원본과 같은 스크립트, 같은 결과).
- `web/src/labs/montage-night.css`: `scripts/gen-night.mjs` 생성. 첫 카드 밤 하늘(`data-sky="night"`)에 몽타주 다크 값을 그 카드 안에서만 덮는다. 몽타주 생성 파일은 다크 값을 `:root` 에만 걸어, 라이트 테마에서도 남색인 밤 카드에 쓸 수 없어서 만들었다.
- `web/src/labs/labs.css`: 실험실 스타일 입구. `@theme inline` 대응은 표준 A 원본 `design-standard-a/web/src/styles/index.css` 와 같은 글이고, 그 뒤에 이 저장소 확장만 더한다.
- `web/src/labs/components/ui/`: 표준 A 원본 `Button`, `Card`, `Badge`, `Tabs` 그대로. `Card` 에 캡션 `Cap` 만 더했다.
- `web/src/labs/lib/cn.ts`: tailwind-merge 에 몽타주 글자 크기 이름을 알려 준 `cn`. 원본 `cn` 은 `text-caption1` 과 `text-fg` 가 같이 오면 글자 크기를 지운다(2026-11-26 확인, 원본 저장소에 알릴 일).
- `web/src/labs/lib/tone.ts`: 등락 색 클래스(`text-up`, `text-down`). 공용 `lib/fmt.ts` 의 `dir()` 는 옛 이름(`text-dn`)이라 실험실은 쓰지 않는다.
- 테마: `data-theme`(라이트, 다크를 골랐을 때만 적고 시스템이면 비운다). 저장 키는 메인과 같은 `jj-theme`. 글꼴은 npm `pretendard` 를 빌드에 넣는다(외부 요청 없음).

토큰 대응 (`web/src/styles/index.css`)

| Tailwind 이름 | 몽타주 토큰 | 쓰임 |
| --- | --- | --- |
| `bg`, `bg-2` | background.neutral.primary, secondary | 화면 바탕 |
| `card` | surface.elevated.primary | 카드 |
| `fill`, `fill-strong` | surface.neutral.secondary, strong | 옅은 채움, 탭 바탕 |
| `fg`, `fg-2`, `fg-3` | foreground.neutral.primary, secondary, tertiary | 글자 |
| `line`, `line-2` | line.neutral.primary, secondary | 선 |
| `brand`, `brand-strong`, `brand-subtle`, `brand-fg` | surface.brand.*, foreground.brand.primary | 행동 |
| `positive`, `cautionary`, `negative` (+ `-subtle`) | foreground.*, surface.* | 상태 |
| `up`, `down`, `flat` | 생성 스크립트의 금융 토큰(red 40/60, blue 40/60, neutral.secondary) | 등락, 보합 |
| `on-brand`, `brand-btn` | static.white, `--btn-brand`(라이트 brand.primary, 다크 brand.heavy) | 주 단추 |
| `rounded-10` | radius.10 | 단추 medium, 탭 |

이 저장소 확장 (`labs.css` 끝, 몽타주 토큰을 섞어 만들고 값을 새로 적지 않는다)

| Tailwind 이름 | 만드는 법 | 쓰임 |
| --- | --- | --- |
| `inverse` | surface.neutral.inverse | 실험실 띠, 차트 말풍선 바탕(글자는 `text-fg-inverse`) |
| `scrim` | static.black 40% | 의견 창 뒤 어둡게 |
| `band`, `band-line` | foreground.cautionary 28%, foreground.cautionary | 07:45 예상 구간 띠와 선(옛 화면의 노란 띠) |

첫 카드 예외 (`web/src/labs/sky.css`)
- 시간대 하늘 그라데이션(새벽, 낮, 저녁, 밤과 각 다크)은 몽타주에 없어 이 파일에만 값을 적는다. 다른 카드에는 쓰지 않는다.
- 카드 안 글자와 등락색은 몽타주 토큰 그대로다. 하늘 위에 바로 놓이는 색 글자는 32px 숫자(`text-title1`)뿐이고, 작은 등락 숫자(종목 칸)는 흰 칸(`bg-card`) 위에 둔다.
- 상태 점: 장중 `fin-up`, 그 밖 accent.violet, 밤 foreground.cautionary. 점 옆에 글자가 같이 나온다.

대비 (2026-11-26 계산, 반투명 토큰은 바탕에 섞어서 잼)

| 조합 | 최소값 | 기준 |
| --- | --- | --- |
| `fg-2` 작은 글자, 라이트 하늘 5색 위 | 7.98 | 4.5 |
| `fg-2`(다크 값), 어두운 하늘 9색 위 | 7.06 | 4.5 |
| 큰 숫자 `up` / `down`, 라이트 하늘 위 | 3.88 / 5.57 | 3 (32px 굵은 글자) |
| 큰 숫자 `up` / `down`, 어두운 하늘 위 | 5.23 / 4.31 | 3 |
| 작은 등락 숫자, 흰 칸 / 다크 칸(#212225) 위 `up` | 4.58 / 5.47 | 4.5 |
| 작은 등락 숫자, 다크 칸 위 `down` | 4.50 | 4.5 (경계값) |

- 옛 화면의 캡션색(`--tx3`) 자리는 모두 `text-fg-2` 다. 몽타주 `fg-3`(3.67:1)은 입력 칸 안내 글자(placeholder)와 진행 막대처럼 없어도 되는 표시에만 썼다.
- 차트 크게 보기(`web/src/labs/components/ChartSheet.tsx`, 2026-11-27): TradingView Lightweight Charts 5.2.1(Apache-2.0)을 창을 열 때만 불러온다(gzip 약 64kB, 첫 화면 번들에 넣지 않는다). 색은 몽타주 토큰을 캔버스에 칠해 rgba 로 바꿔 넘긴다(토큰이 #RRGGBBAA 라서). 출처 표기는 차트 안 TradingView 로고(`attributionLogo`)라 끄지 않는다. 모바일은 전체 화면, 1024px 부터 가운데 창. 닫기 단추, Esc, 뒤로 가기로 닫힌다. 카드의 단추 이름(aria-label)은 '차트 크게 보기'다(uishots.py 가 누른다).
- 브리핑 전문(`web/src/labs/brief.css`, Shadow DOM): 본문 HTML 의 인라인 SVG 가 옛 이름(`--tx2`, `--tx3`, `--line`, `--line2`, `--ok`, `--panel`)을 쓰므로 `:host` 에서 그 이름을 몽타주 토큰으로 잇는다. 초록, 주황 글자는 4.5:1 이 안 나와 글자는 본문색으로 두고 색은 바탕과 점으로만 쓴다. 카드 왼쪽에 색 띠(left border accent)를 두지 않는다(2026-11-27 하방 체크에서 뺐다).

### 2-2. 메인 v6 (옛 토스풍, 전환 PR 에서 지움)

### 2-2-1. 옛 공통 규칙

두 저장소는 화면 결만 같다. 저장소·테마 키·발행 주소·빌드 산출물은 섞지 않는다.
2026-11-26 표준 A 로 1절을 바꾸기 전의 글이다. 메인 v6 만 이 규칙을 따른다. 고치지 않고 전환 PR 에서 지운다.

색
- 연회색 바탕(`--bg`) 위 흰 카드(`--card`), 강조는 파랑(`--brand`).
- 상승 빨강(`--up`) · 하락 파랑(`--dn`). 국내 증시 관례다.
- 색만으로 뜻을 전하지 않는다. 등락은 부호와 ▲▼, 상태는 점과 글자(정상·실패·미확인)를 같이 쓴다.
- 컴포넌트에 색 값을 직접 쓰지 않는다. `index.css` `:root` 토큰과 Tailwind `@theme inline` 이름(`text-tx3`, `bg-card` 등)만 쓴다. 차트 SVG 도 `var(--…)` 로 칠한다.
- 다크는 같은 토큰 이름에 다크 값을 덮는다. 테마는 시스템·라이트·다크 세 가지이고, 첫 화면이 그려지기 전에 `index.html` 인라인 스크립트가 정한다.
- 글자 대비 목표는 WCAG 2.1 AA 다. 18px 미만 글자는 4.5:1, 18px 이상 굵은 숫자는 3:1. 토큰을 바꾸는 PR 에는 흰 카드·`--bg`·다크 카드 위 대비를 계산해 적는다.

글자
- 크기는 px 로 적는다(`text-[13px]`). 단계: 11 배지 · 12 캡션 · 13 보조·칩 · 14 본문·표 · 15~16 강조 문장 · 17 카드 제목 · 18~24 숫자 타일 · 26~32 첫 화면 결론 한 줄.
- 굵기: 숫자·제목은 700(bold)·800(extrabold), 라벨은 600(semibold), 본문은 400~500.
- 숫자에는 `.num`(tabular-nums)을 붙여 자릿수를 맞춘다.
- 한국어 문장은 `word-break: keep-all` 로 단어 중간에서 줄을 바꾸지 않는다.

숫자 표기
- 천 단위 쉼표(`ko-KR`). 양수는 `+`, 음수는 `−`(U+2212), 0 은 부호 없음.
- 시각은 KST. `MM/DD HH:mm` 또는 `HH:mm`, 날짜만이면 `M/D`.
- 값이 없으면 `-` 나 '미확보'처럼 비었다는 것이 드러나게 쓴다. 0 으로 채우지 않는다.
- 등락률 소수 자릿수와 금액 단위는 저장소마다 다르다(3절).

배치
- 본문 최대 폭 1120px. 좌우 여백 16px, 640px 부터 24px. 1024px 부터 2단.
- 카드: 모서리 24px(`rounded-3xl`), 안쪽 여백 20px(640px 부터 24px). 카드 제목 17px bold, 오른쪽 보조 13px `--tx3`, 아래 캡션 12px `--tx3`.
- 그리드는 `grid-cols-1`(minmax(0,1fr))부터 쓴다. 열 너비가 없으면 넓은 표가 열을 밀어 모바일 폭이 깨진다.
- 390px 폭에서 가로 스크롤 0.

### 2-2-2. 옛 토큰 값 (`web/src/index.css`, 2026-10-31)

| 토큰 | 라이트 | 다크 | 쓰임 | 흰 카드 / 다크 카드 대비 |
| --- | --- | --- | --- | --- |
| `--bg` | #f2f4f6 | #101114 | 페이지 바탕 | |
| `--card` · `--card2` | #ffffff · #f9fafb | #1b1d22 · #23262c | 카드 · 칩·탭 바탕 | |
| `--tx` | #191f28 | #f2f4f6 | 본문·숫자 | 16.6 / 15.3 |
| `--tx2` | #4e5968 | #b0b8c1 | 보조 본문 | 7.1 / 8.4 |
| `--tx3` | #6b7684 | #7e8793 | 캡션·라벨 | 4.6 / 4.6 |
| `--line` | #e5e8eb | #2c3037 | 구분선 | |
| `--brand` · `--brand-soft` | #3182f6 · #e8f3ff | #4593fc · #1c2a3d | 강조·링크·차트 선 | 3.7 / 5.5 |
| `--up` | #e42939 | #f6616d | 상승 | 4.5 / 5.5 |
| `--dn` | #1b64da | #5b9dff | 하락(`--brand` 와 다른 값) | 5.4 / 6.2 |
| `--ok` | #15b573 | #2fd08c | 정상 | 2.7 / 8.5 |
| `--band` · `--band-line` | #ffe9a8 · #f5b800 | #4a3b10 · #d9a400 | 예상 구간 띠·선 | |

- 대비는 2026-10-28 계산값이다(WCAG 상대 휘도). `--tx3`·`--up`·`--dn` 은 2026-10-31 값(4절 후속 1·2 반영). `--bg` 위 라이트 대비는 `--tx3` 4.2 · `--up` 4.1 · `--dn` 4.9 로 카드보다 조금 낮다.
- 브리핑 전문 탭(`brief.css`)은 Shadow DOM 안에서 위 토큰을 물려받고, 본문 안 채점 차트용 토큰(`--line2`, `--warn-bg`·`--warn-tx`·`--warn-strong`)만 따로 둔다. 본문 기본 글자 15px, 줄 간격 1.6.
- 테마 키: `data-jj` 속성, localStorage `jj-theme`(v5 때부터 같은 키라 지인이 고른 테마가 이어진다). 코인 집사의 `cb-theme` 와 섞지 않는다.
- 글꼴: Pretendard Variable 웹폰트(jsDelivr `pretendard@v1.3.9` dynamic subset). 못 받으면 `-apple-system` → Apple SD Gothic Neo → Noto Sans KR.

### 2-2-3. 숫자 표기 (`web/src/lib/fmt.ts`, 메인과 실험실 공용)

| 함수 | 예 | 쓰임 |
| --- | --- | --- |
| `sg` | +0.85% · −1.20% | 등락·예상 갭(소수 2자리, 입력이 이미 % 값) |
| `money` | 61,200원 · ≈2,615 | 종목가·지수(호가 단위 `tick` 반올림, 추정치는 `≈`) |
| `nf` | 1,234 | 쉼표 숫자 |
| `dir` · `arrow` | `text-up` · ▲ | 등락 색·화살표 |
| `hm` · `kstDay` · `md` | 09:05 · 2026-10-28 · 10/28 | 장중 시각·날짜(KST) |

- 루틴이 쓰는 데이터 계약은 루트 `day.json` 이다. 화면에서 새 반올림 규칙을 만들면 `render.py`(v5 HTML)와 숫자가 갈린다. 같은 값은 같은 자릿수로 쓴다.

### 2-2-4. 코인 집사와 다른 점, 후속(옛 기록)

| 항목 | 지식인 조간 | 코인 집사 | 판단 |
| --- | --- | --- | --- |
| `--tx3`(캡션) | #6b7684, 4.6:1 (10/31 전 #8b95a1, 3.0) | #6b7684, 4.6:1 | 후속 1 반영(2026-10-31) |
| `--up` · `--dn` | #e42939 4.5 · #1b64da 5.4 (10/31 전 #f04452 · #3182f6, 3.7) | #e42939 4.5 · #1b64da 5.4 | 후속 2 반영(2026-10-31). 다크 `--dn` 도 코인 집사 #5b9dff |
| 하락 = 강조색 | 다른 파랑(10/31 전 같은 값) | 다른 파랑 | 후속 2 반영. 예측 구간 꼬리표 '안'(brand)과 '아래'(dn)가 갈린다 |
| `--ok` | #15b573, 2.7:1 | #0f8a54, 4.4:1 | 둘 다 4.5 미만 |
| 글꼴 | Pretendard 웹폰트 | 시스템 글꼴 | 의도된 차이 |
| 등락률 소수 | 2자리 | 1자리 | 유지 |
| 다크(스크립트 꺼짐) | `data-jj` 만 봄 | `prefers-color-scheme` 대비 있음 | 후속 3(작음) |
| `keep-all` | 브리핑 탭에만 | 앱 전체(`html`) | 후속 3 |

후속 후보(1·2 는 2026-10-31 주간 점검 승인으로 반영. 3 은 v6 가 스크립트 없이 그려지지 않아 올리지 않는다)
1. `--tx3` 라이트 값을 #6b7684 로 바꾼다. 흰 카드 3.0 → 4.6. 회색 캡션이 조금 진해진다.
2. `--up` #e42939, `--dn` #1b64da 로 바꾸고 `--dn` 을 `--brand` 와 떼어 낸다. 두 저장소 등락 색이 같아진다. `archive/` 는 `style.css` 를 쓰므로 영향 없음.
3. `index.css` 에 `prefers-color-scheme` 다크 대비와 `html { word-break: keep-all }` 을 넣는다.
- 셋 다 `web/` 만 바꾸고 `uicheck.py`·`uishots.py` 다크·라이트 사진으로 확인한다.
