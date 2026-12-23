import { NEW } from '../../lab'
import { cn } from '../../lib/cn'

// 차트 크게 보기 단추(2026-11-27). 사진 스크립트(uishots.py)가 이 이름(aria-label)으로 누른다
/** tight: 옆 글자가 길면 408px 아래에서 그림만 남긴다(이름은 aria-label 이 읽힌다) */
export function ZoomButton({ onClick, tight }: { onClick: () => void; tight?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-label="차트 크게 보기"
      className={cn('-my-2 inline-flex shrink-0 items-center gap-1 rounded-sm px-2 text-caption1 font-bold text-fg-2 hover:text-fg', NEW ? 'min-h-touch' : 'min-h-10')}>
      {NEW && tight ? <span className="max-[25.5rem]:hidden">크게 보기</span> : '크게 보기'}
      <svg aria-hidden width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M7 1.5h3.5V5M5 10.5H1.5V7M10.5 1.5 7 5M1.5 10.5 5 7" /></svg>
    </button>
  )
}
