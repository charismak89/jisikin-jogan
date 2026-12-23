import * as React from 'react';
import { cn } from '../../lib/cn';

// 한 화면에 하나 있는 큰 파란 단추(실험실 토스형). 높이 56px, 모서리 16px. 첫 탭, 3분 읽기, 빈 관심 탭이 같이 쓴다
export const Cta = React.forwardRef<HTMLButtonElement, React.ButtonHTMLAttributes<HTMLButtonElement>>(({ className, ...props }, ref) => (
  <button ref={ref} type="button"
    className={cn('flex h-14 w-full items-center justify-center rounded-lg bg-brand-btn px-4 text-body1 font-bold text-on-brand transition-[filter,scale] duration-(--motion-fast) ease-standard hover:brightness-95 active:scale-[0.98]', className)} {...props} />
));
Cta.displayName = 'Cta';
