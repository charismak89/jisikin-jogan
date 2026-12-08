"""Stop hook: 그 턴의 마지막 답이 영어면 한 번만 막고 한국어로 다시 쓰게 한다.
근거: 코인 집사 2026-10-21 세션에서 PR 알림으로 깨어난 턴 등 마지막 답 4개가 영어였고, 사용자가 정정했다(coin-butler docs/harness-lessons.md). 2026-12-08 이 저장소로 옮김.
- 코드 블록, 인라인 코드, URL 은 빼고 센다. 영문 글자 60자 초과이고 한글 비율 0.3 미만이면 영어로 본다
- 이미 한 번 막은 뒤(stop_hook_active)는 통과. 어떤 오류든 통과(exit 0). 예약 루틴에서도 최대 한 번만 막는다
"""
import json
import re
import sys

MIN_LATIN = 60
MAX_HANGUL_RATIO = 0.3
REASON = ("마지막 답이 영어다. 사용자가 영어를 요청한 경우가 아니면 같은 내용을 한국어로 다시 써라. "
          "이후 도구 사이 진행 메모도 한국어로 쓴다.")


def _prose(text):
    text = re.sub(r"```.*?```", " ", text, flags=re.S)
    text = re.sub(r"`[^`]*`", " ", text)
    return re.sub(r"https?://\S+", " ", text)


def is_english(text):
    s = _prose(text or "")
    hangul = len(re.findall(r"[가-힣]", s))
    latin = len(re.findall(r"[A-Za-z]", s))
    return latin > MIN_LATIN and hangul / (hangul + latin) < MAX_HANGUL_RATIO


def last_reply(path):
    """transcript(JSONL)에서 마지막 사람 메시지나 도구 결과 뒤에 나온 답 글자만 모은다."""
    texts = []
    with open(path, encoding="utf-8") as f:
        for line in f:
            try:
                d = json.loads(line)
            except ValueError:
                continue
            m = d.get("message")
            if not isinstance(m, dict):
                continue
            if d.get("type") == "user":
                texts = []
            elif d.get("type") == "assistant" and isinstance(m.get("content"), list):
                texts += [x.get("text", "") for x in m["content"] if isinstance(x, dict) and x.get("type") == "text"]
    return "\n".join(texts)


def decide(payload):
    if payload.get("stop_hook_active"):
        return None
    text = payload.get("last_assistant_message")
    if not isinstance(text, str):
        text = last_reply(payload["transcript_path"])
    return {"decision": "block", "reason": REASON} if is_english(text) else None


def main():
    try:
        out = decide(json.load(sys.stdin))
        if out:
            print(json.dumps(out, ensure_ascii=False))
    except Exception:
        pass  # 훅 오류로 세션과 루틴을 멈추지 않는다
    return 0


if __name__ == "__main__":
    sys.exit(main())
