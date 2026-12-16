#!/usr/bin/env python3
"""아침 회차 감시(2026-12-11, KK 요청 "아침 회차가 안 만들어지면 바로 알게").

평일 아침 GitHub Actions(.github/workflows/morning-check.yml)가 돌린다. 마감(08:15 KST)이 지난 가장 최근 영업일 회차의
day.json 이 main 과 사이트(GitHub Pages, 미니앱이 읽는 주소) 양쪽에 올라왔는지 본다.
주말과 holidays.json 휴장일은 건너뛴다. 결과를 GITHUB_OUTPUT 의 status(ok, skip, alert)와
알림 본문 파일로 남기고, 이슈 생성과 실패 표시는 워크플로가 한다. 파일을 고치지 않는다.

시험: python3 scripts/morning_check.py --date 2026-12-11 --pages-file day.json --body /tmp/morning_alert.md
"""
import argparse, datetime, json, os, subprocess, sys, time, urllib.request

PAGES = 'https://charismak89.github.io/jisikin-jogan/day.json'
KST = datetime.timezone(datetime.timedelta(hours=9))
# 이 시각(KST) 전에 돈 실행은 전날 회차를 본다. 회차는 07:45 루틴이 07:50 전후에 올린다.
# GitHub 예약이 몇 시간 늦게 돌면(12/15 08:20 예약이 12/16 01:51 에 돎) 아직 안 나온 다음 날
# 회차를 찾아 잘못 울렸다(이슈 #196). 마감 전이면 직전 날짜를 확인해 늦은 실행도 맞게 본다.
CUTOFF = datetime.time(8, 15)


def issue_of(text):
    try:
        return json.loads(text).get('issue')
    except Exception as e:  # 깨진 파일도 '없음'으로 본다
        return 'JSON 읽기 실패(%s)' % type(e).__name__


def fetch_pages(url):
    last = ''
    for i in range(3):
        try:
            req = urllib.request.Request('%s?t=%d' % (url, time.time()), headers={'Cache-Control': 'no-cache'})
            with urllib.request.urlopen(req, timeout=20) as r:
                return issue_of(r.read().decode('utf-8'))
        except Exception as e:
            last = '%s: %s' % (type(e).__name__, e)
            time.sleep(10)
    return '사이트 응답 없음(%s)' % last


def branches_for(day):
    """오늘 날짜가 들어간 회차 브랜치(claude/hold-, claude/publish-). git 이 없으면 빈 목록."""
    try:
        out = subprocess.run(['git', 'ls-remote', '--heads', 'origin'], capture_output=True, text=True, timeout=60)
    except Exception as e:
        return ['(브랜치 조회 실패: %s)' % e]
    if out.returncode != 0:
        return ['(브랜치 조회 실패: %s)' % out.stderr.strip()[:200]]
    names = [l.split('refs/heads/', 1)[1] for l in out.stdout.splitlines() if 'refs/heads/' in l]
    return [n for n in names if day in n and (n.startswith('claude/hold-') or n.startswith('claude/publish-'))]


def is_day(x):
    try:
        return isinstance(x, str) and datetime.date.fromisoformat(x).isoformat() == x
    except ValueError:
        return False


def target_day(now, holidays):
    """확인할 회차 날짜: 마감(CUTOFF)이 지난 가장 최근 영업일(KST). 주말과 holidays.json 휴장일은 건너뛴다.
    예약이 하루 넘게 늦어 토요일이나 다음 날에 돌아도 빠진 영업일을 본다."""
    d = now.date()
    if now.time() < CUTOFF:
        d -= datetime.timedelta(days=1)
    while d.weekday() >= 5 or d.isoformat() in holidays:
        d -= datetime.timedelta(days=1)
    return d.isoformat()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--date', help='YYYY-MM-DD, 기본은 마감(08:15 KST)이 지난 가장 최근 날짜')
    ap.add_argument('--now', help='시험용: 지금 시각 대신 이 KST 시각(YYYY-MM-DDTHH:MM)으로 날짜를 정한다')
    ap.add_argument('--main-file', default='day.json')
    ap.add_argument('--holidays', default='holidays.json')
    ap.add_argument('--archive-dir', default='archive', help='지난 회차 보관 폴더(<날짜>.html)')
    ap.add_argument('--pages-url', default=PAGES)
    ap.add_argument('--pages-file', help='시험용: 사이트 대신 이 파일을 읽는다')
    ap.add_argument('--force-alert', action='store_true', help='알림 경로 시험: 회차가 있어도 알림을 만든다')
    ap.add_argument('--body', default=os.path.join(os.environ.get('RUNNER_TEMP') or '/tmp', 'morning_alert.md'), help='알림 본문을 쓸 파일')
    a = ap.parse_args()

    status, lines = 'ok', []
    try:
        holidays = json.load(open(a.holidays, encoding='utf-8'))
    except Exception as e:
        holidays = {}
        lines.append('- holidays.json 을 못 읽어 휴장일 판단 없이 확인함(%s)' % e)

    if a.now:
        now = datetime.datetime.fromisoformat(a.now)
        now = now.astimezone(KST) if now.tzinfo else now.replace(tzinfo=KST)
    else:
        now = datetime.datetime.now(KST)
    day = a.date or target_day(now, holidays)
    print('[morning_check] 실행 시각 %s KST, 확인할 회차 %s' % (now.strftime('%Y-%m-%d %H:%M'), day))
    d = datetime.date.fromisoformat(day)

    if d.weekday() >= 5:
        status, msg = 'skip', '%s 주말, 확인 생략' % day
    elif day in holidays:
        status, msg = 'skip', '%s 휴장일(holidays.json: %s), 확인 생략' % (day, holidays[day])
    else:
        try:
            main_issue = issue_of(open(a.main_file, encoding='utf-8').read())
        except Exception as e:
            main_issue = 'main day.json 없음(%s)' % e
        pages_issue = issue_of(open(a.pages_file, encoding='utf-8').read()) if a.pages_file else fetch_pages(a.pages_url)
        lines += ['- main 의 day.json 회차: %s' % main_issue, '- 사이트(미니앱이 읽는 주소)의 회차: %s' % pages_issue]
        # 늦게 돈 실행은 그사이 다음 회차가 올라와 있을 수 있다. 더 새 회차가 있으면
        # main 은 보관 파일(archive/<날짜>.html)로 그날 회차가 나갔는지 보고, 사이트는 더 새 회차면 정상으로 본다.
        newer_main = is_day(main_issue) and main_issue > day
        main_ok = main_issue == day or (newer_main and os.path.exists(os.path.join(a.archive_dir, day + '.html')))
        pages_ok = pages_issue == day or (is_day(pages_issue) and pages_issue > day)
        if newer_main and main_ok:
            lines.append('- %s 보관 파일 있음(그 뒤 회차가 이미 올라와 있음)' % day)
        if main_ok and pages_ok:
            msg = '%s 회차 정상(main, 사이트 모두 확인)' % day
        else:
            status = 'alert'
            if not main_ok:
                br = branches_for(day)
                if any(b.startswith('claude/hold-') for b in br):
                    why = '회차가 게이트에 걸려(HOLD) 브랜치에만 올라갔습니다. 관리 세션에서 HOLD 사유를 보고 머지 여부를 정하면 됩니다.'
                elif any(b.startswith('claude/publish-') for b in br):
                    why = '회차는 통과했지만 main push 가 거부돼 publish 브랜치에 있습니다. 그 브랜치 PR 을 머지하면 됩니다.'
                else:
                    why = '그 날짜(%s) 회차 브랜치가 없습니다. 07:45 루틴이 돌지 않았거나 중간에 멈췄습니다(사용량 한도, 루틴 꺼짐 등). 관리 세션에서 list_triggers 로 last_run 을 보고, 필요하면 회차를 다시 돌립니다.' % day
                lines.append('- 그 날짜 회차 브랜치: %s' % (', '.join(br) or '없음'))
            else:
                why = 'main 에는 올라갔지만 사이트에 아직 반영되지 않았습니다. GitHub Pages 배포(Actions 의 pages build and deployment)를 확인합니다.'
            msg = '%s 아침 회차가 사이트에 없습니다' % day
            lines.append('')
            lines.append(why)
            lines.append('휴장일인데 holidays.json 에 없던 날이면 이 이슈는 닫아도 됩니다.')

    if a.force_alert and status != 'alert':
        lines = ['알림이 오는지 보는 시험입니다. 실제 결과: %s' % msg] + lines
        status, msg = 'alert', '[시험] %s 아침 회차 알림 시험' % day

    body = '\n'.join([msg, ''] + lines + ['', '이 이슈는 morning-check 워크플로가 만들었습니다. 다음에 정상으로 확인되면 자동으로 닫힙니다.'])
    with open(a.body, 'w', encoding='utf-8') as f:
        f.write(body + '\n')
    print('[morning_check] %s: %s' % (status, msg))
    for l in lines:
        print('  ' + l)
    gh_out = os.environ.get('GITHUB_OUTPUT')
    if gh_out:
        with open(gh_out, 'a', encoding='utf-8') as f:
            f.write('status=%s\ntitle=%s\nday=%s\n' % (status, msg, day))
    return 0


if __name__ == '__main__':
    sys.exit(main())
