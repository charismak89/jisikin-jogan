import * as React from 'react';
import { cn } from '../../lib/cn';

// 입력칸: 높이 44px(누르는 영역), 옅은 채움 바탕, 모서리 10px. 포커스는 전역 :focus-visible 테두리를 그대로 쓴다(outline 을 지우지 않는다).
// 잘못된 값은 aria-invalid 를 주면 빨강 테두리(비텍스트 3:1 이상)가 붙는다. 오류 글은 Field 의 error 로 쓴다(빨강 글자 대신 점 + text-fg).
const base =
  'w-full rounded-10 border border-transparent bg-fill px-3 text-body2 text-fg placeholder:text-fg-2 transition-colors duration-(--motion-fast) ease-standard hover:border-line disabled:cursor-not-allowed disabled:text-fg-disabled aria-[invalid=true]:border-negative';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(base, 'h-11', className)} {...props} />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(base, 'min-h-28 resize-y py-2.5 leading-relaxed', className)} {...props} />
));
Textarea.displayName = 'Textarea';

/** 라벨, 입력칸, 도움말 또는 오류를 한 묶음으로. id 를 넘기면 라벨과 설명이 입력칸에 이어진다 */
export function Field({ id, label, hint, error, className, children }: { id: string; label: React.ReactNode; hint?: React.ReactNode; error?: React.ReactNode; className?: string; children: React.ReactElement }) {
  const descId = error || hint ? `${id}-desc` : undefined;
  const own = (children.props as { 'aria-describedby'?: string })['aria-describedby'];
  const child = React.cloneElement(children, { id, 'aria-describedby': [own, descId].filter(Boolean).join(' ') || undefined, ...(error ? { 'aria-invalid': true } : {}) });
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className="text-label1 font-semibold text-fg">{label}</label>
      {child}
      {error ? (
        <p id={descId} className="flex items-center gap-1.5 text-label2 text-fg">
          <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-negative" />{error}
        </p>
      ) : hint ? (
        <p id={descId} className="text-label2 text-fg-2">{hint}</p>
      ) : null}
    </div>
  );
}
