#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""macrocheck.py — 경제 일정 파일(macro_events.json)을 검사하고 한국시간(kst)을 채운다(2026-12-07).

  python3 macrocheck.py           검사만. kst 가 et 에서 계산한 값과 다르거나 없으면 FAIL
  python3 macrocheck.py --write   kst 를 et 에서 다시 계산해 파일에 쓴 뒤 검사
  python3 macrocheck.py --test    시간대 변환 자체 시험(서머타임 앞뒤)

규칙
  kind 는 FOMC, BOK, CPI, JOBS 중 하나. 미국 일정(FOMC, CPI, JOBS)은 et("YYYY-MM-DD HH:MM" 또는 "YYYY-MM-DD", 미국 동부시간),
  국내 일정(BOK)은 date("YYYY-MM-DD", 한국 날짜). title, src(https) 는 꼭 있다. 항목은 한국 날짜순.
  서머타임은 zoneinfo(America/New_York)가 계산한다. 손으로 시차를 넣지 않는다.
결과: MACROCHECK PASS / FAIL 한 줄과 이유. 마지막 일정이 60일 안이면 '다음 해 일정 채울 것' 경고(실패 아님).

event_calendar.json(2026-12-08, 실험실 일정탭 전용, 일본은행, MSCI 리뷰, 반도체 행사)도 같이 검사한다.
  kind 는 BOJ, MSCI, EVENT. date(현지 날짜), end(있으면 date 이후), title, src(https), unverified(있으면 true/false).
  주간 4주 대조 대상이 아니다(앞으로 28일 목록에 넣지 않는다). 연 1회 채우고, 마지막 일정이 60일 안이면 경고한다.
"""
import io, json, re, sys
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

FN = 'macro_events.json'
XFN, XK = 'event_calendar.json', ('BOJ', 'MSCI', 'EVENT')
ET, KST = ZoneInfo('America/New_York'), ZoneInfo('Asia/Seoul')
US, KR = ('FOMC', 'CPI', 'JOBS'), ('BOK',)
D_RE, DT_RE = re.compile(r'\d{4}-\d{2}-\d{2}'), re.compile(r'\d{4}-\d{2}-\d{2} \d{2}:\d{2}')

def to_kst(et):
    """'2026-12-09 14:00'(미국 동부) → '2026-12-10 04:00'. 시각이 없으면 날짜 그대로."""
    if D_RE.fullmatch(et): return et
    t = datetime.strptime(et, '%Y-%m-%d %H:%M').replace(tzinfo=ET)
    return t.astimezone(KST).strftime('%Y-%m-%d %H:%M')

def kst_day(e):
    return (e.get('kst') or e.get('date') or '')[:10]

def check(doc):
    bad, items = [], doc.get('items')
    if not isinstance(items, list) or not items: return ['items 가 비었음']
    for i, e in enumerate(items):
        w = '%d번(%s %s)' % (i + 1, e.get('kind'), e.get('et') or e.get('date'))
        k = e.get('kind')
        if k not in US + KR: bad.append(w + ' kind 가 FOMC, BOK, CPI, JOBS 가 아님'); continue
        if not e.get('title'): bad.append(w + ' title 없음')
        if not str(e.get('src', '')).startswith('https://'): bad.append(w + ' src 가 https 주소가 아님')
        if k in US:
            et = e.get('et', '')
            if not (D_RE.fullmatch(et) or DT_RE.fullmatch(et)): bad.append(w + ' et 형식이 YYYY-MM-DD[ HH:MM] 가 아님'); continue
            try: want = to_kst(et)
            except ValueError: bad.append(w + ' et 날짜가 틀림'); continue
            if e.get('kst') != want: bad.append(w + ' kst 가 %s 여야 함(macrocheck.py --write)' % want)
        else:
            d = e.get('date', '')
            if not D_RE.fullmatch(d): bad.append(w + ' date 형식이 YYYY-MM-DD 가 아님'); continue
            try: date.fromisoformat(d)
            except ValueError: bad.append(w + ' date 날짜가 틀림')
    days = [kst_day(e) for e in items]
    if not bad and days != sorted(days): bad.append('항목이 한국 날짜순이 아님')
    return bad

def check_extra(doc):
    """event_calendar.json 검사. 날짜는 모두 현지 date"""
    bad, items = [], doc.get('items')
    if not isinstance(items, list) or not items: return ['%s items 가 비었음' % XFN]
    for i, e in enumerate(items):
        if not isinstance(e, dict): bad.append('%s %d번 항목이 객체가 아님' % (XFN, i + 1)); continue
        w = '%s %d번(%s %s)' % (XFN, i + 1, e.get('kind'), e.get('date'))
        if e.get('kind') not in XK: bad.append(w + ' kind 가 BOJ, MSCI, EVENT 가 아님'); continue
        if not e.get('title'): bad.append(w + ' title 없음')
        if not str(e.get('src', '')).startswith('https://'): bad.append(w + ' src 가 https 주소가 아님')
        if 'unverified' in e and not isinstance(e['unverified'], bool): bad.append(w + ' unverified 는 true/false')
        try:
            d = e.get('date', '')
            if not isinstance(d, str) or not D_RE.fullmatch(d): raise ValueError
            date.fromisoformat(d)
            if 'end' in e:
                if not isinstance(e['end'], str) or not D_RE.fullmatch(e['end']) or date.fromisoformat(e['end']) < date.fromisoformat(d): raise ValueError
        except ValueError: bad.append(w + ' date, end 형식이나 순서가 틀림')
    if not bad and [e['date'] for e in items] != sorted(e['date'] for e in items): bad.append(XFN + ' 항목이 날짜순이 아님')
    return bad

def write(doc):
    for e in doc.get('items') or []:
        if e.get('kind') in US and e.get('et'):
            try: e['kst'] = to_kst(e['et'])
            except ValueError: pass
    doc['items'] = sorted(doc.get('items') or [], key=kst_day)
    with io.open(FN, 'w', encoding='utf-8') as f:
        json.dump(doc, f, ensure_ascii=False, indent=1); f.write('\n')

def selftest():
    cases = [('2026-12-09 14:00', '2026-12-10 04:00'),   # 겨울(EST, +14시간)
             ('2027-03-17 14:00', '2027-03-18 03:00'),   # 3/14 서머타임 시작 뒤(EDT, +13시간)
             ('2027-03-10 08:30', '2027-03-10 22:30'),   # 서머타임 시작 전 CPI
             ('2027-11-05 08:30', '2027-11-05 21:30'),   # 11/7 서머타임 끝나기 전 고용
             ('2027-11-10 08:30', '2027-11-10 22:30'),   # 끝난 뒤 CPI
             ('2027-10-27', '2027-10-27')]               # 시각 없음
    bad = ['%s → %s (기대 %s)' % (a, to_kst(a), b) for a, b in cases if to_kst(a) != b]
    ok = {'kind': 'BOJ', 'date': '2027-01-22', 'title': 't', 'src': 'https://x'}
    xcases = [([ok], 0), ([dict(ok, kind='ECB')], 1), ([dict(ok, end='2027-01-20')], 1), ([dict(ok, date=20270122)], 1),
              (['문자열'], 1), ([dict(ok, date='2027-02-01'), ok], 1), ([dict(ok, unverified='y')], 1)]
    bad += ['check_extra %r 오류 %d건(기대 %d)' % (it, len(check_extra({'items': it})), n) for it, n in xcases if (len(check_extra({'items': it})) > 0) != (n > 0)]
    print('MACROCHECK TEST ' + ('PASS' if not bad else 'FAIL — ' + '; '.join(bad)))
    return 1 if bad else 0

def main():
    a = sys.argv[1:]
    if '--test' in a: return selftest()
    doc = json.load(io.open(FN, encoding='utf-8'))
    if '--write' in a: write(doc)
    bad = check(doc)
    try: xdoc = json.load(io.open(XFN, encoding='utf-8'))
    except FileNotFoundError: xdoc = None
    except ValueError as x: print('MACROCHECK FAIL — %s JSON 오류(%s)' % (XFN, x)); return 1
    if xdoc is not None: bad += check_extra(xdoc)
    if bad:
        print('MACROCHECK FAIL — ' + '; '.join(bad[:10])); return 1
    last = max(kst_day(e) for e in doc['items'])
    print('MACROCHECK PASS — %d건, 마지막 %s' % (len(doc['items']), last))
    t0, t1 = date.today().isoformat(), (date.today() + timedelta(days=28)).isoformat()
    soon = [e for e in doc['items'] if t0 <= kst_day(e) <= t1]
    print('앞으로 28일: ' + ('없음' if not soon else '; '.join('%s %s %s(공식 %s)' % (e.get('kst') or e.get('date'), e['kind'], e['title'], e.get('et') or e.get('date')) for e in soon)))
    if date.fromisoformat(last) < date.today() + timedelta(days=60):
        print('경고 — 마지막 일정이 60일 안이다. 다음 해 FOMC, 금통위, CPI, 고용 일정을 채울 것')
    if xdoc is not None:
        xs = xdoc['items']; xl = max(e.get('end') or e['date'] for e in xs)
        print('%s: %d건(날짜 미확인 %d건), 마지막 %s. 주간 대조 대상 아님' % (XFN, len(xs), sum(1 for e in xs if e.get('unverified')), xl))
        if date.fromisoformat(xl) < date.today() + timedelta(days=60):
            print('경고 — %s 마지막 일정이 60일 안이다. 다음 해 일본은행, MSCI, 행사 일정을 채울 것' % XFN)
    return 0

if __name__ == '__main__':
    sys.exit(main())
