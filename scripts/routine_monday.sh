#!/usr/bin/env bash
# routine_monday.sh — 월요일 08:15 KST 「지식인 조간」 회차 확인 (예약 작업 trig_01966XhBzHkZbYHr2Pg3ecif)
#
# 토요일 주간 점검이 바꾼 회차 파일이 월요일 07:45 회차에서 처음 돈다. 그 결과를 저장소만으로 기계적으로 모은다.
# 웹 원값 대조처럼 판단이 필요한 일은 끝의 "다음:" 줄로 넘긴다(RUNBOOK-monday.md).
# 파일 수정, 커밋, push 는 하지 않는다. 실패해도 마지막에 "=== 보고 ===" 블록을 찍고 exit 0.
#
#   bash scripts/routine_monday.sh                 실제 실행(git fetch 후 origin/main 기준)
#   bash scripts/routine_monday.sh --dry-run       git fetch, checkout 을 하지 않고 지금 받아 둔 origin/main 으로 본다
#   bash scripts/routine_monday.sh --date 2026-11-30   오늘(KST) 대신 이 날짜로 본다(시험용)

DRY=0; TODAY=""
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY=1 ;;
    --date) TODAY="${2:-}"; shift ;;
    -h|--help) sed -n 2,11p "$0"; exit 0 ;;   # trap 전이라 보고 블록 없이 끝난다
  esac
  shift
done

if [ -n "$TODAY" ] && ! date -d "$TODAY" +%F >/dev/null 2>&1; then echo "=== 보고 ==="; echo "결론: --date 값이 날짜가 아님($TODAY)"; echo "=== 끝 ==="; exit 0; fi

R_RESULT="(판정 전 종료)"; R_LINES=(); R_NEXT=()
add() { R_LINES+=("$1"); }
next() { R_NEXT+=("$1"); }
report() {
  echo
  echo "=== 보고 ==="
  echo "결론: $R_RESULT"
  for l in "${R_LINES[@]}"; do echo "- $l"; done
  for l in "${R_NEXT[@]}"; do echo "다음: $l"; done
  [ $DRY -eq 1 ] && echo "(dry-run: git fetch, checkout 생략)"
  echo "=== 끝 ==="
}
trap 'report; exit 0' EXIT

cut180() { python3 -c "import sys
for l in sys.stdin: print(l.rstrip('\\n')[:180])"; }
run() { [ $DRY -eq 1 ] && { echo "[dry-run] $*"; return 0; }; "$@"; }

main() {
# 0. 저장소 준비 -------------------------------------------------------------
cd "$(dirname "$0")/.." 2>/dev/null || return
if [ ! -f RUNBOOK.md ]; then R_RESULT="저장소가 아님(RUNBOOK.md 없음) — 확인 못 함"; return; fi
if [ "$(git rev-parse --is-shallow-repository 2>/dev/null)" = "true" ]; then run timeout 120 git fetch -q --unshallow origin; fi
run timeout 120 git fetch -q origin --prune || add "git fetch 실패 — 받아 둔 origin/main 으로 본다"
run git checkout -q origin/main || add "origin/main checkout 실패 — 현재 작업 트리로 본다"
MAIN=$(git rev-parse --short origin/main 2>/dev/null)
[ -z "$MAIN" ] && { R_RESULT="origin/main 을 찾지 못함 — 확인 못 함"; return; }

# 1. 날짜, 휴장 ---------------------------------------------------------------
[ -z "$TODAY" ] && TODAY=$(TZ=Asia/Seoul date +%F)
add "기준: $TODAY(KST), origin/main $MAIN"
if [ "$TODAY" = "2026-11-02" ]; then R_RESULT="11/2 는 관리 세션이 확인 — 건너뜀"; return; fi
# render.py --today 는 중계기 키가 있으면 holidays.json, market_hours.json 을 고쳐 쓴다. 보고 전용이라 holiday_of 만 부른다
HOL=$(timeout 60 python3 -c "import datetime,render;d=datetime.date.fromisoformat('$TODAY');h=render.holiday_of(d);print(('HOLIDAY %s'%h) if h else 'OPEN')" 2>&1 | tail -1)
case "$HOL" in
  HOLIDAY*) R_RESULT="오늘 휴장($HOL) — 주말 변경은 다음 영업일 회차에서 처음 돈다. 그 회차 확인은 관리 세션에서 건다"; return ;;
  OPEN*) ;;
  *) add "휴장 판정 실패: ${HOL:0:120} — 거래일로 보고 진행" ;;
esac

# 2. 주말 변경 ----------------------------------------------------------------
DOW=$(date -d "$TODAY" +%w)
SAT=$(date -d "$TODAY -$(( (DOW + 1) % 7 )) days" +%F)
FILES="RUNBOOK.md CONTEXT.md render.py score.py fetch_relay.py fetch_perp.py fetch_news.py datacheck.py sources.json holidays.json template-v5.html style.css calibration.json"
CHG=$(git log origin/main --since="${SAT}T00:00:00+09:00" --until="${TODAY}T07:45:00+09:00" --invert-grep --grep='^brief: ' --format='%h %s' -- $FILES)
if [ -z "$CHG" ]; then R_RESULT="주말 회차 파일 변경 없음 — 확인 생략"; return; fi
while IFS= read -r c; do
  h=${c%% *}
  add "주말 변경 $c [$(git show --format= --name-only "$h" -- $FILES | tr '\n' ' ' | sed 's/ $//')]"
done <<< "$CHG"

# 3. 오늘 회차 결과 -----------------------------------------------------------
B=$(git log origin/main -1 --format=%h --grep="^brief: $TODAY")
if [ -z "$B" ]; then
  LS=$(timeout 60 git ls-remote origin "claude/hold-$TODAY" "claude/publish-$TODAY" 2>/dev/null)
  if echo "$LS" | grep -q "claude/hold-$TODAY"; then
    SHA=$(echo "$LS" | grep "claude/hold-$TODAY" | cut -f1)
    run timeout 60 git fetch -q origin "claude/hold-$TODAY"
    R_RESULT="오늘 회차 HOLD(claude/hold-$TODAY) — 관리 세션 판단 필요"
    add "HOLD 커밋: $(git log -1 --format='%h %s' "$SHA" 2>/dev/null || echo "${SHA:0:7} (받지 못함)")"
    SIG=$(git show "$SHA:state.json" 2>/dev/null | python3 -c "import json,sys;s=json.load(sys.stdin).get('signals',{});print(json.dumps({k:s.get(k) for k in ('k200n_pct','k200n_asof','night_skipped','base_stale','news_flag')},ensure_ascii=False))" 2>/dev/null)
    add "HOLD state.json signals: ${SIG:-(읽지 못함)}"
  elif echo "$LS" | grep -q "claude/publish-$TODAY"; then
    R_RESULT="오늘 회차 GATE 통과, main push 거부(claude/publish-$TODAY) — 관리 세션에서 머지"
  else
    R_RESULT="오늘 회차 결과 아직 없음(brief 커밋, hold, publish 브랜치 모두 없음)"
    next "10분 뒤 같은 명령을 다시 실행한다(최대 3회, 30분). 그래도 없으면 '회차 결과 없음 — 루틴 last_run 은 관리 세션에서 확인'으로 보고"
  fi
  return
fi

R_RESULT="오늘 회차 발행됨($B). 주말 변경 $(echo "$CHG" | wc -l)건"
DL=$(git show "$B:datalog.json" 2>/dev/null | python3 -c "
import json,sys
e=json.load(sys.stdin)['entries'][-1]
print('%s relay=%s 누락 %d %s | 중계기 보완 %d | 불일치 %d %s'%(e.get('date'),e.get('relay'),len(e.get('missing',[])),e.get('missing',[])[:5],len(e.get('relay_filled',[])),len(e.get('mismatch',[])),e.get('mismatch',[])[:3]))" 2>&1 | tail -1)
add "datalog 마지막 줄: $DL"

RG=$(timeout 300 python3 regress.py --commit "$B" 2>&1); RC=$?
LOGDIR=$(echo "$RG" | sed -n 's/.*로그 \(.*\)\/{old,new}\.log.*/\1/p' | tail -1)
if [ -n "$LOGDIR" ] && [ -f "$LOGDIR/new.log" ]; then
  W=$(grep '경고' "$LOGDIR/new.log" | grep -vc '^경고 [0-9]*건')
  add "regress(재렌더) 종료 코드 $RC, 경고 ${W}줄"
  while IFS= read -r l; do [ -n "$l" ] && add "  $l"; done < <(grep '경고' "$LOGDIR/new.log" | head -8 | cut180)
  add "  $(grep '^GATE' "$LOGDIR/new.log" | tail -1 | cut180)"
else
  add "regress 실패(종료 코드 $RC): $(echo "$RG" | tail -2 | tr '\n' ' ' | cut180)"
fi
next "주말 변경 항목마다 오늘 회차에 실제로 나타났는지 1줄씩 쓰고, 1건 이상을 웹 원값과 대조한다(RUNBOOK-monday.md 3번)"
}
main
