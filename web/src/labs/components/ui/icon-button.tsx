import * as React from 'react';
import { cn } from '../../lib/cn';

// 아이콘 단추: 모양과 누르는 영역 모두 44px(테마, 닫기, 순서 바꾸기). 글자가 없으니 aria-label 을 꼭 받는다.
// ghost 는 바탕 없이 누를 때만 채움, fill 은 늘 옅은 채움.
export interface IconButtonProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'aria-label'> {
  'aria-label': string;
  variant?: 'ghost' | 'fill';
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(({ variant = 'ghost', className, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    className={cn(
      'inline-flex size-touch shrink-0 items-center justify-center rounded-full text-fg-2 transition-[background-color,color,scale] duration-(--motion-fast) ease-standard hover:text-fg active:scale-[0.94] disabled:pointer-events-none disabled:text-fg-disabled',
      variant === 'fill' ? 'bg-fill hover:bg-fill-strong' : 'hover:bg-fill',
      className,
    )}
    {...props}
  />
));
IconButton.displayName = 'IconButton';
