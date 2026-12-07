import * as React from 'react';
import { cn } from '../../lib/cn';

// 칩 두 가지.
//  Chip: 누르면 켜지고 꺼지는 고르기 칩(그룹, 분류, 거르기). 모양 36px, 누르는 영역은 가상 요소로 44px.
//    켠 칩은 inverse 바탕(색 하나로만 나누지 않게 글자 굵기도 같이 바뀐다). aria-pressed 로 상태를 읽어 준다.
//  ValueChip: 라벨과 값 한 쌍을 보여 주기만 하는 칩(누르지 않는다). 값은 13px 라 등락색(text-up 등)을 주지 않는다.
//    옅은 바탕 위 13px 색 글자는 4.5:1 이 안 된다. 등락은 부호(+, −)로 전한다(조간 7.9-beta.2 검수).
export interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  selected?: boolean;
  /** 칩 끝 숫자(그룹 안 종목 수 등) */
  count?: number;
}

export const Chip = React.forwardRef<HTMLButtonElement, ChipProps>(({ selected = false, count, className, children, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    aria-pressed={selected}
    className={cn(
      "relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-label2 after:absolute after:inset-x-0 after:-inset-y-1 after:content-['']",
      'transition-[background-color,color,scale] duration-(--motion-fast) ease-standard active:scale-[0.97]',
      'disabled:pointer-events-none disabled:text-fg-disabled',
      selected ? 'bg-inverse font-bold text-fg-inverse' : 'bg-fill font-semibold text-fg-2 hover:bg-fill-strong hover:text-fg',
      className,
    )}
    {...props}
  >
    {children}
    {count !== undefined ? (
      <span className={cn('num rounded-full px-1.5 text-caption1', selected ? 'bg-fg-inverse/20' : 'bg-fill-strong')}>{count}</span>
    ) : null}
  </button>
));
Chip.displayName = 'Chip';

/** 칩 묶음. 좌우 4px 여유(-mx-1 px-1)는 포커스 테두리가 스크롤 상자에 잘리지 않게 둔다. 가로로 넘치면 옆으로 민다(줄바꿈 없이). label 은 화면 읽기 프로그램이 읽는 묶음 이름 */
export function ChipGroup({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className={cn('-mx-1 flex gap-1.5 overflow-x-auto px-1 py-1', className)}>
      {children}
    </div>
  );
}

export function ValueChip({ label, value, valueClassName, className }: { label: React.ReactNode; value: React.ReactNode; valueClassName?: string; className?: string }) {
  return (
    <span className={cn('inline-flex items-baseline gap-1.5 rounded-full bg-fill px-3 py-1.5 text-label2', className)}>
      <span className="text-fg-2">{label}</span>
      <b className={cn('num font-bold text-fg', valueClassName)}>{value}</b>
    </span>
  );
}
