import * as React from 'react';
import { cn } from '../../lib/cn';

// 목록 행: 왼쪽 제목과 보조 글, 오른쪽 값과 보조 값. 숫자 열은 .num 으로 자리를 맞춘다.
// onClick 이나 href 가 있으면 행 전체가 누르는 영역(최소 44px)이 되고 누를 때 옅은 채움이 깔린다.
export function List({ className, label, children }: { className?: string; label?: string; children: React.ReactNode }) {
  return <ul aria-label={label} className={cn('divide-y divide-line-2', className)}>{children}</ul>;
}

export interface ListRowProps {
  title: React.ReactNode;
  sub?: React.ReactNode;
  value?: React.ReactNode;
  valueSub?: React.ReactNode;
  /** 값 글자색(text-up, text-down 등) */
  valueClassName?: string;
  lead?: React.ReactNode;
  onClick?: () => void;
  href?: string;
  className?: string;
}

export function ListRow({ title, sub, value, valueSub, valueClassName, lead, onClick, href, className }: ListRowProps) {
  const inner = (
    <>
      {lead ? <span className="shrink-0">{lead}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body2 font-semibold text-fg">{title}</span>
        {sub ? <span className="block truncate text-label2 text-fg-2">{sub}</span> : null}
      </span>
      {value !== undefined ? (
        <span className="shrink-0 text-right">
          <span className={cn('num block text-body2 font-semibold text-fg', valueClassName)}>{value}</span>
          {valueSub ? <span className={cn('num block text-label2', valueClassName ?? 'text-fg-2')}>{valueSub}</span> : null}
        </span>
      ) : null}
    </>
  );
  const row = 'flex min-h-touch w-full items-center gap-3 py-2.5 text-left';
  const press = '-mx-2 w-[calc(100%+1rem)] rounded-10 px-2 transition-colors duration-(--motion-fast) ease-standard hover:bg-fill active:bg-fill-strong';
  return (
    <li className={className}>
      {href ? <a href={href} className={cn(row, press)}>{inner}</a>
        : onClick ? <button type="button" onClick={onClick} className={cn(row, press)}>{inner}</button>
        : <div className={row}>{inner}</div>}
    </li>
  );
}
