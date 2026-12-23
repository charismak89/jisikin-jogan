import * as React from 'react';
import { cn } from '../../lib/cn';

// 토스트: 한 일의 결과를 화면 아래에 잠깐 알린다(저장됨, 복사함, 보내지 못함). inverse 바탕 + 글자(4.5:1 이상).
// 한 번에 하나만 보인다. 4초(누를 단추가 있으면 8초) 뒤 사라지고, 화면 읽기는 role=status(polite)로 읽는다. 되돌릴 수 있는 일이면 action 단추를 하나 둔다.
// 오류처럼 놓치면 안 되는 내용은 토스트만으로 알리지 않는다(그 자리 글로도 남긴다).
// 시트(모달)가 열린 동안 띄우면 시트 밖이라 화면 읽기와 키보드가 닿지 않는다. 시트를 닫은 뒤 띄운다.
// 마우스를 올리거나 단추에 포커스가 있는 동안은 시간이 멈춘다(WCAG 2.2.1).
interface ToastItem { id: number; text: string; tone?: 'neutral' | 'negative'; action?: { label: string; onClick: () => void } }
type Show = (text: string, opt?: Omit<ToastItem, 'id' | 'text'>) => void;
const Ctx = React.createContext<Show>(() => {});
export const useToast = () => React.useContext(Ctx);

export function ToastProvider({ children, duration = 4000 }: { children: React.ReactNode; duration?: number }) {
  const [item, setItem] = React.useState<ToastItem | null>(null);
  const [hold, setHold] = React.useState(false);
  const seq = React.useRef(0);
  const show = React.useCallback<Show>((text, opt) => setItem({ id: ++seq.current, text, ...opt }), []);
  React.useEffect(() => {
    if (!item || hold) return;
    const t = window.setTimeout(() => setItem(null), item.action ? duration * 2 : duration);
    return () => window.clearTimeout(t);
  }, [item, duration, hold]);
  return (
    <Ctx.Provider value={show}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+var(--nav-h,0px))] z-[60] flex justify-center px-4 pb-[env(safe-area-inset-bottom)]">
        {item ? (
          <div key={item.id} onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)} className={cn('pointer-events-auto flex min-h-12 max-w-md items-center gap-3 rounded-md bg-inverse py-2 pl-4 pr-2 text-label1 font-semibold text-fg-inverse shadow-md animate-pop-in', !item.action && 'pr-4')}>
            {item.tone === 'negative' ? <span aria-hidden className="size-2 shrink-0 rounded-full bg-negative" /> : null}
            <span className="min-w-0 flex-1">{item.text}</span>
            {item.action ? (
              <button type="button" onClick={() => { const a = item.action!; setItem(null); setHold(false); a.onClick(); }} className="min-h-touch shrink-0 rounded-10 px-3 font-bold underline underline-offset-2">
                {item.action.label}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </Ctx.Provider>
  );
}
