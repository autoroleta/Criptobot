import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, Sparkles, X, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

export const GUIDE_STEPS = ['Boas-vindas', 'Modo', 'Estratégia com IA', 'Gestão', 'Ativar'];

export function MainStepper({ current }: { current: number }) {
  const total = GUIDE_STEPS.length;
  const shown = Math.min(current, total - 1);
  return <div>
    <div className="sm:hidden">
      <div className="flex items-center justify-between text-xs"><span className="font-medium text-foreground">Etapa {shown + 1} de {total}</span><span className="text-muted-foreground">{GUIDE_STEPS[shown]}</span></div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-surface-muted"><div className="h-full rounded-full bg-primary transition-all" style={{ width: `${(Math.min(current + 1, total) / total) * 100}%` }} /></div>
    </div>
    <ol className="hidden items-center gap-3 sm:flex" aria-label="Etapas da configuração">
      {GUIDE_STEPS.map((label, i) => {
        const done = i < current, active = i === current;
        return <li key={label} className="flex min-w-0 flex-1 items-center gap-3" aria-current={active ? 'step' : undefined}>
          <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors', done ? 'bg-primary/15 text-primary' : active ? 'bg-primary text-primary-foreground' : 'bg-surface-muted text-muted-foreground')}>
            {done ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-label="Concluída" /> : i + 1}
          </span>
          <span className={cn('truncate text-sm', active ? 'font-semibold text-foreground' : done ? 'text-foreground/80' : 'text-muted-foreground')}>{label}</span>
          {i < total - 1 && <span className={cn('h-px min-w-4 flex-1', done ? 'bg-primary/40' : 'bg-border')} aria-hidden="true" />}
        </li>;
      })}
    </ol>
  </div>;
}

export function GuidedSetupShell({ current, onClose, title, description, children, footer }: { current: number; onClose: () => void; title: string; description: ReactNode; children: ReactNode; footer: ReactNode }) {
  return <div className="flex max-h-[100dvh] min-h-0 flex-col sm:max-h-[88vh]">
    <header className="space-y-5 border-b border-border/60 px-5 pb-5 pt-5 sm:px-8 sm:pt-7">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0"><p className="font-display text-lg font-semibold tracking-tight">Configuração guiada</p><p className="text-sm text-muted-foreground">Configure sua operação passo a passo.</p></div>
        <Button variant="ghost" size="icon" className="-mr-2 shrink-0" onClick={onClose} aria-label="Fechar configuração guiada"><X /></Button>
      </div>
      <MainStepper current={current} />
    </header>
    <div className="min-h-0 flex-1 overflow-y-auto px-5 py-6 sm:px-8 sm:py-8">
      <DialogTitle className="font-display text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</DialogTitle>
      <DialogDescription className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">{description}</DialogDescription>
      <div className="mt-6 sm:mt-8">{children}</div>
    </div>
    <footer className="border-t border-border/60 bg-background px-5 py-4 sm:px-8">{footer}</footer>
  </div>;
}

export function WizardFooter({ back, next }: { back?: { label?: string; onClick: () => void; disabled?: boolean; icon?: boolean }; next: { label: string; onClick: () => void; disabled?: boolean; icon?: LucideIcon } }) {
  const NextIcon = next.icon ?? ArrowRight;
  return <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
    {back ? <Button variant="ghost" className="h-11 w-full sm:w-auto" disabled={back.disabled} onClick={back.onClick}>{back.icon !== false && <ArrowLeft />}{back.label ?? 'Voltar'}</Button> : <span />}
    <Button className="h-11 w-full px-6 font-semibold sm:w-auto" disabled={next.disabled} onClick={next.onClick}>{next.label}<NextIcon /></Button>
  </div>;
}

export function ChoiceCard({ selected, onClick, icon: Icon, title, badge, text, points }: { selected: boolean; onClick: () => void; icon: LucideIcon; title: string; badge?: string; text: string; points: string[] }) {
  return <button type="button" role="radio" aria-checked={selected} onClick={onClick}
    className={cn('group relative flex h-full w-full flex-col rounded-[var(--radius-card)] p-5 text-left ring-1 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-6',
      selected ? 'bg-primary/[0.07] ring-primary/70' : 'bg-surface ring-border/60 hover:bg-surface-muted/60 hover:ring-border')}>
    <div className="flex items-start justify-between gap-3">
      <span className={cn('flex h-11 w-11 items-center justify-center rounded-xl transition-colors', selected ? 'bg-primary/15 text-primary' : 'bg-surface-muted text-muted-foreground group-hover:text-foreground')}><Icon className="h-5 w-5" /></span>
      <span className={cn('flex h-6 w-6 items-center justify-center rounded-full ring-1 transition-colors', selected ? 'bg-primary text-primary-foreground ring-primary' : 'ring-border')} aria-hidden="true">{selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
    </div>
    <div className="mt-5 flex flex-wrap items-center gap-2"><span className="text-lg font-semibold tracking-tight">{title}</span>{badge && <span className="rounded-full bg-success/10 px-2.5 py-0.5 text-[11px] font-medium text-success">{badge}</span>}</div>
    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{text}</p>
    <ul className="mt-4 space-y-2 border-t border-border/50 pt-4">{points.map((p) => <li key={p} className="flex items-start gap-2.5 text-sm text-foreground/85"><Check className={cn('mt-0.5 h-4 w-4 shrink-0', selected ? 'text-primary' : 'text-muted-foreground')} />{p}</li>)}</ul>
  </button>;
}

export function ChoiceGrid({ label, children }: { label: string; children: ReactNode }) {
  return <div role="radiogroup" aria-label={label} className="grid gap-4 md:grid-cols-2">{children}</div>;
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="mb-5 rounded-xl bg-surface px-4 py-3 text-sm text-muted-foreground ring-1 ring-border/60">{children}</p>;
}

export function PanelFrame({ children }: { children: ReactNode }) {
  return <div className="rounded-[var(--radius-card)] bg-surface p-4 font-sans sm:p-6 [&_.font-mono]:font-sans">{children}</div>;
}

/** Bloco de destaque usado na tela de boas-vindas e em avisos premium ao longo do guia. */
export function HighlightPanel({ icon: Icon = Sparkles, title, children }: { icon?: LucideIcon; title: string; children: ReactNode }) {
  return <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-gradient-to-b from-primary/10 via-surface to-surface p-5 ring-1 ring-primary/30 sm:p-7">
    <div className="pointer-events-none absolute -top-16 right-[-8%] h-40 w-40 rounded-full bg-primary/25 blur-3xl" aria-hidden="true" />
    <div className="relative flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-primary-foreground shadow-[0_0_16px_hsl(var(--primary)/0.5)]"><Icon className="h-5 w-5" /></span>
      <div className="min-w-0"><p className="font-display text-base font-semibold tracking-tight sm:text-lg">{title}</p><div className="mt-1 text-sm leading-relaxed text-muted-foreground">{children}</div></div>
    </div>
  </div>;
}

export function StepList({ items }: { items: string[] }) {
  return <ol className="grid gap-2.5 sm:grid-cols-2">{items.map((item, i) => <li key={item} className="flex min-w-0 items-start gap-2.5 rounded-xl bg-surface px-3.5 py-3 text-sm ring-1 ring-border/50"><span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary">{i + 1}</span><span className="min-w-0 break-words text-foreground/90">{item}</span></li>)}</ol>;
}
