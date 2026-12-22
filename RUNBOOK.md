# RUNBOOK — 지식인 조간 회차 절차 (v2 · 2026-09-15 부터, 화면 v5 · 2026-10-15 부터)

평일 07:45 KST, 개장 75분 전 반도체·메모리 브리핑. 결과물은 `render.py` 가 만드는 `out/index.html` · `out/calibration.json` · `out/state.json` 세 개.
화면은 v5 다. 첫 화면은 대시보드(전망·예측 → 실시간·코스피 20거래일·간밤 시장), 브리핑은 두 번째 탭이다. 대시보드는 전부 스크립트가 만든다. 회차가 쓰는 fill.json 항목은 v4 와 같다(종목 시가 두 개만 추가).
확인 질문을 받아줄 사람이 없다. 애매하면 가정을 명시하고 진행한다. 이 파일이 예약작업 프롬프트보다 우선한다.

발행을 중단하는 경우는 둘뿐이다. (1) 휴장일 (2) `template-v5.html` 이 없을 때. 그 밖에 어떤 데이터가 없어도 없다고 밝히고 발행한다.

## 토큰 규칙 (이 작업의 제약 조건)
1. `template-v5.html` · `calibration.json` · `archive/` · `perp.json` · `relay.json` · `datalog.json` 을 열지 않는다. 스크립트가 처리한다. 읽는 파일은 `CONTEXT.md` 와 `state.json` 둘뿐이다.
2. `index.html` 을 직접 쓰지 않는다. 값과 문장만 `fill.json` 에 쓴다. HTML 태그·화살표·색·등락률·시사 갭·채점 문구는 `render.py` 가 만든다.
3. 시세 WebFetch 는 **한 턴에 병렬로** 부른다. 같은 URL 을 두 번 부르지 않는다. 프롬프트는 값만 짧게.
4. 스크린샷을 찍지 않는다. 레이아웃 검증은 `page.evaluate` 숫자만.

## 0. 휴장일
`python3 render.py --today` 가 `HOLIDAY` 를 내면 "휴장일 — 발행 생략" 한 줄만 남기고 종료한다. `holidays.json` 에 없어도 토스 장 달력(중계기)이 오늘 휴장이라고 하면 `HOLIDAY 토스 장 달력 휴장…` 이 나온다(2026-11-10) — 그 줄을 그대로 옮기고 종료한다. 첫 줄 뒤에 `휴장일 …`, `장 시간 …` 줄(자동 기록, 불일치)이 나오면 `HOLIDAY` 일 때는 그 한 줄 뒤에 이어 붙여 남기고 종료하고, `OPEN` 이면 9단계 응답에 옮기고 계속한다(2026-11-19).

## 1. 준비
루틴에 저장소가 붙어 있으면 실행 시작 때 이미 체크아웃돼 있다(현재 디렉터리에 `RUNBOOK.md` 가 있으면 여기가 저장소다). 없으면 `git clone --depth 1 https://github.com/charismak89/jisikin-jogan.git repo && cd repo`. clone 이 안 되면 `https://raw.githubusercontent.com/charismak89/jisikin-jogan/main/<파일>` 로 `template-v5.html render.py score.py publish.py fetch_perp.py fetch_relay.py fetch_news.py datacheck.py sources.json holidays.json market_hours.json CONTEXT.md state.json calibration.json` 을 curl 로 받는다.
모든 작업은 저장소 루트에서 한다. `CONTEXT.md` 를 읽는다 — 종목 사실관계·표기명·소스 우선순위·이슈 수집 범위·금지 표현이 거기 있다. `state.json` 을 읽는다 — 직전 회차 전망(`forecast`)과 직전 영업일 종가(`closes`)가 있다. 둘 중 하나를 못 받아도 발행한다.

## 2. 시세 — 병렬 3턴
**턴 0: `python3 fetch_perp.py ; python3 fetch_relay.py ; python3 fetch_news.py`** — 모두 스크립트라 토큰을 쓰지 않고, 실패해도 종료 코드 0 이다.
- `fetch_perp.py` — 해외 24시간 추종가(Hyperliquid 코스피200·삼성전자·SK하이닉스) 15분봉을 `perp.json` 에 받는다. 실패하면 render.py 가 경고만 남기고 대시보드는 브라우저가 직접 받는다. 출력 세 줄을 9단계 응답에 옮긴다. 맨 앞에 `휴장일 …`, `장 시간 …` 줄(자동 기록, 불일치, 실패)이 나오면 그 줄도 옮긴다.
  - 마지막 줄은 `뉴스 단서 — …` 또는 `뉴스 단서 없음 — …` 이다(2026-11-09). 야간선물 마감 뒤 코스피200·엔비디아 추종가가 1시간에 1% 넘게 움직인 구간이다. 단서 줄이 나오면 3절 이슈 검색의 첫 1회를 그 시각 뉴스 찾기에 쓴다.
- `fetch_relay.py` (2026-10-21) — 토스 중계기(`/v1/daily`)에서 직전 영업일의 **국내 4종 종가·시가(KRX 1분봉), 코스피·코스닥 종가·시가, 코스피 투자자별 순매수(외국인·기관·개인·기타법인, 18시 뒤 확정치), 미국 4종 종가, 15:30 환율, 참고 시세 3종(TSMC, DRAM, 앤트로픽. 화면 전용, 회차가 웹에서 받지 않는다)**을 `relay.json` 에 받는다. 환경 변수 `JJ_RELAY_URL`·`JJ_RELAY_TOKEN` 을 쓴다.
  - 첫 줄이 `중계기 OK` 면 그 값들이 1순위다. fill.json 의 같은 칸에 그대로 적는다. 빈칸으로 둬도 score.py·render.py 가 relay.json 으로 채운다. 적은 값이 다르면 render.py 가 "회차 값과 중계기 값이 다름" 경고를 낸다 — 국내 종가·시가·지수·수급은 중계기 값이 화면에 나가니, 문장·`data_note` 의 숫자를 중계기 값으로 고친다.
  - `중계기 실패` 면 아래 턴 A(Google Finance)부터 예전 경로 그대로 받는다.
  - `연속 누락 n회 — <필드> → 이번 회차에 시도: [경로]` 줄이 나오면 그 경로를 턴 B 에 1회 더한다(필드당 1회). 결과를 9단계 "못 구한 데이터" 에 경로 id 와 같이 적는다. 경로 목록은 `sources.json`, 고치는 일은 토요일 주간 점검이 한다.
  - `달력` 줄(휴장일 불일치, 장 시간, 미국 휴장)이 나오면 9단계 응답에 옮긴다. holidays.json, market_hours.json 은 스크립트가 자동 기록하고 publish.py 가 커밋한다. 회차가 손으로 고치지 않는다.
  - `일부 실패 — 국내 종목 시가, 종가 뺌` 이 나오면 중계기가 직전 영업일 장 시간(수능일 등)을 못 따라간 것이다. 국내 종목 종가는 턴 A(Google Finance)부터 받는다. 지수와 수급은 중계기 값 그대로다(2026-11-19).

**턴 A · 중계기 OK 면 건너뛴다.** 중계기 실패일 때만 Google Finance 10개를 한 턴에 병렬로. 프롬프트: "현재가, Previous close, Open, Day range, 시점 표기(GMT+9)만 값으로. 설명 없이."
`KOSPI:KRX` `005930:KRX` `000660:KRX` `0167A0:KRX` `442580:KRX` `NVDA:NASDAQ` `MU:NASDAQ` `EWY:NYSEARCA` `SKHY:NASDAQ` `USD-KRW` (`https://www.google.com/finance/quote/…`)

**curl 폴백** — WebFetch 가 `Your device isn't supported` 만 돌려주면(2026-09-21 회차 실측) 같은 턴을 다시 부르지 말고 데스크톱 User-Agent 를 단 curl 로 10개를 한 번에 받는다.
```
UA='Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36'
for q in KOSPI:KRX 005930:KRX 000660:KRX 0167A0:KRX 442580:KRX NVDA:NASDAQ MU:NASDAQ EWY:NYSEARCA SKHY:NASDAQ USD-KRW; do
  curl -sSL -A "$UA" "https://www.google.com/finance/quote/$q" -o "gf_${q/:/_}.html" &
done; wait
```
curl 로 받은 HTML 은 숫자만 평문이고 `Previous close`·`Open` 같은 라벨과 시각 표기는 JS 렌더라 없다. 그래서 이 경우 Google Finance 는 **대조용**으로만 쓴다.
- 라벨이 붙은 값(종가·시가·고저·기준일)은 턴 B 의 한국경제·investing.com·stockanalysis.com 에서 받는다.
- 그 값이 HTML 안에 문자열로 있는지 `grep` 해서 두 소스 일치를 확인한다. 예: `grep -c '1,857,000' gf_000660_KRX.html`
- 예외로 KOSPI 페이지는 종가·시가·고가·저가 네 숫자가 평문으로 다 나온다. `grep -oE '[0-9],[0-9]{3}\.[0-9]{2}' gf_KOSPI_KRX.html` 로 뽑아 investing.com 값과 맞춘다.
- 이때는 아래 판정 규칙의 "Google Finance 시각 15:30 대" 대신 한국경제의 `장마감` 표기로 종가 여부를 판단한다.
- `gf_*.html` 은 `.gitignore` 에 있다. publish.py 가 `git add -A` 를 써도 커밋되지 않는다.
KOSPI 의 **Open** 은 직전 영업일 시초가다. 채점에 쓰므로 반드시 챙기고, 그 세션 날짜를 `open_date` 에 적는다. `state.forecast.date` 와 다르면(회차를 건너뛴 날) 그 날짜의 시가를 마감시황 기사에서 찾아 `score.actual_open`·`score.actual_open_date` 에 넣는다. 못 찾으면 채점 불가로 두고 억지로 채점하지 않는다.
**삼성전자·SK하이닉스의 Open** 도 같은 식으로 `prices.005930.open`·`prices.000660.open` 과 `open_date` 에 적는다. 직전 회차 종목 예측 구간을 score.py 가 이 값으로 채점한다(2026-10-15 추가). 날짜가 다르거나 못 구하면 비워 둔다. 중계기 OK 면 relay.json 이 채운다 — render.py 가 "시초가 미확보" 경고를 내면 값을 채우고 score.py 부터 다시 돌린다.

**턴 B · 대조와 보완, 한 턴에 병렬로.**
- 한국경제 `https://markets.hankyung.com/stock/<코드>` 국내 4종 + 코스피 — `2026.09.11 장마감` 처럼 상태와 기준일이 찍힌다. `장중` 이면 종가가 아니다. 중계기 OK 면 중계기 값과 대조하는 두 번째 소스다.
- **야간선물** — 1순위는 중계기(한국투자증권 `/v1/night`, 2026-11-27). `fetch_relay.py` 출력에 `야간선물(한국투자증권) …` 줄이 있으면 종가, 등락률, 기준 시각, 주간선물 종가가 relay.json 으로 fill.json 에 들어가니 **sonmul 을 열지 않는다**(해설 `cm` 만 쓴다). `야간선물 못 받음 — …` 줄이면 아래 sonmul 로 받는다.
  - `https://sonmul.co.kr/` — 야간 종가·등락률·기준시각·주간선물 종가. 월요일 값은 금요일 밤 세션이다(일요일 밤 세션은 없다).
  - 휴장일 전날 밤에는 세션이 없다. 직전 영업일과 발행일 사이에 `holidays.json` 휴장일이 끼면(예: 10/6·10/12·12/28·2027-01-04) 페이지에 연휴 전 세션 값이 남아 있을 수 있다. `asof` 가 직전 영업일 밤 세션이 아니면 `K200N.close: null` 로 두고 `asof` 에 `연휴 휴장` 이라고 적는다. render.py 가 이 회차는 야간선물 누락을 경고로만 남기고 게이트에서 뺀다.
  - **sonmul 이 막히면(403, 값 없음) 예비 경로** `https://www.prekospi.com/` 의 '지난 밤 기록' 종가를 쓴다(2026-11-14 등록, `sources.json` k200n). 날짜는 세션 시작일로 찍힌다: 발행일 직전 영업일 표기 줄이 맞는 세션이다(금요일 표기 = 월요일 회차 값). 페이지 등락률은 **야간 시가 대비**라 옮기지 않는다. `pct_screen` 은 주간선물 종가 대비로 계산해 적고(종가 ÷ K200F 종가 − 1), `cm` 에 'prekospi 예비 경로'라고 남긴다. sonmul 이 WebFetch 에 403 이면 curl 로 한 번 더 열어 본다(2026-11-14 curl 200 확인).
- `fetch_news.py` (2026-11-27) — 직전 영업일 장 마감부터 07:45 까지 나온 기사 제목 10건을 시각, 매체와 함께 `news.json` 에 받는다(Google 뉴스 검색, 키 없음). 브리핑 이슈 카드의 '밤사이 뉴스' 시각표에 render.py 가 그대로 넣는다. 회차가 고르거나 고쳐 쓰지 않는다. 출력 목록은 3절 이슈 검색의 제목 목록으로 같이 읽는다(검색 횟수는 그대로, 링크는 Google 뉴스 주소라 열어도 본문이 없다). 월요일과 연휴 뒤에는 날짜를 나눠 받아 1분쯤 걸린다. `밤사이 뉴스 못 받음` 이면 시각표만 빠진다(게이트 무관).
- **미국 지수선물** `https://kr.investing.com/indices/us-spx-500-futures` (ES) · `https://kr.investing.com/indices/nq-100-futures` (NQ) — 현재가·등락률·전일 종가·표시 시각. 이 등락률의 뜻은 철마다 다르다(2026-11-10 확인). 미국 서머타임 기간(3월 둘째 일요일 ~ 11월 첫 일요일)에는 새 세션이 열린 뒤라 **야간선물 마감 뒤 ~ 회차 시점의 움직임**이다. 미국 표준시 기간에는 07:45 KST 가 CME 일일 휴장(07:00~08:00 KST) 중이라 **방금 끝난 미국장 전체의 등락**이 찍힌다(시각 표기 06:59, 월요일은 금요일 값) — 이때는 본문에서 '야간선물 마감 뒤 움직임'이라고 쓰지 않는다. 어느 쪽인지는 render.py 가 `signals.us_fut_basis` 에 남기니 값은 철과 상관없이 페이지 그대로 적는다. `signals.us_fut` 에 `es_pct`·`nq_pct`(%, 페이지 등락률)·`asof`(KST 표시 시각)를 적는다. 못 받으면 null. curl 은 403 이라 WebFetch 로만 받는다(2026-10-01 확인). 2026-10-01 도입, **기록 전용** — 전망 구간을 이 값으로 옮기지 않는다(CALIBRATION.md 후보 3)
- 주간 선물: 중계기 야간선물 줄이 있으면 주간선물 종가도 relay.json 으로 들어간다. 없으면 `https://markets.hankyung.com/indices/kospi-future` (기준일 확인) · SOX `https://kr.investing.com/indices/phlx-semiconductor`
- 미국 4종 `https://stockanalysis.com/` — 1순위. 중계기 미국 종가는 대조용이다. 참고 시세 3종(TSM, DRAM, ANT)은 여기서 받지 않는다(중계기 값만 화면에 나간다).
- WebSearch 1회: 직전 영업일 마감시황 기사 → 원달러 서울 종가(+ 중계기 실패 때는 외국인·기관·개인 순매수, 코스닥 종가). 기사 수급은 장 마감 직후 잠정치라 중계기 확정치와 다를 수 있다 — 중계기 값을 쓴다.

**턴 C · 빠진 것만 보충.** 없으면 생략한다.

판정 규칙
- 국내 종목·ETF·지수는 Google Finance 시각이 **15:30 대**여야 종가다. 09:00~15:20 이면 장중값이라 쓰지 않는다. render.py 가 `장 시간 — 직전 영업일 … 정규장 10:00~16:30` 처럼 내면 그 종료 시각대(예: 16:30 대)가 종가다.
- 두 소스가 일치하면 확정. 어긋나면 기준일이 명시된 쪽을 채택하고 `data_note.more` 에 두 값과 채택 근거를 쓴다. 한 소스뿐이면 그렇게 밝힌다.
- 중계기(KRX 1분봉·지수·확정 수급)는 기준일이 명시된 소스다. 국내 종가·시가·지수·수급이 웹과 갈리면 중계기 값을 채택한다. 기사 잠정치와 확정치의 수급 차이는 `diverged` 에 세지 않는다. 미국 종가·환율은 웹(stockanalysis·investing·기사) 값을 채택한다.
- 끝내 못 찾으면 `close: null`. **추정값 금지.** 몇 종목이 비어도 발행한다.
- 등락률은 `render.py` 가 `state.closes` 로 계산한다. 회차는 화면 등락률을 `pct_screen` 에 적기만 한다. 둘이 0.05%p 이상 다르면 render.py 가 경고하니 다시 확인하고 `data_note` 에 남긴다. −50% 같은 값이 나오면 액면분할을 의심하고 검색한다.
- EWY·ADR 시사 갭은 render.py 가 환율까지 넣어 계산한다. 회차가 계산하지 않는다.
- ADR(SKHY)은 나스닥 정규 상장이다. 유동성을 이유로 신호를 깎지 않는다. ADR 과 EWY 가 반대면 거래대금이 큰 EWY 를 우선한다.

## 3. 이슈
`CONTEXT.md` 의 "이슈 수집 범위" 를 그대로 따른다 — A 메모리 직접 재료 · B AI 내러티브(캐펙스·규제·CEO 발언과 **누가 동조했는가**, 핵심 고객사 경영진·지배구조 이슈) · C 매크로. 조회 창과 검색 상한도 거기 있다. 화~금은 검색 4회·본문 4건, 월요일과 연휴 뒤는 검색 6회·본문 5건. 가장 최근 재료가 몇 시 것인지 `sums.issue` 에 밝힌다.
- 검색 순서(2026-11-09, `CONTEXT.md` "검색 배분과 읽는 법"): ① `뉴스 단서` 줄이 있으면 그 시각·대상으로 1회 ② 월요일·연휴 뒤는 기업 이름과 날짜만 넣은 열린 검색 1회 ③ 남은 횟수로 A·B·C. 시세·종가는 검색하지 않는다. 휴장일 시세도 찾지 않는다.
- 검색 결과는 요약문이 아니라 **제목 목록**을 읽는다. 턴 0 `fetch_news.py` 출력(시각, 매체, 제목)도 같은 제목 목록이다. 검색 횟수는 그대로이고, 거기서 쓸 재료는 검색 상한 안에서 본문을 열어 확인한다(제목만 보고 원인으로 쓰지 않는다). 조회 창 안 기사 중 핵심 기업 이름이 제목에 있으면 그중 1건은 본문을 연다.
- 추종가가 크게 움직였는데 그 시각 뉴스를 못 찾았으면 `checks.scenario` 에 "원인 미확인" 이라고 그대로 쓴다. 이미 아는 다른 뉴스를 원인으로 끌어다 쓰지 않는다.

이슈마다 `checks.issue.src` 에 출처를 적는다(2026-10-31). `t` 이슈 이름 · `origin` 회차가 실제로 읽은 기사의 매체 · `at` 그 기사 시각(KST `M/D HH:mm`) · `momentum` 확산(다른 매체·SNS, 없으면 null) · `verify` 확인 출처(공시·회사 발표·공식 통계, 없으면 null) · `first` 그 재료의 첫 보도가 더 이르다는 걸 알 때만(예: `"11/9 05:12 CNBC"`, 모르면 뺀다).
- `origin`·`at` 은 '최초 보도'가 아니다(2026-11-10). 읽은 기사를 적는다. 본문(`sums.issue` 등)에도 확인하지 않은 '첫 보도'·'최초 보도'라는 말을 쓰지 않는다 — 11/10 회차가 01:03 재보도를 첫 보도로 적었고 실제 첫 보도는 전날 05:12 였다.
- 시세 자체가 재료면(예: '뉴욕 반등·유가 하락') `verify` 에 그 시세 출처를 적는다(stockanalysis·investing 등). 비워 두면 확인된 시세에 '미확인' 꼬리표가 붙는다.
- `verify` 는 이미 본 것만 적는다. 찾으려고 검색을 늘리지 않는다. 비어 있으면 대시보드에 '미확인' 꼬리표가 붙는다.
- `at` 이 조회 창 밖이면 render.py 가 경고한다(게이트 무관). 묵은 기사를 오늘 재료로 옮기지 않았는지 보고, 맞으면 그대로 두고 9단계 응답에 적는다.

## 4. 전망
- **종목 예측 구간(삼전·하닉)은 render.py 가 계산한다.** `calibration.json` 의 `stock_rule`(야간선물과 추종가의 평균 ± 반폭, 월요일은 주말 추종가 변화만큼 더 넓힘 — 2026-11-16 회차부터). 회차는 fill.json 에 쓰지 않고 손대지 않는다.
- **2026-10-02 부터 규칙 적용 중** (`rule.center_signal="k200n"`). 반폭은 **2026-10-19 회차부터 야간선물 크기에 비례**한다(`half_width_mode="scaled"`, 반폭 = 0.44 × (1 + |야간선물 등락률|)). **월요일은 2026-11-16 회차부터 `score.py` 가 여기에 주말 추종가 변화의 크기를 더한다**(`rule.monday_widen`). **구간 중심은 2026-11-23 회차부터 야간선물 + 0.5 × (야간선물 마감 뒤 코스피200 추종가 변화)다**(`rule.center_post_k`). `why` 의 중심 근거에는 `score.py` 가 낸 중심 숫자와 괄호 안 계산(야간선물, 추종가 변화)을 그대로 옮긴다. 고정 0.8% 가 아니니 `why` 의 구간 폭 근거에는 `score.py` 가 낸 반폭 숫자와 괄호 안 계산을 그대로 옮긴다. `score.py` 가 "규칙 적용 — …" 줄을 내면 그 구간을 **그대로** `forecast` 에 쓴다. EWY 시사·ADR 시사·미국 지수선물·뉴스로 중심이나 폭을 옮기지 않는다. 그 신호들은 `why`·`checks.scenario` 에 "구간을 벗어날 위험" 으로만 쓴다.
- `score.py` 가 "규칙 적용 실패" 를 내면(야간선물 없음, 또는 휴장 뒤 회차 — 연휴 전 밤 세션 값이 있어도 휴장 중 미국장이 빠져 있어 폴백한다) 사람 판단으로 정하되 두 가지를 지킨다. ① 반폭 1.5% 이상(폭 3%p 이상) ② EWY·ADR 시사 갭만 보고 갭 방향을 정하지 않는다. 두 신호가 같은 방향이고 미국 지수선물도 같은 방향일 때만 그쪽으로 중심을 옮기고, 아니면 전일 종가(0%) 중심. 세션 응답에 "규칙 폴백" 이라고 밝힌다.
- 규칙을 끄거나 바꾸는 일은 회차가 하지 않는다(금요일, 사람, `CALIBRATION.md`).
- **전망은 구간(`low`·`high`)만 쓴다. 방향 단어(갭상승·보합·갭하락)는 2026-10-21 폐지했다.** `forecast` 에 `dir` 를 넣지 않는다(넣어도 render.py 가 읽지 않는다). 채점은 실제 시초가가 구간 안인지 밖인지다. 본문에는 '적중', '빗나감' 대신 '구간 안', '구간 밖'으로 쓴다(2026-12-22, `CONTEXT.md` '심사 표현'). 대시보드 첫 줄은 render.py 가 구간 중심으로 "−0.14% 안팎 출발" 처럼 만든다. `tldr`·`why`·`score` 에서 오늘 전망을 말할 때도 "보합 출발" 대신 "−0.1% 안팎, 5,730~5,790" 처럼 숫자로 쓴다. 지난 사실("어제 코스피는 갭하락 출발했다")을 설명할 때는 써도 된다.
- `score.py` 의 `야간선물 마감(…) 뒤 코스피200 추종가 …` 줄이 ±0.3% 를 넘으면 그 숫자와 마감 시각을 `why`·`checks.scenario` 에 그대로 쓴다. 야간선물과 추종가의 수준(예: +1.60% vs +1.13%)을 나란히 놓고 차이를 말하지 않는다 — 두 상품은 기준이 달라 11/9 처럼 주말 하락(−1.07%)이 절반 이하(0.47%p)로 보인다.
- 월요일·연휴 뒤 첫 회차: 주말 뉴스는 야간선물에는 없고 추종가에만 있다. 월요일 구간 확장은 `score.py` 가 계산한다 — 회차가 따로 넓히지 않는다. 주말 재료는 `checks.scenario`(가장 약한 고리)와 `bear`/`bull` 에 반드시 넣는다.
- 가격 줄(`ladder`)의 `res`, `sup`, `sup2` 는 최근 며칠 **실제 거래값**(시가, 장중 고가, 장중 저가, 종가)에서만 뽑는다. 라운드 넘버와 오늘 범위 상단, 하단 같은 계산값은 쓰지 않는다. 후보는 `fetch_relay.py` 의 `지수` 줄(직전 영업일 코스피 시가, 고가, 저가, 종가)과 `score.py` 의 `가격 줄 후보` 줄(최근 5영업일 종가, 시가)에 나온다. 그 두 줄에서만 고른다. `d` 는 "12/21 장중 고가"처럼 날짜와 가격 종류로 시작하고, '반등의 출발점', '막혔다' 같은 해석은 붙이지 않는다. 화면에 '1차 저항, 1차 지지' 라벨은 없다(2026-12-22 KK 결정). 형식이 어긋나면 render.py 가 경고한다.
- 장중 시나리오(`scenarios`)는 계산 근거를 밝힌 문장으로 쓴다. "5,200~5,280 안에서 열립니다" 대신 "야간선물 기준 계산 범위는 5,200~5,280입니다", 다른 흐름은 "~이면 계산 범위 아래입니다". '~에서 열립니다', '~로 열립니다', '출발합니다'는 조건이 붙어도 render.py 가 센다(2026-12-23 회차부터 게이트). 제목(`h`)도 "계산 범위 5,200~5,280", "5,200 아래 조건"처럼 쓴다. 종목 채점 문장에도 '예측 175,400~182,700' 대신 '아침 범위 175,400~182,700'으로 쓴다.

## 5. 문체
- 평서형 존댓말("~습니다"). 개조식·명사형 종결 금지. 태그([사실] 등) 금지.
- 한 문장에 절 두 개까지. 영어를 옮긴 듯한 문장, 국가·시장을 사람처럼 부리는 주어 금지.
- 숫자에는 뜻을 붙인다. 예: "환율이 내렸다는 건 원화가 강해졌다는 뜻입니다."
- 낙관·비관 어느 쪽으로도 기울지 않는다. 자본정책 재료와 실적 재료를 구분한다. 매수·매도·비중 같은 실행 지시는 쓰지 않는다.
- 시점어: 기사·리포트의 '금일·당일·오늘·어제'는 원문 발행일 기준이다. 옮길 때 날짜로 바꿔 쓴다(예: '금일 종가' → '10/27(월) 종가'). 우리 문장으로 지난 사실을 설명하는 "어제 코스피는…"은 그대로 둔다. '금일'은 금지 표현이고, '당일'은 render.py 가 경고로 센다(게이트 무관).
- ADR / SOX / HBM / DRAM / ETF / WTI 는 약어 그대로. 금지 표현과 쓸 어휘는 `CONTEXT.md` 표를 따른다(render.py 가 grep 한다).
- 독자는 출근길 스마트폰으로 5분 안에 읽는다. **접힘 상태 4,000자 초과는 실패한 회차다.** 길게 쓸 내용은 `more` 배열(접기)로 보낸다.

## 6. fill.json — 값과 문장만. HTML 금지. 리스트는 스키마가 배열인 곳에만
글자 상한은 접힘 상태에서 보이는 부분 기준(공백 포함). `more` 는 `<p>` 하나가 배열 원소 하나.
```
{"issue_date":"2026-09-15", "closes_as_of":"2026-09-14",
 "tags":{"global":"9/14(월) 미국장 마감","domestic":"9/14 종가"},
 "prices":{
   "KOSPI":{"close":6692.61,"open":6692.61,"open_date":"2026-09-14","pct_screen":-3.14,"cm":""},   ← open = 직전 영업일 시초가(채점용)
   "KOSDAQ":{"close":815.2,"pct_screen":-0.66},                                   ← 표엔 안 나오고 state 에만
   "K200N":{"close":1085.5,"pct_screen":-0.26,"asof":"11/10 06:00","cm":"45자","more":[]},   ← 야간선물. pct 는 페이지의 주간 종가 대비 값
   "SOX":{"close":..,"pct_screen":..,"cm":"45자","more":["..",".."]},  "NVDA":{..}, "MU":{..}, "SKHY":{..},
   "EWY":{"close":..,"pct_screen":..}, "K200F":{"close":..,"pct_screen":..}, "USDKRW":{..},   ← EWY, K200F 는 cm 없음 "005930":{"close":..,"open":<직전 영업일 시초가>,"open_date":"YYYY-MM-DD","pct_screen":..,"cm":".."}, "000660":{..같은 형식}, "0167A0":{..}, "442580":{..}},
 "signals":{"news_flag":"주말 큰 뉴스 한 줄 또는 null",
            "us_fut":{"es_pct":0.12,"nq_pct":0.25,"asof":"10/2 07:38"}},     ← 미국 지수선물. 못 받으면 값 null
 "forecast":{"low":6600,"high":6790},                  ← 구간만. dir(방향 단어) 없음
 "tldr":[{"h":"결론 35자","b":"근거 45자","more":["..",".."]}, ×3 정확히],   ← h 세 개가 대시보드 첫 화면 '결론'에 그대로 뜬다. 바로 위에 전망 구간이 있으니 1번 h 에 구간 숫자를 되풀이하지 말고 오늘의 핵심 판단을 쓴다
 "sums":{"global":"50자","domestic":"50자","issue":"50자 (최근 재료 시각 포함)","scen":"50자"},
 "flow":{"foreign":-24587,"inst":-16443,"retail":24259,"other":null,"note":"60자","more":[".."]},   ← 단위 억원, 순매도는 음수
 "bull":[{"t":"제목 25자","d":"설명 45자"},..], "bear":[..],       ← 개수 동일. 상승장이어도 bear 를 채운다
 "ladder":[{"kind":"res","level":7033.92,"d":"근거 40자"},{"kind":"now","level":<코스피 종가>,"d":"9/14 종가 — 장중 고가 6,948.83"},
           {"kind":"sup","level":..,"d":"12/18 장중 고가"},{"kind":"sup2","level":..,"d":"12/21 장중 저가"}],   ← 순서·kind 고정, 4개. d 는 날짜와 가격 종류로 시작, 실제 거래값만(4절)
 "scenarios":{"base":{"h":"35자","b":"90자","cond":"유지 조건 — 숫자로 검증 가능, 90자"},
              "alt":{"h":"35자","b":"90자","cond":"전환 신호 — 숫자로 검증 가능, 90자"}},   ← 화면 제목 '기본 흐름', '다른 흐름(조건이 깨질 때)'. 계산 범위와 그 조건만 쓴다(4절, "야간선물 기준 계산 범위는 ~입니다", "~이면 계산 범위 아래입니다"). '확률', '유리' 같은 판단 말과 매매 행동은 쓰지 않는다(2026-12-08)
 "why":["아래로 미는 힘 150자","위로 받치는 힘 150자","왜 이 중심인가 150자","구간 폭 근거 150자"],
 "points":[{"t":"볼 숫자나 일정 25자","d":"기준 숫자와 그 뜻 60자"}, ×3],   ← 화면 제목 '오늘 볼 숫자 3'. 무엇이 관찰되면 어떤 뜻인지만 쓴다. 사라, 팔라, 비중, 손절 같은 매매 행동은 쓰지 않는다(2026-12-08, 앱인토스 정책 3-6)
 "checks":{"global":{"lead":"90자 — 이 영역에서 오늘 전망을 아래로 깰 수 있는 것 한 가지(화면 제목이 '하방 체크'다. 요약을 되풀이하지 않는다. 없으면 없다고 쓰고 근거를 댄다)","more":[".."]},"domestic":{..같은 뜻},"scenario":{"lead":"오늘 전망의 가장 약한 고리","more":[".."]},
           "issue":{"lead":"..","more":[".."],"src":[{"t":"이슈 20자","origin":"읽은 기사의 매체","at":"10/29 21:10","momentum":"로이터·블룸버그 또는 null","verify":"알파벳 실적 발표문 또는 null","first":"더 이른 첫 보도를 알 때만"}]}},   ← 3절. 접힘 글자수에 들지 않는다
 "agenda":[{"when":"11/27 16:00","t":"일정 40자"}],   ← 선택. 이번 회차가 읽은 기사, 페이지에서 본 오늘~5영업일 일정(실적 발표, 지표, 회의)만, 3건까지. 일정을 찾으려고 검색하지 않는다. 만기일, 장 시간 변경, 미국 휴장은 render.py 가 넣으니 적지 않는다. 없으면 빈 배열
 "score":{"open_source":"Google Finance","actual_open":null,"actual_open_date":null,     ← KOSPI.open 의 날짜가 전망 날짜와 다를 때만 채움
          "lead":"구간 안인지 밖인지 + 실제 시가 숫자, 110자","more":["구간 안에 든 것 150자","구간 밖으로 나간 것 150자","반복 패턴 150자"]},   ← '적중', '빗나감' 대신 '구간 안', '구간 밖'(CONTEXT.md 심사 표현). 숫자로 확인되는 것만(구간 안·밖, 시초가, 종목 구간, 누적 횟수). 왜 그렇게 열렸는지는 쓰지 않는다 — 아래 설명
 "sources":"출처 — 매체·대상·기준일. 종목별로 어느 두 소스를 대조했는지",
 "data_note":{"lead":"대조 결과 한 줄 (전부 일치면 '종가는 중계기(KRX)와 한국경제에서 일치했습니다.')","more":["갈린 항목의 두 값과 채택 근거"],"diverged":<갈린 항목 수, 정수>}}
```
`score.more` 는 채점 숫자만 쓴다(2026-11-10). "○○ 뉴스를 짚었고 실제로 그쪽으로 열렸습니다" 같은 원인 서술은 쓰지 않는다 — 회차는 시초가가 왜 그랬는지 확인할 수 없고, 11/10 회차의 그 문장은 관리 세션 회고(젠슨 황 보도)와 반대였다. 스크립트 이름(score.py 등)과 절차 용어도 본문에 쓰지 않는다(`CONTEXT.md` "내부 용어").
`cm` 은 모든 종목 필수, "상승 마감" 같은 빈 문장 금지. 다만 **EWY 와 K200F 는 종가(`close`, `pct_screen`)만 적고 `cm`, `more` 를 쓰지 않는다**(2026-11-27). 화면 간밤 표에서 빠졌다: K200F 는 야간선물 줄 아래 '주간 ○○ 대비'로, EWY 는 해설 없는 참고 시세 칸으로 나온다. 두 종가는 시사 갭과 야간선물 대조에 그대로 쓰인다. K200N `cm` 에는 주간 종가를 되풀이하지 않는다(줄 아래에 이미 나온다). 참고 시세 TSMC, DRAM(Roundhill 메모리 ETF), 앤트로픽은 `fetch_relay.py` 가 중계기에서 받아 화면에 바로 넣는다. 회차는 받지도 적지도 않고, 본문에서 인용할 때만 `fetch_relay.py` 출력의 `참고 시세` 줄 숫자를 쓴다. 회차 번호, 날짜 라벨, 지난 회차 링크, COVERAGE, 채점 띠는 스크립트가 만든다.

## 7. 실행과 검증
```
python3 fetch_perp.py # 해외 24시간 추종가 → perp.json (턴 0 에서 이미 돌렸으면 생략)
python3 fetch_relay.py # 토스 중계기 → relay.json (턴 0 에서 이미 돌렸으면 생략)
python3 fetch_news.py  # 밤사이 뉴스 제목 → news.json (턴 0 에서 이미 돌렸으면 생략)
python3 score.py      # 직전 전망 채점 → calibration.json append (같은 날짜는 두 번 기록하지 않는다). 종목 채점은 stock_records 에
python3 render.py     # fill.json → out/index.html · out/state.json · out/calibration.json
```
- `FAIL` 이 뜨면 fill.json 을 고쳐 `render.py` 만 다시 돌린다(입력을 안 고치므로 몇 번이든 안전).
- `시초가 미확보` 경고는 채점이 빠진다는 뜻이다. 시가를 채운 뒤 `score.py` 부터 다시 돌린다(같은 날짜는 두 번 기록하지 않는다).
- `개장 왜곡 의심` 경고(코스피 시가 갭이 삼전·하닉 시가 갭 평균과 5%p 넘게 다름 — VI·서킷브레이커 날)는 시가를 다른 값으로 고치지 않는다. 기록은 공식 시가 그대로이고 롤백 통계에서만 빠진다. 그 경고 줄을 세션 응답에 그대로 옮긴다(2026-11-07).
- `직전 회차 기록이 … 것` 경고(직전 영업일 회차가 없던 날)는 등락률 기준 종가가 없다는 뜻이다. render.py 가 화면 등락률(`pct_screen`)을 그대로 쓰고 EWY·ADR 시사 갭을 비운다(2026-11-10). 모든 종목의 `pct_screen` 을 채우고, 본문에서 시사 갭을 말하지 않는다. `같은 날 다시 돌림` 경고는 조치할 것이 없다(발행 커밋 직전 기록을 자동으로 읽는다).
- `야간선물 기준 시각 … 날짜가 다름`·`야간선물 … 추종가 … 다름` 경고는 게이트에 걸린다(2026-11-10). 야간선물이 중계기 값이면 sonmul 을 열어 값과 시각을 대조한다. 중계기 값이 fill.json 을 덮으므로 회차는 고칠 수 없다 — 다르면 고치지 말고 HOLD 로 올리고 두 값을 보고에 적는다(같으면 경고는 추종가 쪽 문제다, 그대로 HOLD). sonmul 값이면 다시 열어 확인해 fill.json 을 고친다. 다시 봐도 같으면 고치지 말고 HOLD 로 올린다.
- `내부 용어 "…"` 경고는 그 말을 독자용 말로 바꾼다(`CONTEXT.md` "내부 용어" 표, 게이트 무관).
- `심사 표현 "…"` 경고는 게이트에 걸린다(2026-12-23 회차부터). 경고 끝에 나온 fill.json 필드에서 그 말을 찾아 `CONTEXT.md` "심사 표현" 표대로 바꾸고 `render.py` 만 다시 돌린다. `ladder.… d` 경고는 4절대로 후보 줄의 실제 거래값으로 바꾼다(게이트 무관).
- render.py 가 `데이터 누락 n건 — …` 줄을 낸다. 그대로 9단계 "못 구한 데이터" 에 옮긴다. 이 기록은 `out/datalog.json` 에 남고 주간 점검이 센다.
- 경고를 읽고 고칠 수 있는 것은 고친다. 특히 **금지 표현·심사 표현·글자 초과·등락률 불일치**. 못 고치는 경고(미확보 등)는 8단계 응답에 적는다.
- 레이아웃: 먼저 `python3 -m pip install -q playwright` 를 한 번 돌린다(루틴 컨테이너에 파이썬 패키지가 없다 — 10/23 회차가 설치 없이 두 번 실패). 브라우저는 `/opt/pw-browsers/chromium` 에 깔려 있으니 `playwright install` 은 하지 않고, 띄울 때 `pw.chromium.launch(executable_path='/opt/pw-browsers/chromium')` 로 경로를 준다. pip 최신판은 깔린 브라우저와 버전이 달라 경로 없이 띄우면 `Executable doesn't exist` 로 실패한다(10/26). Playwright(chromium) 360·390px 두 폭에서 `out/index.html` 을 열고 `page.evaluate` 로 아래만 받는다. `doc`·`tables` 가 0 이 아니면 종목명(`CONTEXT.md` 표기명)을 줄인다. `height` 는 브리핑 탭 기준이다 — `out/index.html#brief` 로 열어 잰다. 8,500 을 넘으면 `more` 로 더 옮긴다(2026-10-15 회차 기준 390px 에서 6,550 안팎). 대시보드(주소 그대로)는 `doc` 만 0 인지 본다. Playwright 가 없거나 실패해도 발행한다.
```
({doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  tables: [...document.querySelectorAll('.tblwrap')].map(w => w.querySelector('table').scrollWidth - w.clientWidth),
  height: document.documentElement.scrollHeight})
```

## 8. 발행
게이트 — `render.py` 마지막 줄이 `GATE PASS` 일 때만 자동 발행한다. (조건: FAIL 없음 · 금지 표현·심사 표현·글자 초과 경고 0 · 야간선물 확보(휴장 다음 회차는 면제, `signals.night_skipped`) · 야간선물 대조 통과(기준 시각이 직전 야간 세션 마감일, 같은 시각 추종가와 차이 1.5%p 또는 야간선물 크기의 20% 안 — 2026-11-10) · `data_note.diverged` ≤ 2). `GATE HOLD` 면 수동 경로다.
커밋·push 는 `publish.py` 로만 한다. `git add`·`git commit`·`git push` 를 직접 치지 않는다. `publish.py` 는 회차 산출물만 커밋하고, 그 밖에 바뀐 파일이 있으면 `[주의] 발행 대상이 아닌 변경` 줄을 낸다(2026-11-10) — 그 줄을 응답에 그대로 옮긴다.
자격증명 — 토큰을 찾거나 넣지 않는다. 루틴에 저장소 `charismak89/jisikin-jogan` 이 붙어 있으면 git 프록시가 push 에 자격증명을 넣어 준다(클라우드 세션은 PAT 를 통과시키지 않는다).
- 게이트 통과: `python3 publish.py --push`. `main` 에 올라가면 커밋 SHA 를 응답에 적는다. main 이 거부돼 `claude/publish-<날짜>` 브랜치로 올라갔으면 응답 첫 줄에 **"브랜치 claude/publish-<날짜> — GitHub 에서 main 으로 merge 필요"** 라고 적는다.
- GATE HOLD: `python3 publish.py --push --branch claude/hold-<날짜>` 로 브랜치에만 올린다(사이트에는 반영되지 않는다). 응답 첫 줄에 HOLD 사유와 브랜치 이름을 적는다. 사람이 세션 diff 를 보고 merge 여부를 정한다.
- push 가 전부 실패하면: 실패 메시지 첫 줄을 응답에 그대로 옮긴다(저장소 미부착·권한 문제를 사람이 알아볼 수 있게). SendUserFile 도구가 있으면 `out/` 의 파일(index.html·calibration.json·state.json·day.json)을 보낸다. 없으면 `out/` 이 세션 diff 에 보이도록 그대로 둔다. publish.bat 은 안내하지 않는다(2026-10-19 메인 전환 뒤 멈춤) — 사람이 루틴 저장소 부착을 고친 뒤 다시 돌린다.
- SendUserFile 도구가 있는 환경(코워크)에서는 자동 발행에 성공해도 세 파일을 함께 보낸다(백업). 루틴 환경에는 이 도구가 없을 수 있다 — 그때는 생략한다.
- `<routine-fire-payload>` 또는 추가 메시지에 "테스트" 가 있으면 push 하지 않고 `python3 publish.py --dry-run` 결과만 보고한다.
- 발행 대상: `calibration.json` `state.json` `day.json` `datalog.json` `archive/index.html` `archive/<발행일>.html` `fixtures/last-fill.json` `fixtures/last-perp.json` `fixtures/last-relay.json` `fixtures/last-news.json` `market_hours.json` `holidays.json` (publish.py 의 `PUBLISH_PATHS` 와 같아야 한다. 한쪽만 고치면 `python3 pathcheck.py` 와 CI 가 실패한다)

## 9. 세션 응답 — 아래만. 인사말·서론·총평 금지
- 시초가 전망 + 예상 구간 한 줄 · 야간선물 값과 시각 · EWY/ADR 시사 갭 · `score.py` 의 야간선물 마감 뒤 추종가 줄
- `fetch_perp.py` 의 `뉴스 단서` 줄과, 그 시각 검색으로 찾은 뉴스(못 찾았으면 "원인 미확인")
- 종목 예측 한 줄(render.py 의 `종목 예측 —` 줄) · 추종가 확보 여부(fetch_perp.py 출력)
- 직전 회차 채점 한 줄 (실제 시가 숫자, hit/miss 근거) · 누적 커버리지 한 줄
- 오늘 가장 중요한 리스크 1건
- 중계기 — fetch_relay.py 첫 줄(OK 또는 실패 사유)과 render.py 의 `중계기 보완 n건` 줄, fetch_news.py 첫 줄(`밤사이 뉴스 n건` 또는 못 받음)
- 종가 대조 결과 — 일치했는지, 갈린 종목
- render.py 출력 요약(접힘 글자수·경고 건수·경고 제목) / 두 폭 가로 스크롤·높이
- 못 구한 데이터·못 받은 파일 — render.py `데이터 누락` 줄, 연속 누락으로 더 시도한 경로와 결과
- 발행 결과 — 자동 발행(커밋 SHA) 또는 "push 실패 — 루틴 저장소 부착을 확인한 뒤 Run now" (publish.py 가 HTML 화면은 `archive/<발행일>.html`, 데이터는 루트 `day.json` 에 쓴다. 메인 `index.html` 은 v6 앱이라 건드리지 않는다. `/v5/` 는 2026-10-22 삭제)

## 부록. 관리 세션 시험 — 회차는 이 절을 건너뛴다(돌리지 않는다)
`publish.py`, `render.py`, `score.py` 를 바꿨거나 커밋되는 새 데이터 파일을 쓰는 변경은, 커밋한 뒤 PR 전에 아래를 저장소 루트에서 한 번 돌린다. mktemp 복제본에서 마지막 회차 입력과 실제 환경변수(`JJ_RELAY_URL`, `JJ_RELAY_TOKEN`)로 `publish.py --dry-run` 까지 가고, 바뀐 파일에 토큰 값이 없는지 본다. 작업 폴더는 건드리지 않는다(커밋한 상태만 복제된다).
```bash
( set -o pipefail; T=$(mktemp -d) && git clone -q . "$T/r" && cd "$T/r" && B=$(git log -1 --format=%h --grep='^brief:') && git show "$B~1:state.json" > state.json && for f in fill perp relay news; do cp fixtures/last-$f.json $f.json; done && python3 score.py --dry-run | tail -3 && python3 render.py | tail -3 && python3 publish.py --dry-run --allow-date | tail -15 && L=$(git status --porcelain | cut -c4-) && [ -n "$L" ] && echo "바뀐 파일: $(echo $L)" && if [ -z "$JJ_RELAY_TOKEN" ]; then echo "[확인 못 함] JJ_RELAY_TOKEN 없음"; elif grep -rlF -- "$JJ_RELAY_TOKEN" $L; then echo "[실패] 비밀값이 발행 파일에 들어감"; else echo "비밀값 검사 통과"; fi ) || echo "[실패] 시험 중단 — 위 출력의 마지막 단계를 본다"
```
정상: `GATE PASS`(또는 HOLD 사유), `바뀐 파일:` 줄, 마지막 줄 `비밀값 검사 통과`. 결과 줄을 위임 메시지나 PR 본문에 옮긴다. fetch_*.py 는 돌리지 않으니 fetch 스크립트가 쓰는 파일(holidays.json, market_hours.json)을 바꿨으면 그 스크립트를 따로 돌려 같은 grep 을 한다.
