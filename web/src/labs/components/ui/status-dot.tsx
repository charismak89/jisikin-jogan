import { cn } from '../../lib/cn';

// 줄 안 상태 표시: 점 + 글자. 글자는 모두 text-fg(중립은 text-fg-2), 색은 점에만 쓴다(DESIGN.md 1절 대비).
// live 는 '실시간 받는 중' 표시라 점이 천천히 밝아졌다 어두워진다(reduced-motion 이면 멈춘다).
type Tone = 'neutral' | 'brand' | 'positive' | 'cautionary' | 'negative';
const dot: Record<Tone, string> = { neutral: 'bg-fg-3', brand: 'bg-brand', positive: 'bg-positive', cautionary: 'bg-cautionary', negative: 'bg-negative' };

export function StatusDot({ tone = 'neutral', live = false, className, children }: { tone?: Tone; live?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-label2 font-semibold', tone === 'neutral' ? 'text-fg-2' : 'text-fg', className)}>
      <span aria-hidden className={cn('size-2 shrink-0 rounded-full', dot[tone], live && 'animate-pulse-soft')} />
      {children}
    </span>
  );
}
