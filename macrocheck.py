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
"""
import io, json, re, sys
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

FN = 'macro_events.json'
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
    print('MACROCHECK TEST ' + ('PASS' if not bad else 'FAIL — ' + '; '.join(bad)))
    return 1 if bad else 0

def main():
    a = sys.argv[1:]
    if '--test' in a: return selftest()
    doc = json.load(io.open(FN, encoding='utf-8'))
    if '--write' in a: write(doc)
    bad = check(doc)
    if bad:
        print('MACROCHECK FAIL — ' + '; '.join(bad[:10])); return 1
    last = max(kst_day(e) for e in doc['items'])
    print('MACROCHECK PASS — %d건, 마지막 %s' % (len(doc['items']), last))
    t0, t1 = date.today().isoformat(), (date.today() + timedelta(days=28)).isoformat()
    soon = [e for e in doc['items'] if t0 <= kst_day(e) <= t1]
    print('앞으로 28일: ' + ('없음' if not soon else '; '.join('%s %s %s(공식 %s)' % (e.get('kst') or e.get('date'), e['kind'], e['title'], e.get('et') or e.get('date')) for e in soon)))
    if date.fromisoformat(last) < date.today() + timedelta(days=60):
        print('경고 — 마지막 일정이 60일 안이다. 다음 해 FOMC, 금통위, CPI, 고용 일정을 채울 것')
    return 0

if __name__ == '__main__':
    sys.exit(main())
