#!/usr/bin/env python3
"""next_holidays.py — 다가오는 평일 휴장일을 찍는다(2026-12-11, 미니앱 아침 알림 운영용).
콘솔 정기 발송은 요일만 고를 수 있어 휴장 평일에도 나간다. 이 목록을 보고 휴장 전날 캠페인을 멈추거나 종료일을 그 전날로 둔다.
  python3 scripts/next_holidays.py        다음 5개
  python3 scripts/next_holidays.py 10     다음 10개
원본은 holidays.json(회차가 자동으로 채운다). 저장소 파일을 바꾸지 않는다."""
import datetime as dt, json, os, sys

n = int(sys.argv[1]) if len(sys.argv) > 1 else 5
h = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'holidays.json'), encoding='utf-8'))
today = dt.date.today().isoformat()
days = [k for k in sorted(h) if k[:1].isdigit() and k >= today and dt.date.fromisoformat(k).weekday() < 5][:n]
print('다음 평일 휴장일: ' + (', '.join(days) if days else '없음(holidays.json 에 앞날 기록 없음)'))
