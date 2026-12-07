import * as React from 'react';
import { cn } from '../../lib/cn';

// 빈 상태: 무엇이 없는지, 왜 없는지, 다음에 할 일을 쓴다. 0 이나 빈 표로 두지 않는다(DESIGN.md 1절 숫자 표기).
export function EmptyState({ title, description, action, icon, className }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; icon?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center gap-2 px-4 py-8 text-center', className)}>
      {icon ? <span aria-hidden className="mb-1 inline-flex size-12 items-center justify-center rounded-full bg-fill text-fg-2">{icon}</span> : null}
      <p className="text-body1 font-semibold text-fg">{title}</p>
      {description ? <p className="max-w-[32ch] text-label1 text-fg-2">{description}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
