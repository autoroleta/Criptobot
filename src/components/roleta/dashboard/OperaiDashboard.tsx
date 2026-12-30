import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export type DashTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const toneText: Record<DashTone, string> = {
  neutral: 'text-muted-foreground',
  info: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-destructive',
};
const toneDot: Record<DashTone, string> = {
  neutral: 'bg-muted-foreground',
  info: 'bg-primary',
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-destructive',
};

export function SectionHeader({ title, description, action }: { title: string; description?: string; action?: React.ReactNode }) {
  return <div className="mb-4 flex items-end justify-between gap-3">
    <div className="min-w-0"><h2 className="font-display text-xl font-semibold tracking-tight sm:text-2xl">{title}</h2>{description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}</div>
    {action}
  </div>;
}

export function DashboardCard({ title, badge, action, children, className }: { title?: string; badge?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return <section className={cn('flex min-w-0 flex-col rounded-[var(--radius-card)] bg-surface p-5 transition-colors sm:p-7', className)}>
    {(title || badge || action) && <div className="mb-4 flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2">{title && <h3 className="truncate text-sm font-medium text-muted-foreground">{title}</h3>}{badge}</div>
      {action}
    </div>}
    {children}
  </section>;
}

export function StatusBadge({ tone, label, className }: { tone: DashTone; label: string; className?: string }) {
  return <span className={cn('inline-flex min-w-0 items-center gap-2 text-sm font-medium', toneText[tone], className)}>
    <span className={cn('h-2 w-2 shrink-0 rounded-full transition-colors', toneDot[tone])} aria-hidden="true" />
    <span className="truncate">{label}</span>
  </span>;
}

export function ModeBadge({ mode }: { mode: 'demo' | 'real' }) {
  return <span className="inline-flex items-center rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground" title={mode === 'demo' ? 'Ambiente de demonstração' : 'Conta real'}>{mode === 'demo' ? 'Demo' : 'Real'}</span>;
}

export function FinancialValue({ value, tone = 'neutral', size = 'lg', className }: { value: string; tone?: DashTone; size?: 'md' | 'lg' | 'xl'; className?: string }) {
  return <p className={cn('truncate font-display font-semibold tabular-nums tracking-tight', size === 'xl' ? 'text-4xl sm:text-5xl' : size === 'lg' ? 'text-3xl sm:text-4xl' : 'text-xl', tone === 'neutral' ? 'text-foreground' : toneText[tone], className)} title={value}>{value}</p>;
}

export function MetricRow({ items }: { items: { label: string; value: string; tone?: DashTone }[] }) {
  return <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
    {items.map((item) => <div key={item.label} className="min-w-0">
      <dt className="text-xs text-muted-foreground">{item.label}</dt>
      <dd className={cn('mt-1 truncate text-lg font-semibold tabular-nums', item.tone ? toneText[item.tone] : 'text-foreground')}>{item.value}</dd>
    </div>)}
  </dl>;
}

export function DetailList({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return <dl className="divide-y divide-surface-line">
    {items.map((item) => <div key={item.label} className="flex items-center justify-between gap-4 py-3 first:pt-0">
      <dt className="text-sm text-muted-foreground">{item.label}</dt>
      <dd className="min-w-0 truncate text-right text-sm font-medium">{item.value}</dd>
    </div>)}
  </dl>;
}

export function EmptyState({ icon: Icon, title, description, className }: { icon: LucideIcon; title: string; description?: string; className?: string }) {
  return <div className={cn('flex flex-1 flex-col items-center justify-center rounded-2xl bg-surface-muted/40 px-6 py-10 text-center', className)}>
    <Icon className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
    <p className="mt-3 text-sm font-medium">{title}</p>
    {description && <p className="mt-1 max-w-xs text-xs text-muted-foreground">{description}</p>}
  </div>;
}

/** Minimal sparkline built only from real points; renders nothing with fewer than 2 points. */
export function Sparkline({ points, tone = 'info', className }: { points: number[]; tone?: DashTone; className?: string }) {
  if (points.length < 2) return null;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const w = 100;
  const h = 32;
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${(i / (points.length - 1)) * w},${h - ((p - min) / range) * (h - 4) - 2}`).join(' ');
  return <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={cn('h-14 w-full', toneText[tone], className)} aria-hidden="true">
    <path d={`${d} L${w},${h} L0,${h} Z`} fill="currentColor" opacity="0.08" />
    <path d={d} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
  </svg>;
}

export function DistributionBar({ segments }: { segments: { label: string; value: number; tone: DashTone }[] }) {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  if (!total) return null;
  return <div>
    <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-muted" role="img" aria-label={segments.map((s) => `${s.label}: ${s.value}`).join(', ')}>
      {segments.filter((s) => s.value > 0).map((s) => <div key={s.label} className={cn('h-full transition-all duration-700', toneDot[s.tone])} style={{ width: `${(s.value / total) * 100}%` }} />)}
    </div>
    <ul className="mt-5 space-y-3">
      {segments.map((s) => <li key={s.label} className="flex items-center justify-between gap-3 text-sm">
        <span className="flex items-center gap-2 text-muted-foreground"><span className={cn('h-2 w-2 rounded-full', toneDot[s.tone])} aria-hidden="true" />{s.label}</span>
        <span className="font-semibold tabular-nums">{s.value} <span className="font-normal text-muted-foreground">· {((s.value / total) * 100).toFixed(1).replace('.', ',')}%</span></span>
      </li>)}
    </ul>
  </div>;
}
