import { useEffect, useState } from 'react';
import { Check, Globe2, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

const STEPS = [
  'Coletando operações de todos os usuários…',
  'Agrupando estratégias por padrão de entrada…',
  'Calculando retorno sobre o risco (ROI)…',
  'Selecionando os padrões mais consistentes…',
];

const STEP_INTERVAL_MS = 1400;

export function CommunityRankingLoader() {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setStepIndex((prev) => (prev + 1 < STEPS.length ? prev + 1 : prev));
    }, STEP_INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="relative flex h-24 w-24 items-center justify-center">
        <div
          className="absolute inset-0 rounded-full animate-spin"
          style={{
            background: 'conic-gradient(from 0deg, transparent 0deg, hsl(var(--primary) / 0.9) 100deg, transparent 180deg)',
            animationDuration: '2.2s',
          }}
          aria-hidden="true"
        />
        <div className="absolute inset-[3px] rounded-full bg-surface" aria-hidden="true" />
        <div className="absolute inset-0 rounded-full border border-primary/20 animate-pulse-glow" aria-hidden="true" />
        <div className="absolute inset-3 rounded-full border border-dashed border-primary/25" aria-hidden="true" />
        <Globe2 className="relative h-8 w-8 animate-float text-primary" />
        <Sparkles className="absolute -right-1 -top-1 h-4 w-4 text-primary/80" />
      </div>

      <h3 className="mt-6 font-display text-lg font-semibold tracking-tight">Análise global em andamento</h3>
      <p className="mt-1 text-sm text-muted-foreground">Cruzando os dados de toda a comunidade para encontrar os padrões mais consistentes e lucrativos.</p>

      <ul className="mt-6 w-full max-w-sm space-y-2 text-left">
        {STEPS.map((step, index) => {
          const done = index < stepIndex;
          const active = index === stepIndex;
          return (
            <li key={step} className={cn('flex items-center gap-2.5 text-sm transition-colors duration-300', done && 'text-muted-foreground', active && 'text-foreground font-medium', !done && !active && 'text-muted-foreground/40')}>
              <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors duration-300', done && 'border-success bg-success/15 text-success', active && 'border-primary bg-primary/15 text-primary', !done && !active && 'border-border/60')}>
                {done ? <Check className="h-3 w-3" /> : active ? <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" /> : null}
              </span>
              <span className="truncate">{step}</span>
            </li>
          );
        })}
      </ul>

      <div className="relative mt-6 h-1 w-full max-w-sm overflow-hidden rounded-full bg-surface-muted">
        <div className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-gradient-to-r from-transparent via-primary to-transparent animate-shimmer-sweep" />
      </div>
    </div>
  );
}
