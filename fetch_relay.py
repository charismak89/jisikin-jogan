#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""fetch_relay.py — 중계기(토스 Open API)에서 직전 영업일 국내 시세·수급과 미국 종가를 받아 relay.json 에 둔다

루틴 턴 0 에서 fetch_perp.py 와 같이 돌린다. LLM 이 아니라 이 스크립트가 받는다. 회차 토큰을 쓰지 않는다.
score.py·render.py 는 fill.json 을 읽은 뒤 merge_into() 로 relay.json 값을 합친다. 그래서 회차가 fill.json 에
값을 옮겨 적지 않아도 빈칸이 채워지고, 회차가 적은 값과 다르면 경고가 나온다(2026-10-21 도입).

  python3 fetch_relay.py                    relay.json 을 쓴다 (실패해도 종료 코드 0 — 발행을 막지 않는다)
  python3 fetch_relay.py --date 2026-10-21  발행일 지정 (기본 오늘 KST). 직전 영업일은 holidays.json 으로 정한다
  python3 fetch_relay.py --print            relay.json 을 쓰지 않고 출력만

환경 변수 JJ_RELAY_URL · JJ_RELAY_TOKEN(루틴 키). 키는 헤더로만 보내고 파일·출력에 남기지 않는다.

합치는 규칙 (merge_into)
  - fill 값이 비어 있으면 중계기 값으로 채운다.
  - 둘 다 있고 다르면: 국내 종목 종가·시가(KRX 1분봉, complete)·코스피·코스닥 지수·수급(18시 뒤 확정치)은 중계기 값을 쓴다.
    미국 종가·환율은 회차 값을 둔다. 어느 쪽이든 경고로 알린다.
  - relay.json 의 issue_date 가 fill 과 다르면(어제 파일) 쓰지 않는다.
  - 야간선물(2026-11-27): 중계기 /v1/night(한국투자증권)의 직전 영업일 밤 세션 마감값을 K200N(close, pct_screen, asof)과
    K200F(주간선물 종가 = 등락률 기준)로 넣는다. 회차 값과 다르면 중계기 값을 쓴다(11/27 손물과 728.00, +0.17%, 726.75 로 같았다).
    세션이 직전 영업일이 아니거나(연휴) 아직 안 끝났으면 넣지 않고 회차가 sonmul 로 받는다.
"""
import io, json, os, sys, urllib.request
from datetime import datetime, timedelta, timezone, date

KST = timezone(timedelta(hours=9))
HERE = os.path.dirname(os.path.abspath(__file__)) or '.'
OUT = 'relay.json'
KR = ['005930', '000660', '0167A0', '442580']
US = ['NVDA', 'MU', 'EWY', 'SKHY']
REF = ['TSM', 'DRAM', 'ANT']   # 참고 시세(2026-11-27): 회차가 받거나 해설을 쓰지 않는다. 중계기 일봉 마지막 두 개로 종가와 등락률을 낸다
OPEN_KEYS = ['KOSPI', '005930', '000660']   # 채점에 쓰는 시가
NIGHT_KEYS = ('K200N', 'K200F')            # 야간선물, 주간선물 종가(한국투자증권 /v1/night)
FLOW_KEYS = ['foreign', 'inst', 'retail', 'other']

def prev_business_day(d):
    from render import holiday_of
    x = d - timedelta(days=1)
    while holiday_of(x): x -= timedelta(days=1)
    return x

def get(base, key, path, timeout=60):
    req = urllib.request.Request(base.rstrip('/') + path, headers={'X-Relay-Key': key, 'Accept': 'application/json'})
    return json.load(urllib.request.urlopen(req, timeout=timeout))

def normalize(daily, cal, issue, p):
    """중계기 응답 → fill.json 과 같은 이름의 값. 못 받은 항목은 넣지 않는다."""
    out = {'schema': 1, 'ok': True, 'issue_date': issue.isoformat(), 'date': p.isoformat(),
           'fetched_at': datetime.now(KST).strftime('%Y-%m-%dT%H:%M:%S+09:00'), 'prices': {}, 'errors': list(daily.get('errors') or [])}
    P = out['prices']
    for k in ('KOSPI', 'KOSDAQ'):
        c = (daily.get('index') or {}).get(k)
        if c and c.get('close') is not None:
            P[k] = {'close': c['close'], 'open': c.get('open'), 'open_date': p.isoformat(), 'high': c.get('high'), 'low': c.get('low'), 'src': 'toss-index'}
    bad = hours_mismatch(daily.get('hours'), p)
    if bad:   # 옛 VM 코드이거나 토스 달력을 못 받아 09:00~15:30 봉으로 뽑았다 — 종목 종가가 장중 값이다(2026-11-19 수능일)
        out['errors'].append('국내 종목 시가, 종가 뺌 — %s. 종목 종가는 웹(RUNBOOK 2단계 기존 경로)에서 받는다' % bad)
    for k in ([] if bad else KR):
        c = (daily.get('kr') or {}).get(k)
        if c and c.get('close') is not None:
            P[k] = {'close': c['close'], 'open': c.get('open'), 'open_date': p.isoformat(), 'high': c.get('high'), 'low': c.get('low'),
                    'src': c.get('src'), 'complete': c.get('complete')}
    for k in US:   # 발행일 전날까지의 마지막 미국 거래일 봉
        rows = [r for r in (daily.get('us') or {}).get(k) or [] if str(r.get('date', ''))[:10] < issue.isoformat()]
        if rows:
            r = max(rows, key=lambda r: r['date'])
            P[k] = {'close': r['close'], 'date': r['date'][:10], 'src': 'toss-1d'}
    for k in REF:   # 참고 시세 — 마지막 봉과 그 앞 봉. 미국 휴장 뒤에는 마지막 봉이 휴장 전날이라 date 를 같이 둔다
        rows = sorted((r for r in (daily.get('us') or {}).get(k) or [] if str(r.get('date', ''))[:10] < issue.isoformat()), key=lambda r: r['date'])
        if rows:
            last = rows[-1]
            prev = rows[-2]['close'] if len(rows) > 1 else None
            out.setdefault('ref', {})[k] = {'close': last['close'], 'date': last['date'][:10], 'prev_close': prev,
                                            'pct': round((last['close'] / prev - 1) * 100, 2) if prev else None, 'src': 'toss-1d'}
    fc = daily.get('fx_close')
    if fc and fc.get('mid'):
        P['USDKRW'] = {'close': fc['mid'], 'asof': (fc.get('from') or '')[:16], 'src': 'toss-fx-1530', 'approx': True}
    f = daily.get('flow')
    if f and str(daily.get('date')) == p.isoformat():
        upd = str(f.get('updatedAt') or '')
        final = upd[:10] > p.isoformat() or (upd[:10] == p.isoformat() and upd[11:13] >= '18')   # 18시 뒤 갱신이면 확정치
        out['flow'] = dict({k: f.get(k) for k in FLOW_KEYS}, updatedAt=upd, final=final)
    if daily.get('stock_flow'): out['stock_flow'] = daily['stock_flow']
    if daily.get('hours'): out['hours'] = daily['hours']
    if cal: out['calendar'] = cal
    return out

def hours_mismatch(h, d):
    """중계기가 d 의 종목 시가, 종가를 뽑은 정규장 시각(h, /v1/daily hours)이 market_hours.json 과 다르면 사유, 같으면 None.
    market_hours.json 이 평소 시간(09:00~15:30)인 날은 h 가 없어도(옛 VM 코드) None 이다."""
    from render import session_of
    s = session_of(d)
    if not s['changed'] and not h: return None
    got = (h.get('open'), h.get('close')) if h else None
    if got == (s['open_hm'], s['close_hm']): return None
    return '%s 정규장이 market_hours.json 은 %s~%s 인데 중계기는 %s' % (
        d.isoformat(), s['open_hm'], s['close_hm'], ('%s~%s(%s)' % (got[0], got[1], h.get('src'))) if got else '장 시간 없음(VM 갱신 전 코드)')

def calendar_notes(rel, issue):
    """토스 장 달력과 holidays.json, market_hours.json 이 다르면 알린다. 미국 휴장 여부도 적는다."""
    from render import holiday_of, session_of
    cal, notes = rel.get('calendar') or {}, list(rel.get('hours_notes') or [])
    for k in ([] if 'hours_notes' in rel else ('today', 'nextBusinessDay')):   # 오늘 회차는 fetch() 의 자동 기록 줄을 쓴다. 지난 날짜(--date)만 여기서 대조한다
        day = (cal.get('kr') or {}).get(k) or {}
        if not day.get('open') or not day.get('date'): continue
        try: dd = date.fromisoformat(day['date'])
        except ValueError: continue
        s, h = session_of(dd), day.get('hours')
        if 'hours' not in day: continue   # VM 이 옛 코드 — 시각을 안 준다
        got = (h.get('open'), h.get('close')) if h else None
        if got and got != (s['open_hm'], s['close_hm']):
            notes.append('장 시간 불일치 — %s 토스 달력 정규장 %s~%s, market_hours.json %s~%s. 관리 세션이 한국거래소 공지로 확인해 market_hours.json 을 고칠 것' % (
                dd, got[0], got[1], s['open_hm'], s['close_hm']))
        elif s['changed'] and not got:
            notes.append('장 시간 — %s 정규장 %s~%s(%s). 토스 달력은 시각을 주지 않아 대조 못 함' % (dd, s['open_hm'], s['close_hm'], s['why'] or 'market_hours.json'))
        elif s['changed']:
            notes.append('장 시간 — %s 정규장 %s~%s(%s, 토스 달력 일치)' % (dd, s['open_hm'], s['close_hm'], s['why'] or 'market_hours.json'))
    kr = (cal.get('kr') or {}).get('today') or {}
    if kr.get('date') == issue.isoformat() and 'hours_notes' not in rel:   # 오늘 회차는 자동 기록 줄(hours_notes)이 휴장일 불일치도 낸다. 자동 기록이 가드로 건너뛰면 그 경고 줄이 대신 나간다
        hol = holiday_of(issue)
        if kr.get('open') is False and not hol: notes.append('토스 달력은 오늘(%s) 국내 휴장인데 holidays.json 에 없음 — 확인 후 holidays.json 에 추가' % issue)
        if kr.get('open') and hol: notes.append('holidays.json 은 오늘 휴장(%s)인데 토스 달력은 개장 — holidays.json 확인' % hol)
    # 발행일 아침에 끝난 미국장 = 발행일 전날(주말이면 금요일). 토스 달력의 직전 영업일이 그보다 이르면 그날 미국 휴장
    exp = issue - timedelta(days=1)
    while exp.weekday() >= 5: exp -= timedelta(days=1)
    pb = ((cal.get('us') or {}).get('previousBusinessDay') or {}).get('date')
    if pb and pb < exp.isoformat(): notes.append('미국 %s 휴장(토스 달력) — 미국 종가는 %s 값이 그대로다. render.py 가 EWY·ADR 시사 갭을 뺀다' % (exp, pb))
    return notes

def night(nt, p):
    """/v1/night 응답 → (prices 조각, 못 넣은 이유). 직전 영업일 p 저녁에 시작한 세션이 끝났을 때만 쓴다"""
    if not isinstance(nt, dict): return {}, '응답 없음'
    s = str(nt.get('session') or '')
    if s > p.isoformat(): return {}, '세션 %s 가 이미 다음 밤(늦은 재실행) — sonmul 도 새 세션이니 prekospi 지난 밤 기록으로 받는다' % s
    if s != p.isoformat(): return {}, '세션 %s 가 직전 영업일 %s 밤이 아님(연휴 뒤면 정상)' % (s, p.isoformat())
    if nt.get('state') != 'closed': return {}, '세션이 아직 %s' % nt.get('state')
    if not nt.get('bars'): return {}, '그 밤 체결 기록 없음(첫 체결 전 값)'
    # 마지막 수신이 마감(다음 날 06:00) 무렵이어야 한다 — 새벽에 끊겨 멈춘 값을 마감값으로 쓰지 않는다(2026-11-27 routine-reviewer).
    # 중계기 error 는 '마지막 시도'의 실패라 06:04 에 한 번 실패해도 낮 내내 남는다. 그래서 error 대신 이 시각으로 거른다
    end = p + timedelta(days=1)   # 금요일 밤 세션은 토 06:00 에 끝난다(월요일 회차 asof 도 토요일)
    try: at = datetime.fromtimestamp(int(nt.get('asof')) / 1000, KST)
    except (TypeError, ValueError): return {}, '마지막 수신 시각 없음'
    if at < datetime(end.year, end.month, end.day, 5, 55, tzinfo=KST):
        return {}, '마지막 수신이 %s — 마감 전에 끊긴 값' % at.strftime('%m/%d %H:%M')
    last, base = _num(nt.get('last')), _num(nt.get('base'))
    if not (last and base): return {}, '마감값 또는 주간 종가 없음'
    return {'K200N': {'close': last, 'pct_screen': round((last / base - 1) * 100, 2), 'asof': '%d/%d 06:00' % (end.month, end.day),
                      'src': 'kis-night', 'code': nt.get('code'), 'name': nt.get('name')},
            'K200F': {'close': base, 'src': 'kis-day'}}, None

def fetch(issue):
    base, key = os.environ.get('JJ_RELAY_URL', '').strip(), os.environ.get('JJ_RELAY_TOKEN', '').strip()
    if not (base and key):
        return {'schema': 1, 'ok': False, 'issue_date': issue.isoformat(), 'date': prev_business_day(issue).isoformat(), 'reason': 'JJ_RELAY_URL/JJ_RELAY_TOKEN 없음'}
    try: cal = get(base, key, '/v1/calendar?date=%s' % issue.isoformat(), timeout=20)
    except Exception: cal = None   # VM 이 옛 코드면 404. 달력 대조만 건너뛴다
    notes = None
    if cal and issue == datetime.now(KST).date():   # 휴장일, 장 시간 자동 기록을 직전 영업일 계산과 normalize(hours_mismatch) 전에 — 파일에 먼저 들어가야 한다
        try:
            from render import sync_market_hours
            notes = sync_market_hours(issue, cal)
        except Exception as e:
            notes = ['장 시간 자동 기록 실패 — %s' % str(e)[:80]]
    p = prev_business_day(issue)
    try:
        daily = get(base, key, '/v1/daily?date=%s&us_until=%s' % (p.isoformat(), issue.isoformat()))
    except Exception as e:
        fail = {'schema': 1, 'ok': False, 'issue_date': issue.isoformat(), 'date': p.isoformat(), 'reason': '중계기 /v1/daily 실패 — %s' % str(e)[:120]}
        if notes: fail['hours_notes'] = notes   # 자동 기록은 이미 파일에 들어갔다 — 실패해도 알린다
        return fail
    rel = normalize(daily, cal, issue, p)
    if notes is not None: rel['hours_notes'] = notes
    try: nt = get(base, key, '/v1/night', timeout=15)
    except Exception as e: nt = None; rel['night_reason'] = '중계기 /v1/night 실패 — %s' % str(e)[:80]
    if nt is not None:
        add, why = night(nt, p)
        rel['prices'].update(add)
        if why: rel['night_reason'] = why
    return rel

def sg(v):
    return '—' if v is None else '{:+,.0f}'.format(v)

def fmt(v, dec=2):
    if v is None: return '—'
    return '{:,.0f}'.format(v) if dec == 0 else '{:,.{d}f}'.format(v, d=dec)

def ref_text(k, r, issue):
    """참고 시세 한 종목 → 'TSM 297.13 +1.22%(11/26)'. 마지막 봉이 직전 미국 거래일보다 이르면(미국 휴장) 등락률 대신 'M/D 종가' — render.py 와 같은 판단"""
    exp = issue - timedelta(days=1)
    while exp.weekday() >= 5: exp -= timedelta(days=1)
    d = str(r.get('date') or '')
    try: dd = date.fromisoformat(d[:10]); lab = '%d/%d' % (dd.month, dd.day)
    except ValueError: lab = d or '?'
    if d < exp.isoformat() or r.get('pct') is None: return '%s %s(%s 종가, 등락률 없음)' % (k, fmt(r.get('close')), lab)
    return '%s %s %+.2f%%(%s)' % (k, fmt(r.get('close')), r['pct'], lab)

def report(rel):
    if not rel.get('ok'):
        print('중계기 실패 — %s. RUNBOOK 2단계 기존 경로(웹)로 받는다' % rel.get('reason'))
        for n in rel.get('hours_notes') or []: print('  달력 ' + n)
        return
    P, d = rel['prices'], rel['date']
    print('중계기 OK — %s 기준 (발행 %s)' % (d, rel['issue_date']))
    ix = ['%s 종가 %s 시가 %s' % (k, fmt(P[k]['close']), fmt(P[k].get('open'))) + ((' 고가 %s 저가 %s' % (fmt(P[k]['high']), fmt(P[k]['low']))) if P[k].get('high') is not None and P[k].get('low') is not None else '')
          for k in ('KOSPI', 'KOSDAQ') if k in P]   # 2026-12-22 고가, 저가는 가격 줄(ladder) 후보(RUNBOOK 4절)
    print('  지수 ' + ' · '.join(ix) if ix else '  지수 없음')
    kr = ['%s %s%s' % (k, fmt(P[k]['close'], 0), (' (시가 %s)' % fmt(P[k]['open'], 0)) if k in OPEN_KEYS else '') +
          ('' if P[k].get('complete') is not False else '*') for k in KR if k in P]
    print('  국내(KRX 1분봉) ' + ' · '.join(kr) + ('  * complete=false — 시가·종가 봉이 비었던 종목' if any(P[k].get('complete') is False for k in KR if k in P) else ''))
    us = ['%s %s' % (k, fmt(P[k]['close'])) for k in US if k in P]
    if us: print('  미국(%s) ' % P[[k for k in US if k in P][0]]['date'] + ' · '.join(us) +
                 '  — 대조용. 1순위는 stockanalysis 정규장 종가(토스 일봉 종가는 공식 종가와 소수점 차이가 난다 — 10/21 NVDA 221.86 vs 221.97)')
    rf = rel.get('ref') or {}
    if rf: print('  참고 시세 ' + ', '.join(ref_text(k, rf[k], date.fromisoformat(rel['issue_date'])) for k in REF if k in rf) +
                 '  — 화면에 자동으로 들어간다. 회차가 받거나 해설을 쓰지 않는다. 본문에 인용할 때만 이 숫자를 쓴다')
    if 'USDKRW' in P: print('  환율 %s (%s 매매기준율 — 서울 종가 근사, 웹 종가가 있으면 그쪽)' % (fmt(P['USDKRW']['close']), P['USDKRW']['asof'][11:16] or '15:30'))
    f = rel.get('flow')
    if f: print('  수급(억원) 외국인 %s · 기관 %s · 개인 %s · 기타법인 %s — %s %s' % (
        *[sg(f.get(k)) for k in FLOW_KEYS], '확정' if f.get('final') else '잠정', f.get('updatedAt', '')[5:16]))
    sf = rel.get('stock_flow') or {}
    for k, v in sorted(sf.items()):
        print('  %s 순매수(주) 외국인 %s · 기관 %s · 개인 %s' % (k, *[sg(v.get(x)) for x in ('foreign', 'inst', 'retail')]))
    for n in calendar_notes(rel, date.fromisoformat(rel['issue_date'])): print('  달력 ' + n)
    n = P.get('K200N')
    if n:
        print('  야간선물(한국투자증권) %s %+.2f%% (%s 마감, 주간선물 종가 %s) — 종가, 등락률, 기준 시각은 fill.json 에 자동으로 들어간다(해설 cm 은 회차가 쓴다). sonmul 은 열지 않는다. 야간선물 게이트 경고가 나면 sonmul 과 대조해 다르면 고치지 말고 HOLD' % (
            fmt(n['close']), n['pct_screen'], n['asof'], fmt(P['K200F']['close'])))
    else:
        print('  야간선물 못 받음 — %s. RUNBOOK 2단계 sonmul 로 받는다' % rel.get('night_reason', '알 수 없음'))
    for e in rel.get('errors') or []:
        ref_err = str(e).split(' ')[0] in REF
        print('  일부 실패 — %s%s' % (e, '  (참고 시세 — 웹에서 받지 않는다. 9단계 못 구한 데이터에 옮기기만 한다)' if ref_err else ''))
    print('  → 국내 종가·시가·지수·수급은 1순위로 fill.json 에 쓴다. 미국 종가·환율은 웹 값이 1순위이고 못 구했을 때만 이 값을 쓴다(참고 시세 TSM, DRAM, ANT 는 제외 — 중계기 값만 쓴다). 빈칸은 score.py·render.py 가 채운다.')

def covered(rel):
    """중계기가 이번에 받은 필드 (datalog 의 필드 이름)"""
    if not rel.get('ok'): return set()
    out = set()
    for k, r in (rel.get('prices') or {}).items():
        out.add('prices.%s.close' % k)
        if k in OPEN_KEYS and r.get('open') is not None: out.add('prices.%s.open' % k)
    out |= {'flow.%s' % k for k in FLOW_KEYS if (rel.get('flow') or {}).get(k) is not None}
    return out

# ---------- 합치기 (score.py·render.py 가 부른다) ----------
def load(path=OUT):
    try: return json.load(io.open(path, encoding='utf-8'))
    except Exception: return None

def _num(v):
    try: return None if v is None or isinstance(v, bool) else float(str(v).replace(',', ''))
    except Exception: return None

def merge_into(fill, rel=None):
    """fill(dict)을 제자리에서 보완. 반환 (상태, 채운 항목, 다른 항목). 상태 = ok | absent | fail | stale"""
    rel = load() if rel is None else rel
    if not rel: return 'absent', [], []
    if not rel.get('ok'): return 'fail', [], []
    if str(rel.get('issue_date')) != str(fill.get('issue_date')): return 'stale', [], []
    filled, diff = [], []
    prices = fill.setdefault('prices', {})
    for k, r in (rel.get('prices') or {}).items():
        p = prices.setdefault(k, {})
        official = (k in ('KOSPI', 'KOSDAQ')) or (k in KR and r.get('complete') is not False) or k in NIGHT_KEYS
        fields = ['close'] + (['open', 'open_date'] if k in OPEN_KEYS and r.get('open') is not None else []) + (['pct_screen', 'asof'] if k == 'K200N' else [])
        for fld in fields:
            rv = r.get(fld)
            if rv is None: continue
            fv = p.get(fld) if fld in ('open_date', 'asof') else _num(p.get(fld))
            if fv in (None, ''):
                p[fld] = rv; filled.append('prices.%s.%s' % (k, fld))
                if fld == 'open' and not p.get('open_date'): p['open_date'] = r.get('open_date'); filled.append('prices.%s.open_date' % k)
                if k == 'USDKRW' and fld == 'close': p.setdefault('asof', 'toss %s' % r.get('asof', '')[11:16])
            elif fld in ('open_date', 'asof'):
                if fv != rv and official: diff.append('prices.%s.%s 회차 %s / 중계기 %s → 중계기' % (k, fld, fv, rv)); p[fld] = rv
            elif fld == 'pct_screen':
                if abs(fv - rv) >= 0.05: diff.append('prices.%s.pct_screen 회차 %+.2f / 중계기 %+.2f → 중계기' % (k, fv, rv)); p[fld] = rv
            elif abs(fv - rv) > max(abs(rv) * 0.0005, 0.005):
                use = official and k != 'USDKRW'
                diff.append('prices.%s.%s 회차 %s / 중계기 %s → %s' % (k, fld, fv, rv, '중계기' if use else '회차 값 유지'))
                if use: p[fld] = rv
    if rel.get('ref') and not fill.get('ref'): fill['ref'] = rel['ref']   # 참고 시세는 중계기 값만 쓴다
    f = rel.get('flow')
    if f:
        fl = fill.setdefault('flow', {})
        for k in FLOW_KEYS:
            rv, fv = f.get(k), _num(fl.get(k))
            if rv is None: continue
            if fv is None: fl[k] = rv; filled.append('flow.%s' % k)
            elif abs(fv - rv) > max(abs(rv) * 0.05, 300) and f.get('final'):
                diff.append('flow.%s 회차 %s / 중계기 %s(KRX 확정) → 중계기' % (k, sg(fv), sg(rv))); fl[k] = rv
    return 'ok', filled, diff

def main():
    issue = date.fromisoformat(sys.argv[sys.argv.index('--date') + 1]) if '--date' in sys.argv else datetime.now(KST).date()
    rel = fetch(issue)
    report(rel)
    try:
        from datacheck import streak_lines
        for line in streak_lines(covered(rel)): print(line)
    except Exception:
        pass
    if '--print' not in sys.argv:
        io.open(OUT, 'w', encoding='utf-8', newline='\n').write(json.dumps(rel, ensure_ascii=False, indent=1) + '\n')
    return 0

if __name__ == '__main__':
    sys.exit(main())
