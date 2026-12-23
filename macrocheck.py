#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""macrocheck.py — 경제 일정 파일(macro_events.json)을 검사하고 한국시간(kst)을 채운다(2026-12-07).

  python3 macrocheck.py           검사만. kst 가 et 에서 계산한 값과 다르거나 없으면 FAIL
  python3 macrocheck.py --write   kst 를 et 에서 다시 계산해 파일에 쓴 뒤 검사
  python3 macrocheck.py --test    시간대 변환 자체 시험(서머타임 앞뒤)

규칙
  kind 는 FOMC, BOK, CPI, JOBS, PCE, GDP 중 하나. 미국 일정(BOK 밖)은 et("YYYY-MM-DD HH:MM" 또는 "YYYY-MM-DD", 미국 동부시간),
  국내 일정(BOK)은 date("YYYY-MM-DD", 한국 날짜). title, src(https) 는 꼭 있다. 항목은 한국 날짜순.
  서머타임은 zoneinfo(America/New_York)가 계산한다. 손으로 시차를 넣지 않는다.
결과: MACROCHECK PASS / FAIL 한 줄과 이유. 마지막 일정이 60일 안이면 '다음 해 일정 채울 것' 경고(실패 아님).
  '빠진 주요 일정' 줄(2026-12-23): 꼭 있어야 하는 지표(MONTHLY, QUARTER, GAP)가 이번 달부터 두 달 뒤까지 비었는지 본다. 실패가 아니라
  주간 점검이 공식 페이지에서 찾을 목록이다. 지표를 늘리면 US 또는 KR 과 이 세 목록 중 하나에 같이 넣는다(자체 시험이 확인).

event_calendar.json(2026-12-08, 일정탭, 일본은행, MSCI 리뷰, 반도체 행사)도 같이 검사한다.
  kind 는 BOJ, MSCI, EVENT. date(현지 날짜), end(있으면 date 이후), title, src(https), unverified(있으면 true/false).
  주간 4주 대조 대상이 아니다(앞으로 28일 목록에 넣지 않는다). 연 1회 채우고, 마지막 일정이 60일 안이면 경고한다.
  EARN(2026-12-14, 해외 주요종목 실적일, 스펙 docs/specs/2026-12-14-us-earnings.md): ticker 는 earn_watch 목록 안, when 은 amc 또는 bmo,
  added(넣은 날)는 YYYY-MM-DD. 끝에 '확인할 실적일'(주간 점검이 IR 공지를 찾을 종목), '누락 의심', '늦은 반영'과
  Finnhub 전환 권고 줄을 낸다. 권고 기준: track_from 뒤 최근 90일에 누락 의심 1건 이상 또는 늦은 반영(발표 3일 전 안에 넣음) 2건 이상.
"""
import io, json, re, sys
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

FN = 'macro_events.json'
XFN, XK = 'event_calendar.json', ('BOJ', 'MSCI', 'EVENT', 'EARN')
LATE_DAYS, RECO_DAYS = 3, 90   # 늦은 반영: 발표 3일 전 안에 넣음. 권고는 최근 90일
ET, KST = ZoneInfo('America/New_York'), ZoneInfo('Asia/Seoul')
US, KR = ('FOMC', 'CPI', 'JOBS', 'PCE', 'GDP'), ('BOK',)
MONTHLY, QUARTER = ('JOBS', 'CPI', 'PCE'), {'GDP': (1, 4, 7, 10)}   # 매달 한 번, 정해진 달에 한 번(GDP 속보치)
GAP = {'FOMC': 80, 'BOK': 80}   # 달이 일정하지 않은 회의: 앞으로 이 날수 안에 하나는 있다(회의 간격은 길어야 70일쯤)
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
        if k not in US + KR: bad.append(w + ' kind 가 FOMC, BOK, CPI, JOBS, PCE, GDP 가 아님'); continue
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
    watch = (doc.get('earn_watch') or {}).get('items') or []
    tick = [x.get('ticker') for x in watch if isinstance(x, dict)]
    if len(tick) != len(watch) or len(set(tick)) != len(tick) or not all(tick): bad.append(XFN + ' earn_watch 종목이 객체가 아니거나 ticker 가 비었거나 겹침')
    for x in watch:
        if not isinstance(x, dict): continue
        m = x.get('months')
        if m is not None and not (isinstance(m, list) and m and all(isinstance(v, int) and 1 <= v <= 12 for v in m)): bad.append('%s earn_watch %s months 는 1~12 목록 또는 null' % (XFN, x.get('ticker')))
        if x.get('ir') is not None and not str(x['ir']).startswith('https://'): bad.append('%s earn_watch %s ir 이 https 주소가 아님' % (XFN, x.get('ticker')))
    for i, e in enumerate(items):
        if not isinstance(e, dict): bad.append('%s %d번 항목이 객체가 아님' % (XFN, i + 1)); continue
        w = '%s %d번(%s %s)' % (XFN, i + 1, e.get('kind'), e.get('date'))
        if e.get('kind') not in XK: bad.append(w + ' kind 가 BOJ, MSCI, EVENT, EARN 이 아님'); continue
        if e['kind'] == 'EARN':
            if e.get('ticker') not in tick: bad.append(w + ' ticker 가 earn_watch 에 없음')
            if 'when' in e and e['when'] not in ('amc', 'bmo'): bad.append(w + ' when 은 amc 또는 bmo')
            if 'added' in e and not (isinstance(e['added'], str) and D_RE.fullmatch(e['added'])): bad.append(w + ' added 형식이 YYYY-MM-DD 가 아님')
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

def _month(d, n):
    """d 가 든 달에서 n 달 뒤 1일"""
    y, m = divmod(d.year * 12 + d.month - 1 + n, 12)
    return date(y, m + 1, 1)

def missing_macro(items, today):
    """꼭 있어야 하는 지표 중 빠진 것 → ['PCE 2027-02', 'FOMC 앞으로 80일']. 발표 달은 한국 날짜 기준"""
    days, out = {}, []
    for e in items: days.setdefault(e.get('kind'), []).append(kst_day(e))
    for k in MONTHLY + tuple(QUARTER):
        for n in range(3):
            m = _month(today, n)
            if k in QUARTER and m.month not in QUARTER[k]: continue
            if not any(d.startswith(m.strftime('%Y-%m')) for d in days.get(k, [])): out.append('%s %s' % (k, m.strftime('%Y-%m')))
    for k, n in GAP.items():
        if not any(today.isoformat() <= d <= (today + timedelta(days=n)).isoformat() for d in days.get(k, [])): out.append('%s 앞으로 %d일' % (k, n))
    return out

def earn_report(doc, today):
    """실적일 점검 → (확인할 종목, 누락 의심, 늦은 반영, 권고 여부). 날짜는 문자열 비교"""
    ew = doc.get('earn_watch') or {}
    watch, t0 = ew.get('items') or [], date.fromisoformat(ew.get('track_from') or '2100-01-01')
    earn = [e for e in doc.get('items') or [] if e.get('kind') == 'EARN']
    has = lambda t, a, b: any(e.get('ticker') == t and a.isoformat() <= e['date'] < b.isoformat() for e in earn)
    todo, missed = [], []
    for x in watch:
        t, ms = x['ticker'], x.get('months')
        if not ms:
            if not any(e.get('ticker') == t and e['date'] >= today.isoformat() for e in earn): todo.append('%s(발표 달 모름)' % t)
            continue
        # 지난달, 이번 달, 다음 달 중 발표 달이 있는데 그 석 달 안에 줄이 없으면 확인 대상(그달 초에 내는 종목이 발표 달에 빠지지 않게)
        ks = (-1, 0, 1) if _month(today, -1) >= _month(t0, 0) else (0, 1)   # track_from 앞 달은 보지 않는다
        if any(_month(today, k).month in ms for k in ks) and not has(t, _month(today, ks[0]), _month(today, 2)): todo.append(t)
        # 지난 발표 달: 그 달과 다음 달 안에 줄이 없고, 다음 달까지 끝났으면 누락 의심
        for k in range(1, 5):
            m0 = _month(today, -k)
            if m0.month not in ms or m0 < t0 or _month(m0, 2) > today or (today - _month(m0, 2)).days > RECO_DAYS: continue
            if not has(t, m0, _month(m0, 2)): missed.append('%s %d월' % (t, m0.month))
    late = []
    for e in earn:
        if not e.get('added') or e['added'] < t0.isoformat() or not 0 <= (today - date.fromisoformat(e['date'])).days <= RECO_DAYS: continue
        gap = (date.fromisoformat(e['date']) - date.fromisoformat(e['added'])).days
        if gap < 0: missed.append('%s %s(발표 뒤 넣음)' % (e['ticker'], e['date']))   # 뒤늦게 채운 실적은 90일 동안 누락으로 남긴다
        elif gap < LATE_DAYS: late.append(e['ticker'] + ' ' + e['date'])
    return todo, missed, late, bool(missed) or len(late) >= 2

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
    # 빠진 주요 일정
    if set(US + KR) != set(MONTHLY) | set(QUARTER) | set(GAP): bad.append('US, KR 의 kind 와 MONTHLY, QUARTER, GAP 이 다름')
    full = [{'kind': k, 'kst': '2027-%02d-15 22:30' % m} for k in MONTHLY for m in (1, 2, 3)] + [{'kind': 'GDP', 'kst': '2027-01-28 22:30'},
            {'kind': 'FOMC', 'kst': '2027-01-28 04:00'}, {'kind': 'BOK', 'date': '2027-01-14'}]
    mcases = [(full, []), ([e for e in full if e['kind'] != 'PCE'], ['PCE 2027-01', 'PCE 2027-02', 'PCE 2027-03']),
              ([e for e in full if e.get('kst') != '2027-02-15 22:30'], ['JOBS 2027-02', 'CPI 2027-02', 'PCE 2027-02']),
              ([e for e in full if e['kind'] not in ('GDP', 'BOK')], ['GDP 2027-01', 'BOK 앞으로 80일'])]
    for it, want in mcases:
        got = missing_macro(it, date(2027, 1, 5))
        if got != want: bad.append('missing_macro → %r (기대 %r)' % (got, want))
    # 실적일(EARN)
    W = {'track_from': '2026-12-19', 'items': [{'ticker': 'MU', 'name': '마이크론', 'months': [3, 6, 9, 12], 'ir': 'https://x'},
                                               {'ticker': 'ANT', 'name': '앤트로픽', 'months': None, 'ir': None}]}
    E = {'kind': 'EARN', 'date': '2027-03-18', 'when': 'amc', 'ticker': 'MU', 'title': 't', 'src': 'https://x', 'added': '2027-03-01'}
    ecases = [([E], 0), ([dict(E, ticker='NVDA')], 1), ([dict(E, when='pm')], 1), ([dict(E, added='3/1')], 1)]
    bad += ['EARN 검사 %r 기대 %d' % (it, n) for it, n in ecases if (len(check_extra({'earn_watch': W, 'items': it})) > 0) != (n > 0)]
    if not check_extra({'earn_watch': {'items': [W['items'][0], W['items'][0]]}, 'items': [E]}): bad.append('earn_watch 겹침을 못 잡음')
    rcases = [  # (오늘, 줄, 확인할, 누락, 늦음 수, 권고)
        ('2027-02-10', [], ['MU', 'ANT(발표 달 모름)'], [], 0, False),   # 다음 달이 3월 → 확인할. 12월은 track_from(12/19) 앞이라 누락으로 안 셈               # 다음 달이 3월 → 확인할
        ('2027-02-10', [E], ['ANT(발표 달 모름)'], [], 0, False),                    # 3월 줄이 있으면 빠짐
        ('2027-05-02', [], ['MU', 'ANT(발표 달 모름)'], ['MU 3월'], 0, True),                                # 3~4월에 줄 없음 → 누락 의심, 권고
        ('2027-05-02', [E], ['MU', 'ANT(발표 달 모름)'], [], 0, False),                                      # 3/18 에 17일 전 넣음 → 정상
        ('2027-03-20', [dict(E, added='2027-03-17')], ['ANT(발표 달 모름)'], [], 1, False),           # 1일 전 → 늦음 1건, 권고 아님
        ('2027-03-20', [dict(E, added='2027-03-17'), dict(E, date='2027-03-19', added='2027-03-19')], ['ANT(발표 달 모름)'], [], 2, True),
        ('2027-04-03', [], ['MU', 'ANT(발표 달 모름)'], [], 0, False),             # 3월 발표 달이 지났어도 4월에는 아직 확인 대상(누락은 5월부터)
        ('2027-04-03', [dict(E, added='2027-03-25')], ['ANT(발표 달 모름)'], ['MU 2027-03-18(발표 뒤 넣음)'], 0, True)]
    for td, it, want_todo, want_miss, n_late, reco in rcases:
        got = earn_report({'earn_watch': W, 'items': it}, date.fromisoformat(td))
        exp = (want_todo, want_miss, n_late, reco)
        if (got[0], got[1], len(got[2]), got[3]) != exp: bad.append('earn_report %s %r → %r (기대 %r)' % (td, it, (got[0], got[1], len(got[2]), got[3]), exp))
    g = earn_report({'earn_watch': W, 'items': []}, date(2026, 12, 20))
    if g[1] or g[3] or 'MU' not in g[0]: bad.append('earn_report track_from 앞 → %r' % (g,))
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
    print('빠진 주요 일정: ' + (', '.join(missing_macro(doc['items'], date.today())) or '없음'))
    if date.fromisoformat(last) < date.today() + timedelta(days=60):
        print('경고 — 마지막 일정이 60일 안이다. 다음 해 FOMC, 금통위, CPI, 고용, PCE, GDP 일정을 채울 것')
    if xdoc is not None:
        xs = xdoc['items']; xl = max(e.get('end') or e['date'] for e in xs)
        print('%s: %d건(날짜 미확인 %d건), 마지막 %s. 주간 대조 대상 아님(실적 EARN 제외)' % (XFN, len(xs), sum(1 for e in xs if e.get('unverified')), xl))
        if date.fromisoformat(xl) < date.today() + timedelta(days=60):
            print('경고 — %s 마지막 일정이 60일 안이다. 다음 해 일본은행, MSCI, 행사 일정을 채울 것' % XFN)
        if xdoc.get('earn_watch'):
            todo, missed, late, reco = earn_report(xdoc, date.today())
            print('확인할 실적일: ' + (', '.join(todo) if todo else '없음'))
            print('누락 의심: %s · 늦은 반영(발표 %d일 전 안): %s' % (', '.join(missed) or '없음', LATE_DAYS, ', '.join(late) or '없음'))
            if reco: print('권고 — 최근 %d일 실적일 누락 의심 %d건, 늦은 반영 %d건. Finnhub 전환(스펙 docs/specs/2026-12-14-us-earnings.md 부록 B)을 계획 번호로 올릴 것' % (RECO_DAYS, len(missed), len(late)))
    return 0

if __name__ == '__main__':
    sys.exit(main())
