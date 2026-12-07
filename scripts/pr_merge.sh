#!/usr/bin/env bash
# PR 열기부터 머지, 브랜치 재시작까지 한 번에 한다(대화 세션용, 예약 루틴은 쓰지 않는다).
# 실행 위치: 저장소 루트, 세션 브랜치. 커밋을 끝낸 뒤 쓴다.
#   bash scripts/pr_merge.sh "<제목>" <본문파일>              # 검사 → push → PR 생성(있으면 갱신) → 머지 → 브랜치 재시작
#   bash scripts/pr_merge.sh "<제목>" <본문파일> --confirmed  # 머지 예외 PR 을 사용자 확인 뒤 머지할 때
#   bash scripts/pr_merge.sh "<제목>" <본문파일> --dry-run    # 검사만 하고 push, PR, 머지는 하지 않는다
# 멈추는 경우(종료 코드):
#   1 검사 실패(작업 트리 변경, 테스트 실패, 본문에 reviewer:/routine-reviewer: 줄 없음, 충돌, CI 실패, 변경 요청 리뷰)
#   3 머지 예외에 걸림. PR 만 열고 멈춘다. 사용자 확인 뒤 --confirmed 로 다시 실행
# 머지 예외 목록은 CLAUDE.md 의 "- 머지 예외:" 줄에서 백틱으로 감싼 항목을 읽는다.
#   `branch:<패턴>` 은 지금 브랜치 이름을 셸 glob 으로 본다(예: `branch:claude/hold-*`).
#   그 밖의 항목은 파일 경로다. 슬래시로 끝나면 그 폴더 아래 전부, 중간에 슬래시가 있으면 그 경로와
#   정확히 같은 파일, 슬래시가 없으면 같은 파일 이름 전부(넓게 잡는다). 이름 변경은 옛 경로와 새 경로를 둘 다 본다.
#   그 줄이 없거나 항목을 하나도 못 읽으면 멈춘다(fail-closed).
# .github/workflows 가 있으면 CI 가 붙을 때까지 기다리고, 끝까지 하나도 안 붙으면 멈춘다(이 저장소 check.yml 은 모든 PR 에서 돈다).
# 테스트 명령은 PR_TEST_CMD 로 바꿀 수 있다(bash -c 로 돈다). 기본은 CI(check.yml)와 같은
#   py_compile, pathcheck.py, regress.py, versioncheck.py 이고, 화면 파일을 바꿨으면 uicheck.py 를 더 돈다(CLAUDE.md 작업 규칙).
#   web/ 의 npm 빌드 검사는 CI(check / web)에 맡긴다.
set -u
set -f   # 머지 예외 항목의 * 가 파일 이름으로 펼쳐지지 않게(glob 은 [[ ]] 와 case 안에서만 쓴다)
cd "$(dirname "$0")/.." || exit 1

USAGE='사용법: bash scripts/pr_merge.sh "<제목>" <본문파일> [--confirmed|--dry-run]'
[ $# -ge 2 ] || { echo "$USAGE"; exit 1; }
TITLE="$1"; BODY="$2"; shift 2
CONFIRMED=0; DRY=0
for a in "$@"; do
  case "$a" in
    --confirmed) CONFIRMED=1 ;;
    --dry-run) DRY=1 ;;
    *) echo "[중단] 모르는 옵션: $a"; exit 1 ;;
  esac
done
[ -n "$TITLE" ] && [ -f "$BODY" ] || { echo "$USAGE"; exit 1; }

die() { echo "[중단] $*"; exit "${2:-1}"; }
# push 는 네트워크 오류와 머지 직후 원격 브랜치 자동 삭제와의 경합으로 실패할 수 있어 4번까지 다시 한다(2, 4, 8, 16초)
push_retry() {
  local out w
  for w in 2 4 8 16 0; do
    out=$(git push -u origin "$1" 2>&1) && return 0
    echo "push 실패: $(echo "$out" | grep -E 'error|rejected|fatal' | tail -1)" >&2
    # 다시 해도 안 되는 실패는 바로 멈춘다. 실제로 본 문구는 'cannot lock ref'(다시 하면 됨) 하나다.
    # 아래 중단 문구는 일반 git 오류 문구다. 403 은 SHA 안의 숫자와 섞이지 않게 HTTP 문맥으로만 본다
    echo "$out" | grep -qE 'non-fast-forward|fetch first|Permission denied|HTTP 403|error: 403|returned error: 403' && break
    [ "$w" = 0 ] && break
    sleep "$w"
  done
  echo "$out" | tail -5
  return 1
}
say() { echo "== $*"; }

BRANCH=$(git rev-parse --abbrev-ref HEAD)
BASE=main
[ "$BRANCH" != "$BASE" ] && [ "$BRANCH" != "HEAD" ] || die "세션 브랜치에서 실행해야 한다(지금: $BRANCH)"
REPO=$(git remote get-url origin | sed -E 's#\.git$##; s#^.*[/:]([^/]+/[^/]+)$#\1#')
OWNER=${REPO%%/*}

# 1. 작업 트리
[ -z "$(git status --porcelain)" ] || die "커밋하지 않은 변경이 있다. 먼저 커밋한다"

# 2. 바뀐 파일
git fetch -q origin "$BASE" || die "git fetch 실패"
CHANGED=$(git diff --no-renames --name-only "origin/$BASE...HEAD")   # 이름 변경도 옛 경로가 나오게
[ -n "$CHANGED" ] || die "origin/$BASE 대비 바뀐 파일이 없다"
# 코드 파일(.md 밖)이 바뀐 PR 은 reviewer 를 실제로 돌린 결과를 적는다
# (2026-12-07 회고: 지식인 조간 #134, etf-butler #37 이 reviewer 없이 "0건, 메인이 직접 확인"으로 적었다)
CODE_CHANGED=$(echo "$CHANGED" | grep -Ev '\.md$' || true)
# 회차 산출물 브랜치(claude/hold-*, claude/publish-*)는 루틴이 만든 데이터라 빼고 본다
case "$BRANCH" in claude/hold-*|claude/publish-*) CODE_CHANGED="" ;; esac
if [ -n "$CODE_CHANGED" ]; then
  RLINE=$(grep -m1 '^reviewer:' "$BODY" || true)
  case "$RLINE" in
    *"직접 확인"*|*"해당 없음"*|*"안 돌림"*)
      die "코드 파일이 바뀐 PR 인데 reviewer 줄이 '$RLINE' 이다. reviewer 를 돌리고 '반드시 수정 n건' 결과를 적는다" ;;
  esac
  case "$RLINE" in
    *"반드시 수정"*) ;;
    *) die "코드 파일이 바뀐 PR 은 본문에 'reviewer: 반드시 수정 n건(...), 권장 n건(...)' 줄이 있어야 한다" ;;
  esac
fi

# 3. 본문의 reviewer 줄(회차 경로를 바꿨으면 routine-reviewer 줄도)
grep -q '^reviewer:' "$BODY" || die "PR 본문에 'reviewer:' 로 시작하는 줄이 없다(위임 규칙)"
ROUTINE=$(echo "$CHANGED" | grep -E '^(fetch_[^/]*\.py|score\.py|render\.py|datacheck\.py|analyze\.py|sources\.json|calibration\.json|RUNBOOK\.md|WEEKLY\.md)$')
if [ -n "$ROUTINE" ]; then
  grep -q '^routine-reviewer:' "$BODY" || die "회차 경로($(echo $ROUTINE))를 바꿨는데 본문에 'routine-reviewer:' 줄이 없다"
fi

# 4. 테스트
DEFAULT_TEST='python3 -m py_compile *.py relay/*.py && python3 pathcheck.py && python3 regress.py && python3 versioncheck.py'
if echo "$CHANGED" | grep -qE '^(template-v5\.html|web/|style[^/]*\.css$)'; then
  DEFAULT_TEST="$DEFAULT_TEST && python3 uicheck.py"
fi
TEST_CMD=${PR_TEST_CMD:-$DEFAULT_TEST}
say "테스트: $TEST_CMD"
TLOG=$(mktemp)
bash -c "$TEST_CMD" > "$TLOG" 2>&1 || { tail -20 "$TLOG"; rm -f "$TLOG"; die "테스트 실패"; }
tail -3 "$TLOG"; rm -f "$TLOG"

# 5. 머지 예외
EXC=$(grep -m1 '^- 머지 예외:' CLAUDE.md 2>/dev/null | grep -o '`[^`]*`' | tr -d '`')
[ -n "$EXC" ] || die "CLAUDE.md 에서 '- 머지 예외:' 줄의 항목을 읽지 못했다. 그 줄을 고친 뒤 다시 실행"
HIT=""
for p in $EXC; do
  case "$p" in
    branch:*) [[ "$BRANCH" == ${p#branch:} ]] && HIT="$HIT 브랜치($BRANCH)" ;;
  esac
done
while IFS= read -r f; do
  for p in $EXC; do
    case "$p" in
      branch:*) ;;
      */) [[ "$f" == "$p"* ]] && HIT="$HIT $f" ;;
      */*) [ "$f" = "$p" ] && HIT="$HIT $f" ;;
      *) [ "$(basename "$f")" = "$p" ] && HIT="$HIT $f" ;;
    esac
  done
done <<< "$CHANGED"
say "바뀐 파일 $(echo "$CHANGED" | wc -l)개"
[ -n "$HIT" ] && say "머지 예외:$HIT"

if [ "$DRY" = 1 ]; then
  say "시험 실행: push, PR, 머지는 하지 않는다"
  echo "$CHANGED" | sed 's/^/   /'
  if [ -n "$HIT" ] && [ "$CONFIRMED" = 0 ]; then echo "실제 실행이면 PR 만 열고 멈춘다(종료 코드 3)"; else echo "실제 실행이면 머지까지 한다"; fi
  exit 0
fi

# 6. push, PR 생성 또는 갱신
push_retry "$BRANCH" || die "push 실패(원격에 없는 커밋이 있으면 git fetch origin $BRANCH 뒤 merge)"
NUM=$(gh api "repos/$REPO/pulls?head=$OWNER:$BRANCH&state=open" --jq '.[0].number // empty') || die "PR 조회 실패"
if [ -z "$NUM" ]; then
  NUM=$(gh api -X POST "repos/$REPO/pulls" -f title="$TITLE" -F body=@"$BODY" -f head="$BRANCH" -f base="$BASE" --jq .number) \
    || die "PR 생성 실패"
  say "PR 생성: https://github.com/$REPO/pull/$NUM"
else
  gh api -X PATCH "repos/$REPO/pulls/$NUM" -f title="$TITLE" -F body=@"$BODY" >/dev/null || die "PR 갱신 실패"
  say "기존 PR 갱신: https://github.com/$REPO/pull/$NUM"
fi

if [ -n "$HIT" ] && [ "$CONFIRMED" = 0 ]; then
  echo "[사용자 확인 필요] 머지 예외에 걸려 머지하지 않았다:$HIT"
  echo "확인을 받으면: bash scripts/pr_merge.sh \"$TITLE\" $BODY --confirmed"
  exit 3
fi

# 7. 충돌, CI, 변경 요청 리뷰 (최대 약 10분 기다린다)
SHA=$(git rev-parse HEAD)
HAS_CI=0; ls .github/workflows/*.y*ml >/dev/null 2>&1 && HAS_CI=1
for i in $(seq 1 120); do
  M=$(gh api "repos/$REPO/pulls/$NUM" --jq '.mergeable')
  RUNS=$(gh api "repos/$REPO/commits/$SHA/check-runs?per_page=100" --jq '.total_count')
  PENDING=$(gh api "repos/$REPO/commits/$SHA/check-runs?per_page=100" --jq '[.check_runs[] | select(.status != "completed")] | length')
  # 워크플로가 있는 저장소는 CI 가 아직 안 붙었을 수 있어 처음 60초는 0개를 믿지 않는다
  if [ "$HAS_CI" = 1 ] && [ "${RUNS:-0}" = 0 ] && [ "$i" -le 12 ]; then sleep 5; continue; fi
  # 빈 값(일시적인 API 오류)과 null(GitHub 계산 중)은 다시 본다
  { [ "$M" = true ] || [ "$M" = false ]; } && [ "$PENDING" = 0 ] && break
  sleep 5
done
# check.yml 은 모든 PR 에서 돈다. CI 가 하나도 안 붙었으면 이상 상태로 보고 멈춘다
[ "$HAS_CI" = 0 ] || [ "${RUNS:-0}" != 0 ] || die "CI(check-run)가 붙지 않았다. Actions 상태를 확인한 뒤 다시 실행"
[ "$M" = "true" ] || die "머지 가능 상태가 아니다(mergeable=$M). 충돌이면 git merge origin/$BASE 뒤 다시 실행"
[ "$PENDING" = 0 ] || die "CI 가 10분 안에 끝나지 않았다. 나중에 다시 실행"
FAILED=$(gh api "repos/$REPO/commits/$SHA/check-runs?per_page=100" \
  --jq '[.check_runs[] | select(.conclusion != "success" and .conclusion != "neutral" and .conclusion != "skipped") | .name] | join(", ")')
[ -z "$FAILED" ] || die "CI 실패: $FAILED"
# 리뷰어별 마지막 판정(승인, 변경 요청, 해제)만 본다
CR=$(gh api "repos/$REPO/pulls/$NUM/reviews?per_page=100" --jq '[.[] | select(.state == "APPROVED" or .state == "CHANGES_REQUESTED" or .state == "DISMISSED")] | group_by(.user.login) | map(last | select(.state == "CHANGES_REQUESTED")) | length')
[ "${CR:-0}" = 0 ] || die "변경 요청 리뷰가 있다. 처리 뒤 다시 실행"

# 8. 머지, 브랜치 재시작
gh api -X PUT "repos/$REPO/pulls/$NUM/merge" -f merge_method=merge -f sha="$SHA" --jq .message || die "머지 실패"
git fetch -q origin "$BASE" || die "머지 뒤 fetch 실패"
git checkout -q -B "$BRANCH" "origin/$BASE" || die "브랜치 재시작 실패"
sleep 5   # GitHub 가 머지된 head 브랜치를 지우는 중에 push 하면 'cannot lock ref' 로 거부된다(PR #133)
push_retry "$BRANCH" || die "재시작한 브랜치 push 실패(-f 는 쓰지 않는다)"
# 자동 삭제가 push 뒤에 늦게 돌 수 있어 원격 브랜치가 남았는지 한 번 더 본다
sleep 5
[ -n "$(git ls-remote --heads origin "$BRANCH")" ] || push_retry "$BRANCH" || die "재시작한 브랜치가 원격에서 지워졌고 다시 push 도 실패했다"
say "완료: PR $NUM 머지, $BRANCH 를 origin/$BASE 에서 다시 시작해 push 했다"
if echo "$CHANGED" | grep -q '^relay/'; then
  echo "[남은 일] relay/ 는 머지해도 VM 에 반영되지 않는다. 사용자에게 VM 명령과 정상 응답을 준다(.claude/rules/relay.md)"
fi
