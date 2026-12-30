import { AlertTriangle, Bot, CheckCircle2, Circle, Clock3, Radio, Sparkles } from 'lucide-react';
import type { AutoMode } from '@/hooks/useAutoStrategies';
import type { UiState, UiTone } from '@/lib/autoRoletaUiState';
import { cn } from '@/lib/utils';

const toneClasses: Record<UiTone, string> = {
  neutral: 'border-border bg-muted/35 text-muted-foreground',
  info: 'border-primary/35 bg-primary/10 text-primary',
  success: 'border-success/35 bg-success/10 text-success',
  warning: 'border-warning/35 bg-warning/10 text-warning',
  danger: 'border-destructive/35 bg-destructive/10 text-destructive',
};

export function StatusBadge({ state, className }: { state: UiState; className?: string }) {
  return <span className={cn('inline-flex min-w-0 items-center gap-1.5 rounded border px-2 py-1 text-xs font-semibold', toneClasses[state.tone], className)}><Circle className="h-2 w-2 shrink-0 fill-current" /><span className="truncate">{state.label}</span></span>;
}

export function AutoRoletaStatusBar({ mode, bot, connection, readyCount, tableCount, generator }: {
  mode: AutoMode;
  bot: UiState;
  connection?: UiState;
  readyCount: number;
  tableCount: number;
  generator: UiState;
}) {
  const items = [
    ...(mode === 'demo' ? [{ icon: Bot, label: 'Bot', value: bot.label, tone: bot.tone }] : []),
    { icon: CheckCircle2, label: 'Estratégias', value: `${readyCount} disponíveis`, tone: readyCount ? 'success' as const : 'warning' as const },
    { icon: Radio, label: 'Mesas', value: `${tableCount} disponíveis`, tone: tableCount ? 'info' as const : 'warning' as const },
    { icon: Sparkles, label: 'Gerador', value: generator.label, tone: generator.tone },
  ];
  return <section className="grid overflow-hidden rounded-md border border-border bg-card sm:grid-cols-2 xl:grid-cols-4" aria-label="Estado da OperAI">
    {items.map(({ icon: Icon, label, value, tone }) => <div key={label} className="flex min-w-0 items-center gap-3 border-b border-border px-4 py-3 last:border-b-0 sm:border-r sm:[&:nth-child(even)]:border-r-0 xl:border-b-0 xl:[&:nth-child(even)]:border-r xl:last:border-r-0"><Icon className={cn('h-4 w-4 shrink-0', tone === 'success' ? 'text-success' : tone === 'warning' ? 'text-warning' : tone === 'danger' ? 'text-destructive' : tone === 'info' ? 'text-primary' : 'text-muted-foreground')} /><div className="min-w-0"><p className="text-[10px] font-semibold uppercase text-muted-foreground">{label}</p><p className="truncate text-sm font-semibold">{value}</p></div></div>)}
  </section>;
}

export function LastCommunication({ value }: { value: string | null }) {
  return <span className="flex items-center gap-1.5 text-xs text-muted-foreground"><Clock3 className="h-3.5 w-3.5" />{value ? `Última comunicação: ${new Date(value).toLocaleString('pt-BR')}` : 'Nenhuma comunicação recebida'}</span>;
}

export function StateNotice({ state }: { state: UiState }) {
  const Icon = state.tone === 'danger' || state.tone === 'warning' ? AlertTriangle : state.tone === 'success' ? CheckCircle2 : Radio;
  return <div className={cn('flex items-start gap-3 rounded-md border p-4', toneClasses[state.tone])}><Icon className="mt-0.5 h-5 w-5 shrink-0" /><div><p className="font-semibold">{state.label}</p><p className="mt-1 text-sm opacity-80">{state.detail}</p></div></div>;
}