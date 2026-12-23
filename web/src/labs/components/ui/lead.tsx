import * as React from 'react';
import { cn } from '../../lib/cn';

// 탭 첫머리(새 디자인, 2026-12-23): 작은 제목, 큰 답 한 줄, 작은 설명. 카드 없이 배경 위에 바로 놓는다.
// 첫 탭(Today.tsx)의 답과 같은 글자 크기와 자리다. 배경 위 칩의 색은 tone.css 의 [data-part='lead'] 가 맞춘다.
export function Lead({ label, aside, big, sub, muted, className, children }: { label: React.ReactNode; aside?: React.ReactNode; big?: React.ReactNode; sub?: React.ReactNode; /** 아직 답이 없을 때(받는 중, 실패) */ muted?: boolean; className?: string; children?: React.ReactNode }) {
  return (
    <div data-part="lead" className={cn('pb-5', className)}>
      <div className="flex min-h-touch items-center justify-between gap-2">
        <h2 className="min-w-0 text-label1 font-semibold text-fg-2">{label}</h2>
        {aside ? <span className="flex shrink-0 items-center gap-1.5">{aside}</span> : null}
      </div>
      {big ? <p className={cn('text-title3 font-bold tracking-tight', muted ? 'text-fg-2' : 'text-fg')}>{big}</p> : null}
      {sub ? <p className="mt-0.5 text-body1 font-semibold text-fg-2">{sub}</p> : null}
      {children}
    </div>
  );
}
