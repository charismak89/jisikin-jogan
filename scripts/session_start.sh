#!/bin/bash
# 클라우드 세션(대화, 예약 회차 공통) 시작 때 CI check / render 검사 중 빠른 일부를 한 줄로 알린다(2026-12-08, 코인 집사에서 옮김).
# 회차는 main 에 직접 발행해 PR CI 가 돌지 않는다. main 의 스크립트가 깨졌는지 세션 첫 줄에서 본다(약 1초).
# 서버, 로컬 PC 에서는 아무것도 하지 않는다. 실패해도 세션을 막지 않는다(항상 exit 0). 파일을 바꾸지 않는다.
[ "$CLAUDE_CODE_REMOTE" = "true" ] || exit 0
cd "$CLAUDE_PROJECT_DIR" 2>/dev/null || exit 0

fail=""
timeout 15 python3 -m py_compile render.py score.py publish.py fetch_perp.py fetch_relay.py datacheck.py analyze.py \
  regress.py uicheck.py uishots.py versioncheck.py pathcheck.py macrocheck.py relay/jogan_relay.py scripts/stop_korean.py >/dev/null 2>&1 || fail="py_compile"
timeout 15 python3 pathcheck.py >/dev/null 2>&1 || fail="$fail pathcheck"
timeout 15 python3 macrocheck.py --test >/dev/null 2>&1 || fail="$fail macrocheck"
if [ -z "$fail" ]; then
  echo "[session_start] 빠른 검사 정상 (py_compile, pathcheck, macrocheck --test)"
else
  echo "[session_start] 빠른 검사 실패:$fail. 작업 전이면 main 문제다. 그 명령을 직접 돌려 원인부터 본다"
fi
exit 0
