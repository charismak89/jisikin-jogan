import { cn } from '../../lib/cn';

// 자리 표시(skeleton): 내용이 올 자리를 옅은 채움으로 먼저 그린다. 쓸고 지나가는 반짝임(shimmer)은 쓰지 않고 천천히 밝기만 바꾼다(넓은 면이 움직이지 않게).
// reduced-motion 이면 멈춘다. 그래서 Loading 은 화면 읽기용 글자("불러오는 중")를 같이 둔다.
export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn('block animate-pulse-soft rounded-sm bg-fill-strong', className)} />;
}

/** 불러오는 동안 감싼다. 숨은 안내 글(role=status)을 붙이고, lines 개의 줄 모양을 그린다 */
export function Loading({ label = '불러오는 중', lines = 3, className }: { label?: string; lines?: number; className?: string }) {
  return (
    <div role="status" className={cn('flex flex-col gap-2.5', className)}>
      <span className="sr-only">{label}</span>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} className={cn('h-4', i === 0 ? 'w-2/5' : i === lines - 1 ? 'w-3/5' : 'w-full')} />
      ))}
    </div>
  );
}
