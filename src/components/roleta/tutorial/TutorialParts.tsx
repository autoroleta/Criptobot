import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, Info, AlertTriangle, Search, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export type TutorialStatus = 'done' | 'current' | 'todo';

export function TutorialProgress({ done, total }: { done: number; total: number }) {
  const pct = Math.round((done / total) * 100);
  return <div className="w-full sm:w-56" aria-label={`${done} de ${total} etapas concluídas`}>
    <div className="flex items-baseline justify-between gap-3 text-sm"><span className="font-medium text-foreground">{done} de {total} concluídas</span><span className="text-xs text-muted-foreground">{pct}%</span></div>
    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${pct}%` }} /></div>
  </div>;
}

export function TutorialSearch({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <div className="relative">
    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder="Buscar no tutorial" aria-label="Buscar no tutorial" className="h-10 rounded-lg border-border/50 bg-card/60 pl-9 text-sm" />
  </div>;
}

export function TutorialStepItem({ num, icon: Icon, title, status, active, onClick }: { num: string; icon: LucideIcon; title: string; status: TutorialStatus; active: boolean; onClick: () => void }) {
  return <button type="button" onClick={onClick} aria-current={active ? 'step' : undefined}
    className={cn('group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
      active ? 'bg-primary/10 text-foreground' : 'text-muted-foreground hover:bg-card/70 hover:text-foreground')}>
    <span className={cn('w-5 shrink-0 text-xs font-semibold tabular-nums', active ? 'text-primary' : 'text-muted-foreground/70')}>{num}</span>
    <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-primary' : 'text-muted-foreground/70')} />
    <span className={cn('min-w-0 flex-1 truncate', active && 'font-medium')}>{title}</span>
    {status === 'done' ? <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-success/15 text-success"><Check className="h-3 w-3" /><span className="sr-only">Concluída</span></span>
      : active ? <span className="h-2 w-2 shrink-0 rounded-full bg-primary"><span className="sr-only">Em andamento</span></span> : null}
  </button>;
}

export function TutorialCallout({ tone = 'info', title, children }: { tone?: 'info' | 'warning'; title?: string; children: ReactNode }) {
  const Icon = tone === 'warning' ? AlertTriangle : Info;
  return <div className={cn('flex gap-3 rounded-xl p-4 text-sm leading-relaxed', tone === 'warning' ? 'bg-warning/10 text-foreground' : 'bg-primary/5 text-foreground')}>
    <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', tone === 'warning' ? 'text-warning' : 'text-primary')} />
    <div>{title && <p className="mb-0.5 font-semibold">{title}</p>}<div className="text-muted-foreground">{children}</div></div>
  </div>;
}

export function TutorialStepCard({ icon: Icon, title, children, className }: { icon?: LucideIcon; title: string; children?: ReactNode; className?: string }) {
  return <div className={cn('rounded-xl bg-card/70 p-4 sm:p-5', className)}>
    {Icon && <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-4 w-4" /></span>}
    <h4 className="text-[15px] font-semibold text-foreground">{title}</h4>
    {children && <div className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{children}</div>}
  </div>;
}

export function TutorialSteps({ items }: { items: [string, string?][] }) {
  return <ol className="space-y-3">{items.map(([label, desc], i) => <li key={label} className="flex gap-3">
    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{i + 1}</span>
    <div className="pt-0.5"><p className="text-sm font-medium text-foreground">{label}</p>{desc && <p className="mt-0.5 text-sm text-muted-foreground">{desc}</p>}</div>
  </li>)}</ol>;
}

export function TutorialChecks({ items }: { items: string[] }) {
  return <ul className="space-y-2">{items.map((t) => <li key={t} className="flex items-center gap-2.5 text-sm text-foreground"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-success/15 text-success"><Check className="h-3 w-3" /></span>{t}</li>)}</ul>;
}

export function TutorialFlow({ items }: { items: string[] }) {
  return <div className="flex flex-wrap items-center gap-2">{items.map((t, i) => <span key={t} className="flex items-center gap-2"><span className="rounded-lg bg-card/80 px-3 py-2 text-sm font-medium text-foreground">{t}</span>{i < items.length - 1 && <ArrowRight className="h-4 w-4 text-muted-foreground" />}</span>)}</div>;
}

export function TutorialNavigation({ isFirst, isLast, done, onPrev, onNext, onToggleDone, nextLabel }: { isFirst: boolean; isLast: boolean; done: boolean; onPrev: () => void; onNext: () => void; onToggleDone: () => void; nextLabel?: string }) {
  return <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-between">
    <Button type="button" variant="ghost" disabled={isFirst} onClick={onPrev}><ArrowLeft />Anterior</Button>
    <div className="col-span-2 row-start-1 flex gap-2 sm:col-span-1 sm:row-auto">
      <Button type="button" variant="outline" className="flex-1 border-border/60 sm:flex-none" onClick={onToggleDone}>{done ? <><Check />Concluída</> : 'Marcar como concluída'}</Button>
      {!isLast && <Button type="button" className="flex-1 sm:flex-none" onClick={onNext}>{nextLabel ?? 'Próxima'}<ArrowRight /></Button>}
    </div>
  </div>;
}
