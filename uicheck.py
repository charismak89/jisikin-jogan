#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""uicheck.py — 화면 검사. 저장소를 GitHub Pages 와 같은 주소(/jisikin-jogan/)로 잠깐 띄우고 브라우저로 연다.

  python3 uicheck.py                     루트(v6), v6/, labs/(실험실), archive/(지난 회차 목록) 를 360, 390, 1440px 로,
                                         루트와 labs/ 는 휴대폰 첫 화면 412×689(DESIGN.md)도 본다
  python3 uicheck.py --out <폴더>        스크린샷을 둘 곳 (기본: 임시 폴더, 경로를 출력한다)
  python3 uicheck.py --path '#brief'     검사할 주소를 하나 더 (루트 기준, 여러 번 써도 된다)
  python3 uicheck.py --width 320        폭을 하나 더 (360, 390, 1440 에 더한다, 여러 번 써도 된다). 넘치면 넘친 요소를 적는다

결과: 화면마다 h1, 가로 넘침(px), 콘솔 오류, 저장소 파일 4xx·실패. 하나라도 있으면 종료 코드 1, 없으면 0,
      playwright 패키지가 없으면 한 번 깔고, 그래도 없으면 2. 글꼴(jsdelivr) 말고 외부 요청은 막는다 — 실시간 칸은 비어 보이는 게 정상이다.
      (중계기는 Pages 주소만 받아서 로컬에서 부르면 CORS 오류만 난다.)
web/ 을 고쳤으면 먼저 `cd web && npm run build`. 이 스크립트는 빌드하지 않고 커밋될 산출물(v6/, labs/, index.html)을 연다.
서버는 이 프로세스 안에서 돌고 끝나면 같이 닫힌다(pkill 이 필요 없다). 저장소 파일을 바꾸지 않는다.
"""
import functools, http.server, os, subprocess, sys, tempfile, threading
from urllib.parse import urlsplit

BASE = '/jisikin-jogan/'
PAGES = ['', 'v6/', 'labs/', 'archive/']   # v5/ 는 2026-10-22 삭제, labs/(실험실)는 2026-11-26 추가
WIDTHS = [(360, 800), (390, 844), (1440, 900)]  # 360: 좁은 안드로이드 폰. 2026-11-26 실험실이 360px 에서만 8px 넘쳤다
FOLD = (412, 689)  # KK 휴대폰 크롬의 첫 화면(DESIGN.md, 2026-12-23). 파란 단추가 탭바 위에 다 보이는지 적는다
FOLD_PAGES = ('', 'labs/')
CHROMIUM = '/opt/pw-browsers/chromium'  # 클라우드 세션에 깔린 브라우저. playwright install 로 받지 않는다
ALLOW = ('https://cdn.jsdelivr.net/',)  # Pretendard 글꼴. 글꼴이 바뀌면 줄바꿈·넘침이 달라져서 받는다

def args(name):
    return [sys.argv[i + 1] for i, a in enumerate(sys.argv[:-1]) if a == name]

class Handler(http.server.SimpleHTTPRequestHandler):
    # /jisikin-jogan/ 아래만 저장소 파일로 연결한다. Pages 와 같은 상대 경로(../style.css 등)를 그대로 시험하려고
    def translate_path(self, path):
        p = urlsplit(path).path
        if not p.startswith(BASE): return os.path.join(self.directory, '.uicheck-없음')  # 404
        return super().translate_path('/' + p[len(BASE):])
    def log_message(self, *a): pass

WIDE = '''() => { const W = document.documentElement.clientWidth, out = [];
  for (const el of document.body.querySelectorAll('*')) {
    const r = el.getBoundingClientRect(); if (r.right <= W + 0.5 || r.width === 0) continue;
    if ([...el.children].some((c) => c.getBoundingClientRect().right > W + 0.5)) continue;
    const cls = typeof el.className === 'string' ? el.className.trim().split(/\\s+/).slice(0, 4).join('.') : '';
    out.push(el.tagName.toLowerCase() + (cls ? '.' + cls : '') + ' 오른쪽 ' + Math.round(r.right) + 'px "' + (el.textContent || '').trim().slice(0, 20) + '"');
    if (out.length >= 5) break; }
  return out }'''

FOLD_JS = '''() => { const b = document.querySelector('button.h-14.bg-brand-btn'), n = document.querySelector('[data-part=nav]');
  return { cta: b && Math.round(b.getBoundingClientRect().bottom), nav: n && Math.round(n.getBoundingClientRect().top) } }'''

def check(page, url, w, h, out, origin, old=False):
    if old: page.add_init_script("localStorage.setItem('jj-design','old')")  # 이전 디자인(기한 없이 유지, 2026-12-23)
    con, bad, fail, blocked = [], [], [], [0]
    page.on('console', lambda m: m.type == 'error' and con.append(m))
    page.on('pageerror', lambda e: con.append(e))
    page.on('response', lambda r: r.url.startswith(origin) and r.status >= 400 and bad.append('%d %s' % (r.status, r.url[len(origin):])))
    page.on('requestfailed', lambda r: r.url.startswith(origin) and fail.append(r.url[len(origin):]))
    def route(r):
        if r.request.url.startswith((origin,) + ALLOW): return r.continue_()
        blocked[0] += 1; r.abort()
    page.route('**/*', route)
    page.set_viewport_size({'width': w, 'height': h})
    page.goto(url, wait_until='load')
    try: page.wait_for_load_state('networkidle', timeout=5000)
    except Exception: pass
    page.wait_for_timeout(500)
    h1 = page.evaluate("() => (document.querySelector('h1') || {}).innerText || ''").strip().replace('\n', ' ')
    over = page.evaluate('() => document.documentElement.scrollWidth - document.documentElement.clientWidth')
    # 막은 외부 요청의 'Failed to load resource' 는 오류로 치지 않는다
    errs = []
    for m in con:
        if isinstance(m, Exception): errs.append('pageerror: %s' % str(m)[:200]); continue
        src = (m.location or {}).get('url', '')
        if src and not src.startswith(origin) and 'Failed to load resource' in m.text: continue
        errs.append(m.text[:200])
    name = (url[len(origin) + len(BASE):] or 'root').strip('/#').replace('/', '_').replace('#', '_').replace('=', '-') or 'root'
    if old: name += '-old'
    shot = os.path.join(out, '%s-%d.png' % (name, w))
    page.screenshot(path=shot, full_page=True)
    problems = (['가로 넘침 %dpx' % over] if over > 0 else []) + errs + ['응답 ' + b for b in bad] + ['실패 ' + f for f in fail]
    if over > 0:  # 넘친 요소 중 가장 안쪽 것(자식이 안 넘치는 것) 몇 개를 적는다. 어디를 고칠지 바로 보이게
        for e in page.evaluate(WIDE): problems.append('넘친 요소 ' + e)
    print('%s %-14s %5dpx  h1=%r' % ('ok  ' if not problems else 'FAIL', (url[len(origin):] or '/') + (' 이전 디자인' if old else ''), w, h1[:40]))
    for p in problems: print('       - ' + p)
    if (w, h) == FOLD:  # 알리기만 한다. 줄이 많은 날은 넘칠 수 있어 실패로 치지 않는다(코인 집사 dash_shot.mjs 와 같다)
        f = page.evaluate(FOLD_JS)
        if f['cta'] is None or f['nav'] is None: print('       첫 화면 412×689: 파란 단추나 탭바를 못 찾음(클래스가 바뀌었으면 FOLD_JS 를 고친다)')
        else: print('       첫 화면 412×689: 파란 단추 아래 끝 %dpx, 탭바 위 끝 %dpx%s' % (f['cta'], f['nav'], ' (첫 화면 밖)' if f['cta'] > f['nav'] else ''))
    if blocked[0]: print('       (외부 요청 %d건 막음)' % blocked[0])
    return not problems

def main():
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        # 클라우드 세션은 파이썬 playwright 패키지만 없고 브라우저(CHROMIUM)는 있다. 한 번 깔고 다시 부른다.
        # #200, #201 이 "브라우저 없음"으로 uicheck 를 건너뛴 일이 계기다(2026-12-21 하네스 회고)
        print('playwright 가 없음 — %s -m pip install playwright 를 한 번 돌린다(playwright install 은 하지 않는다)' % sys.executable)
        try: subprocess.run([sys.executable, '-m', 'pip', 'install', '-q', 'playwright'], timeout=300)
        except subprocess.TimeoutExpired: print('pip 설치가 300초를 넘겨 멈췄다')
        import importlib; importlib.invalidate_caches()
        try:
            from playwright.sync_api import sync_playwright
        except ImportError:
            print('playwright 설치 실패 — 화면 검사를 못 했다. 네트워크(pypi.org)를 확인한다. %s 를 쓴다' % CHROMIUM); return 2
    root = subprocess.run(['git', 'rev-parse', '--show-toplevel'], capture_output=True, text=True).stdout.strip() or os.getcwd()
    out = (args('--out') or [tempfile.mkdtemp(prefix='uicheck-')])[0]
    os.makedirs(out, exist_ok=True)
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=root))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    origin = 'http://127.0.0.1:%d' % srv.server_address[1]
    ok = True
    try:
        with sync_playwright() as pw:
            b = pw.chromium.launch(**({'executable_path': CHROMIUM} if os.path.exists(CHROMIUM) else {}))
            for p, old in [(p, False) for p in PAGES + args('--path')] + [('', True)]:
                for w, h in WIDTHS + ([FOLD] if p in FOLD_PAGES and not old else []) + [(int(x), 800) for x in args('--width')]:
                    page = b.new_page()
                    try: ok = check(page, origin + BASE + p, w, h, out, origin, old) and ok
                    finally: page.close()
            b.close()
    finally:
        srv.shutdown(); srv.server_close()
    print('UICHECK %s · 스크린샷 %s' % ('PASS' if ok else 'FAIL', out))
    return 0 if ok else 1

if __name__ == '__main__':
    sys.exit(main())
