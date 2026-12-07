import * as React from 'react';
import { cn } from '../../lib/cn';

// 접기와 펼치기: 브라우저 기본 details 를 쓴다(키보드, 화면 읽기가 따로 손 없이 된다). 머리 줄은 44px, 펼치면 꺾쇠가 150ms 동안 돈다.
export function Disclosure({ summary, defaultOpen, className, children }: { summary: React.ReactNode; defaultOpen?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <details open={defaultOpen} className={cn('group', className)}>
      <summary className="flex min-h-touch cursor-pointer list-none items-center justify-between gap-2 text-label1 font-semibold text-fg-2 hover:text-fg [&::-webkit-details-marker]:hidden">
        <span>{summary}</span>
        <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 transition-transform duration-(--motion-moderate) ease-standard group-open:rotate-180">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="pb-2 pt-1 text-label1 text-fg-2 group-open:animate-fade-in">{children}</div>
    </details>
  );
}
