import * as React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { cn } from '../../lib/cn';

// 시트: 휴대폰(640px 미만)은 아래에서 올라오는 창, 넓은 화면은 가운데 창이다. Radix Dialog 라 Esc, 바깥 누르기, 포커스 가두기, 닫은 뒤 포커스 되돌리기를 따로 만들지 않는다.
// 움직임: 들어올 때 240ms(enter), 나갈 때 150ms(moderate). reduced-motion 이면 index.css 전역 규칙이 끈다.
export const Sheet = Dialog.Root;
export const SheetTrigger = Dialog.Trigger;
export const SheetClose = Dialog.Close;

export interface SheetContentProps extends Omit<React.ComponentPropsWithoutRef<typeof Dialog.Content>, 'title'> {
  title: React.ReactNode;
  description?: React.ReactNode;
  /** 머리 오른쪽 닫기 단추 글자. 빈 문자열이면 단추를 그리지 않는다(아래 단추로 닫는 창) */
  closeLabel?: string;
  footer?: React.ReactNode;
}

export const SheetContent = React.forwardRef<React.ElementRef<typeof Dialog.Content>, SheetContentProps>(
  ({ title, description, closeLabel = '닫기', footer, className, children, ...props }, ref) => (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-40 bg-scrim data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out" />
      <Dialog.Content
        ref={ref}
        // outline-none: Radix 가 열 때 프로그램으로만 포커스하는 상자다(Tab 으로 닿지 않는다). 닫기 단추가 없으면 첫 포커스가 상자 안 첫 입력칸으로 간다
        {...(description ? {} : { 'aria-describedby': undefined })}
        className={cn(
          'fixed inset-x-0 bottom-0 z-50 flex max-h-[85dvh] flex-col rounded-t-lg bg-card px-4 pb-6 pt-3 shadow-md outline-none',
          'data-[state=open]:animate-sheet-up data-[state=closed]:animate-sheet-down',
          'sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-[calc(100%-4rem)] sm:max-w-[480px] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:px-6 sm:pt-5',
          'sm:data-[state=open]:animate-pop-in sm:data-[state=closed]:animate-pop-out',
          className,
        )}
        {...props}
      >
        {/* 끌어 내리는 손잡이 모양. 모양만 있고 끌기 동작은 없다(닫기는 단추, Esc, 바깥 누르기) */}
        <div aria-hidden className="mx-auto mb-3 h-1 w-9 shrink-0 rounded-full bg-fill-strong sm:hidden" />
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Dialog.Title className="text-headline1 font-bold text-fg">{title}</Dialog.Title>
            {description ? <Dialog.Description className="mt-1 text-label1 text-fg-2">{description}</Dialog.Description> : null}
          </div>
          {closeLabel ? (
            <Dialog.Close className="-mr-2 -mt-1 inline-flex min-h-touch min-w-touch shrink-0 items-center justify-center rounded-10 text-label1 font-semibold text-fg-2 hover:bg-fill hover:text-fg">
              {closeLabel}
            </Dialog.Close>
          ) : null}
        </div>
        {/* 좌우 4px 여유: 안쪽 입력칸의 포커스 테두리가 스크롤 상자에 잘리지 않게 */}
        <div className="-mx-1 min-h-0 overflow-y-auto px-1 pb-1">{children}</div>
        {footer ? <div className="mt-4 flex gap-2">{footer}</div> : null}
      </Dialog.Content>
    </Dialog.Portal>
  ),
);
SheetContent.displayName = 'SheetContent';
