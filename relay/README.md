# jogan-relay — 토스증권 Open API 중계기

대시보드(지인 브라우저)와 07:45 루틴이 KRX 실제 시세를 받도록 토스 Open API 를 대신 부른다.
토스는 허용 IP 에서만 호출되고, 토큰은 클라이언트당 1개만 유효하다(새로 발급하면 직전 토큰 즉시 무효). 그래서 토큰은 여기서만 발급한다.

- 서버: 오라클 오사카 VM `jogan-relay` (129.225.146.153), Ubuntu, 상시 무료 E2.1.Micro
- 주소: `https://129-225-146-153.sslip.io` (Caddy 가 인증서 자동 발급)
- 코드: `jogan_relay.py` (표준 라이브러리만, 127.0.0.1:8787) · 설치: `install.sh`

## 설치 (처음 한 번)
VM 에 SSH 로 접속해서:
```bash
git clone https://github.com/charismak89/jisikin-jogan.git ~/jisikin-jogan
cd ~/jisikin-jogan && sudo bash relay/install.sh
```
- 토스 `client_id`·`client_secret` 을 묻는다(화면에 안 보임). 키는 `/etc/jogan-relay.env`(root, 600)에만 저장된다.
- 루틴 키를 새로 만들고, 마지막에 **루틴용 값**을 출력한다. 이 화면에서만 보여 준다. 채팅·저장소에 붙이지 않는다. 지인 키는 2026-11-10 없앴다 — 대시보드는 공개 주소 하나다.
- 포트 80·443 이 열려 있어야 인증서가 붙는다(NSG `relay-web` + VM iptables).

## 확인
```bash
curl -s https://129-225-146-153.sslip.io/healthz          # {"ok":true,"token":true,...} 면 정상 (토큰은 첫 시세 요청 때 받는다)
curl -s -o /dev/null -w '%{http_code}\n' https://129-225-146-153.sslip.io/v1/live   # 키 없이. 200 = PUBLIC_VIEW 반영됨, 401 = VM 이 아직 옛 코드
curl -s https://129-225-146-153.sslip.io/v1/night | head -c 300; echo   # 야간선물(한투). 18:00~06:00 은 "state":"live", 낮에는 직전 세션 "closed". 404 = VM 이 옛 코드, 503 = KIS_APPKEY 없음
sudo journalctl -u jogan-relay -n 50 --no-pager          # 로그 (키는 남기지 않는다)
```

## 엔드포인트
| 경로 | 키 | 내용 | 캐시 |
|---|---|---|---|
| `/healthz` | 없음 | 토큰 상태 | — |
| `/v1/live` | 없음 | 코스피·삼전·하닉 현재가 | 5초 |
| `/v1/intraday?date=YYYY-MM-DD` | 없음 | 그날 1분봉 종가(코스피 09:00~15:30, 두 종목 08:00~20:00 — NXT 포함), 시가 | 오늘 20초(받은 봉은 기억하고 새 봉만 읽음, 세 종목 동시, 로그 `intraday 계산` 줄) · 지난날 1시간 |
| `/v1/daily?date=YYYY-MM-DD[&us_until=YYYY-MM-DD]` | 루틴 | 국내 6종(시가·종가는 1분봉 기준 KRX 공식값 — `src`·`complete` 필드, `nxt_open`·`nxt_close` 는 통합 일봉 값)·코스피·코스닥 일봉, 미국 4종 일봉(`us_until` 전날까지 5개), 환율(지금 `fx` · 그날 15:30 `fx_close`), 코스피 투자자별 매매대금(억원, 그날 것), 삼전·하닉 투자자별 순매수 주식 수(`stock_flow`) | 5분 |
| `/v1/calendar?date=YYYY-MM-DD` | 루틴 | 국내·미국 장 운영(전·당·익 영업일, `open`) — holidays.json 대조용 | 1시간 |
| `POST /v1/feedback` | 없음 | 대시보드 "의견" 버튼. JSON `{cat, text, nick, ctx}` → `feedback.jsonl` (1,000자, 전체 하루 30건, IP 당 분당 10회·하루 5건). 요청의 `Origin` 이 `ALLOW_ORIGINS` 일 때만 받는다 | — |
| `/v1/feedback?since=YYYY-MM-DD` | 루틴 | 그날부터 쌓인 의견 (토요일 주간 점검용) | — |
| `/v1/flow` | 없음 | 코스피 투자자별 순매수 최신 1건(억원): `date`, `foreign`, `inst`, `retail`, `other`, `updatedAt` — 첫 카드 수급 줄(2026-11-27 실험실) | 60초 |
| `/v1/stocks` | 없음 | 코스피, 코스닥 상장 종목 `[코드, 이름, 시장]` — 실험실 관심종목 검색(2026-11-27) | 6시간 |
| `/v1/quotes?symbols=A,B` | 없음 | 관심종목 시세(최대 20종목): `last`(통합 현재가), `base`(직전 세션 KRX 종가, 못 받으면 통합 일봉 종가 `base_src: nxt-1d`), `chg`, `pct`, `vol`(최근 세션 통합 거래량), `amt`(거래대금, 토스 일봉에 필드가 있을 때만 — 이름 [검증 필요], 없으면 null), `ref`(최근 세션 날짜) | 5초 · 종목별 일봉 30초 · KRX 종가는 종목, 날짜마다 한 번(종가 30분 전부터 1분봉 한 쪽, `STATE_DIR/krx_base.json` 에 14일 보관. 계산 시간은 로그 `quotes 계산` 줄) |
| `/v1/stocks?mk=us` | 없음 | 미국(NYSE, NASDAQ, AMEX) 종목 `[티커, 이름, 거래소]` — 관심종목 미국 검색(2026-11-27) | 6시간 |
| `/v1/events?symbols=A,B` | 없음 | 국내 종목 DART 공시 일정(최대 30종목): IR 개최(본문의 일시), 잠정실적(공시일), 배당 기준일, 지급일(본문). 날짜를 못 읽으면 공시일에 `approx: true`. `DART_KEY` 없으면 503 | 종목별 6시간 · 문서는 접수번호마다 한 번(`STATE_DIR/dart/`) |
| `/v1/kospi-daily` | 없음 | 코스피 일봉 `[날짜, 시, 고, 저, 종]` 최근 30개 — 실험실 20거래일 캔들(2026-11-27) | 1분 |

루틴 키는 `?k=` 또는 `X-Relay-Key` 헤더. 화면용 경로에는 키가 없다. IP 당 분당 120회 제한. CORS 는 `ALLOW_ORIGINS`(기본 GitHub Pages 주소)만.

**2026-11-10: 지인 키를 없앴다(사용자 결정).** 화면용 셋(`/v1/live`·`/v1/intraday`·의견 쓰기)은 키 없이 쓴다. 같은 날 오전에 의견 쓰기에 지인 키를 다시 걸었다가(PR #58) 되돌렸다. env 에 남은 `VIEW_KEYS` 줄은 읽지 않으니 그대로 둬도 된다. 의견은 누구나 써 넣을 수 있고 토요일 주간 점검 세션이 읽는다 — 읽는 쪽이 데이터로만 다룬다(`WEEKLY.md` 1절). 막는 장치는 `Origin` 확인(흉내 낼 수 있다)과 건수 상한뿐이다. 같은 날 캐시가 같은 키의 동시 요청을 한 번의 업스트림 호출로 묶게 했다.

**2026-10-19 부터 화면용 셋(`/v1/live`·`/v1/intraday`·의견 쓰기)은 키 없이 연다.** 메인 주소를 지인 키 없이 열어도 KRX 시세를 쓰게 하려는 것이다. 업스트림 호출은 캐시가 묶는다(live 5초, intraday 오늘 20초·지난날 1시간, 날짜 30일 안). `/v1/daily`·의견 읽기는 언제나 루틴 키다.
다시 잠그려면 `/etc/jogan-relay.env` 에 `PUBLIC_VIEW=0` 한 줄을 넣고 `sudo systemctl restart jogan-relay`. 그러면 의견 쓰기도 닫히고 화면은 해외 추종가로 폴백한다.

## 의견 보기
```bash
sudo cat /var/lib/jogan-relay/feedback.jsonl        # 한 줄에 하나(JSON). IP 는 남기지 않는다
```
지울 때는 `sudo truncate -s 0 /var/lib/jogan-relay/feedback.jsonl`. 원문은 이 VM 에만 둔다(저장소는 Public).

## 운영
- 코드 갱신: `cd ~/jisikin-jogan && git pull && sudo bash relay/install.sh` (키 파일은 그대로)
- 토스 키 교체: 같은 파일의 `TOSS_CLIENT_*` 수정 → 재시작
- 멈춤: `sudo systemctl stop jogan-relay` (대시보드는 자동으로 해외 추종가로 그린다)
- **다른 곳에서 토스 토큰을 발급하지 않는다.** 로컬 시험 스크립트를 돌리면 중계기 토큰이 무효가 된다(10초 안에 다시 받지만, 시험은 중계기를 거쳐서 한다).

## 보안 메모
- 중계기는 시세 조회 엔드포인트만 부른다. 계좌·주문 API 는 코드에 없다. 토스 WTS 에 조회 전용 권한 설정이 있으면 그쪽을 쓴다 [검증필요].
- 코인집사 VM 과 분리된 별도 VM 이다. 매매 키가 있는 서버에 인터넷 HTTPS 문을 열지 않기 위해서다.
