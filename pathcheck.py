#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""pathcheck.py — 회차가 커밋하는 파일 목록이 여러 곳에서 같은지 본다(2026-12-04, etf-butler 회고 교훈).

  python3 pathcheck.py        같으면 종료 코드 0, 다르면 1

대조하는 곳
  1. publish.py 의 PUBLISH_PATHS + archive/<발행일>.html  (실제로 git add 하는 목록, 기준)
  2. RUNBOOK.md 의 '발행 대상:' 줄의 백틱 항목            (회차가 읽는 절차)
  3. .gitignore                                          (1 의 파일은 무시되면 안 되고, fixtures 로 옮기는 원본 작업 파일은 무시돼야 한다)
네트워크를 쓰지 않는다. 파일을 바꾸지 않는다. CI(check / render)가 PR 마다 돌린다.
"""
import ast, io, os, re, subprocess, sys

ARCHIVE_DAY = 'archive/<발행일>.html'   # publish.py 가 발행일로 채워 넣는 항목

def publish_lists(src):
    """publish.py 를 실행하지 않고 PUBLISH_PATHS 와 fixtures 보관 쌍(원본 → fixtures/...)을 읽는다"""
    tree = ast.parse(src)
    paths, pairs = None, []
    for node in ast.walk(tree):
        if isinstance(node, ast.Assign) and any(isinstance(t, ast.Name) and t.id == 'PUBLISH_PATHS' for t in node.targets):
            paths = ast.literal_eval(node.value)
        if isinstance(node, ast.For) and isinstance(node.iter, ast.Tuple):
            try: v = ast.literal_eval(node.iter)
            except ValueError: continue
            if all(isinstance(p, tuple) and len(p) == 2 and str(p[1]).startswith('fixtures/') for p in v): pairs = list(v)
    return paths, pairs

def runbook_list(text):
    lines = [l for l in text.splitlines() if '발행 대상:' in l]
    if len(lines) != 1: return None, len(lines)
    return re.findall(r'`([^`]+)`', lines[0].split('발행 대상:', 1)[1].split('(', 1)[0]), 1

def ignored(path):
    r = subprocess.run(['git', 'check-ignore', '-q', '--no-index', path])
    return r.returncode == 0

def main():
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    errs = []
    paths, pairs = publish_lists(io.open('publish.py', encoding='utf-8').read())
    if not paths: print('[실패] publish.py 에서 PUBLISH_PATHS 를 찾지 못함'); return 1
    code = set(paths) | {ARCHIVE_DAY}

    rb, n = runbook_list(io.open('RUNBOOK.md', encoding='utf-8').read())
    if rb is None:
        errs.append("RUNBOOK.md 에 '발행 대상:' 줄이 %d개 — 정확히 1개여야 한다" % n)
    else:
        for p in sorted(code - set(rb)): errs.append('RUNBOOK.md 발행 대상에 없음: %s (publish.py 에는 있음)' % p)
        for p in sorted(set(rb) - code): errs.append('publish.py PUBLISH_PATHS 에 없음: %s (RUNBOOK.md 에는 있음)' % p)

    for p in sorted(code):
        if ignored(p.replace('<발행일>', '2026-01-02')): errs.append('.gitignore 가 발행 대상을 무시함: %s' % p)
    if not pairs: errs.append('publish.py 에서 fixtures 보관 쌍(원본 → fixtures/...)을 찾지 못함')
    for src, dst in pairs:
        if dst not in code: errs.append('fixtures 보관 대상이 PUBLISH_PATHS 에 없음: %s' % dst)
        if not ignored(src): errs.append('.gitignore 에 회차 작업 파일이 없음: %s (커밋되면 안 된다)' % src)

    if errs:
        for e in errs: print('[실패]', e)
        return 1
    print('발행 목록 일치 — publish.py, RUNBOOK.md, .gitignore (%d개, 작업 파일 %d개)' % (len(code), len(pairs)))
    return 0

if __name__ == '__main__':
    sys.exit(main())
