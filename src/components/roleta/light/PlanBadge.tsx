import { Star } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Nomes amigáveis para slugs de plano conhecidos (novos e legados do Cakto). */
const PLAN_LABEL: Record<string, string> = {
  gratis: 'Teste Grátis',
  semestral: 'Semestral',
  anual: 'Anual',
  vitalicio: 'Vitalício',
  mensal: 'Mensal',
  personalizado: 'Personalizado',
};

export function planDisplayLabel(planSlug: string | null | undefined): string {
  if (!planSlug) return 'Teste Grátis';
  return PLAN_LABEL[planSlug] ?? (planSlug.charAt(0).toUpperCase() + planSlug.slice(1));
}

/**
 * Selo do plano atual, sempre visível no cabeçalho do /light.
 * Dourado para Vitalício (reforço de status), neutro para o resto.
 */
export function PlanBadge({ planSlug, onClick }: { planSlug: string | null | undefined; onClick: () => void }) {
  const premium = planSlug === 'vitalicio';
  const label = planDisplayLabel(planSlug);
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Seu plano: ${label}. Toque para ver os planos.`}
      className={cn(
        'flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors',
        premium
          ? 'border-[#c9a227]/50 bg-[#c9a227]/15 text-[#c9a227] hover:bg-[#c9a227]/25'
          : 'border-surface-line bg-surface-muted/60 text-muted-foreground hover:text-foreground'
      )}
    >
      {premium && <Star className="h-3 w-3 shrink-0" fill="currentColor" />}
      <span className="max-w-[90px] truncate sm:max-w-none">{label}</span>
    </button>
  );
}
