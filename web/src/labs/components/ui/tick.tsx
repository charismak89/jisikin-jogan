import * as React from 'react';
import { cn } from '../../lib/cn';

// 시세 깜빡임: 값이 바뀐 순간 칸 바탕을 400ms 동안 옅은 등락색으로 칠했다가 지운다(증권 앱의 체결 깜빡임).
// 첫 표시와 같은 값 재수신에는 칠하지 않는다. 등락의 뜻은 여전히 부호와 ▲▼ 글자가 전한다(색만으로 전하지 않는다).
// children 은 글자만 넣는다. 깜빡일 때마다 key 를 바꿔 다시 그리므로 안의 상태와 포커스가 풀린다.
// reduced-motion 이면 전역 규칙이 애니메이션을 끄므로 깜빡임도 없다.
export function Tick({ value, className, children }: { value: number | null | undefined; className?: string; children: React.ReactNode }) {
  const prev = React.useRef(value);
  const [flash, setFlash] = React.useState<{ n: number; up: boolean } | null>(null);
  React.useEffect(() => {
    const p = prev.current;
    prev.current = value;
    if (p == null || value == null || p === value) return;
    setFlash((f) => ({ n: (f?.n ?? 0) + 1, up: value > p }));
  }, [value]);
  return (
    <span key={flash?.n ?? 0} className={cn('-mx-1 rounded-sm px-1', flash && (flash.up ? 'animate-tick-up' : 'animate-tick-down'), className)}>
      {children}
    </span>
  );
}
