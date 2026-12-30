import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Lock, Crown, Sparkles, ArrowRight } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { useEntitlements, type Capability } from '@/hooks/useEntitlements';

/**
 * Gate de conversão reutilizável.
 * Regra do produto: nunca esconder função — mostrar tudo e, ao clicar no que o
 * plano não cobre, abrir este modal "exclusiva do plano X" + CTA. Uma única
 * implementação usada em todas as telas (inclusive no modal de criação de
 * estratégia).
 *
 * Arquitetura (controller + provider) para a mesma instância servir o dono
 * (RoletaAutomato, que também precisa do gate) e os componentes filhos:
 *   const gate = useUpgradeGateController(userId, () => setPlansOpen(true));
 *   return <UpgradeGateProvider api={gate.api}>… {gate.modal} …</UpgradeGateProvider>;
 *   // no dono:    if (!gate.api.guard('mode_completo','Modo completo')) return;
 *   // nos filhos: const g = useUpgradeGate(); if (!g.guard('bets_special','Apostas especiais')) return;
 */

// Qual plano mínimo libera cada capacidade (para rotear o CTA).
const CAP_PLAN: Partial<Record<Capability, 'C' | 'D'>> = {
  mode_completo: 'C', ia_all_types: 'C', entry_conditional: 'C', recovery_real_loss: 'C',
  bets_special: 'C', management_advanced: 'C',
  masaniello_gerenci: 'D', community_ranking: 'D', super_ia: 'D',
};

type GateTier = 'C' | 'D';
type GateState = { open: boolean; label: string; tier: GateTier; sublabel?: string; cap?: Capability };

export interface GateApi {
  /** true se liberado; se travado, abre o CTA e devolve false. */
  guard: (cap: Capability, label: string, sublabel?: string) => boolean;
  /** abre o CTA manualmente. */
  open: (label: string, tier: GateTier, sublabel?: string) => void;
  /** permissão pura, sem efeito colateral. */
  can: (cap: Capability) => boolean;
}

const Ctx = createContext<GateApi | null>(null);

export function useUpgradeGate(): GateApi {
  const api = useContext(Ctx);
  if (!api) throw new Error('useUpgradeGate precisa do <UpgradeGateProvider>');
  return api;
}

const PLAN_COPY: Record<GateTier, { badge: string; blurb: string; icon: ReactNode; gold?: boolean }> = {
  C: {
    badge: 'Planos Anual ou Vitalício',
    blurb: 'Libere estratégias de IA em todos os tipos, entradas condicionais, recuperação, apostas especiais e o modo completo.',
    icon: <Sparkles className="h-7 w-7 text-primary" />,
  },
  D: {
    badge: 'Exclusivo do Vitalício',
    blurb: 'Masaniello/Gerenci, ranking da comunidade e a Super IA ficam liberados no acesso vitalício — 100% do sistema, para sempre.',
    icon: <Crown className="h-7 w-7 text-amber-300" />,
    gold: true,
  },
};

/** Dono do estado + do modal. Use no componente que também precisa chamar o gate. */
export function useUpgradeGateController(userId: string | null | undefined, onOpenPlans: () => void) {
  const { can } = useEntitlements(userId);
  const [state, setState] = useState<GateState>({ open: false, label: '', tier: 'C' });

  const open = useCallback((label: string, tier: GateTier, sublabel?: string) => {
    setState({ open: true, label, tier, sublabel });
  }, []);
  const guard = useCallback((cap: Capability, label: string, sublabel?: string) => {
    if (can(cap)) return true;
    setState({ open: true, label, tier: CAP_PLAN[cap] ?? 'C', sublabel, cap });
    return false;
  }, [can]);

  const api = useMemo<GateApi>(() => ({ guard, open, can }), [guard, open, can]);
  const copy = PLAN_COPY[state.tier];
  const isFullMode = state.cap === 'mode_completo';
  const setModalOpen = (value: boolean) => setState((s) => ({ ...s, open: value }));
  const showPlans = () => {
    setModalOpen(false);
    onOpenPlans();
  };

  const modal = (
    <Dialog open={state.open} onOpenChange={setModalOpen}>
      {isFullMode ? (
        <DialogContent className="roleta-theme max-w-sm gap-0 rounded-2xl border-sky-300/20 bg-[#0a1421] p-0 font-sans text-slate-50 shadow-2xl sm:rounded-2xl sm:p-0 [&>button]:p-1 [&>button]:text-slate-200 [&>button]:data-[state=open]:bg-white/10">
          <DialogHeader className="space-y-3 bg-gradient-to-br from-[#133151] via-[#102033] to-[#0a1421] px-5 pb-5 pt-6 text-left sm:px-7 sm:pt-7">
            <span className="inline-flex items-center gap-1.5 self-start rounded-full border border-sky-300/20 bg-sky-300/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-200">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
              Modo Completo
            </span>
            <DialogTitle className="font-display text-[28px] leading-tight sm:text-[32px]">
              Monte suas estratégias de roleta do seu jeito
            </DialogTitle>
            <DialogDescription className="max-w-[36ch] leading-relaxed text-slate-200">
              Use a IA em todos os tipos de entrada, escolha quando a estratégia pode entrar e inclua apostas especiais.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 px-5 pb-4 sm:px-7 sm:pb-5">
            <p className="rounded-xl border border-sky-200/20 bg-[#112337] px-4 py-3 text-sm text-slate-300">
              Disponível nos planos <strong className="font-semibold text-slate-50">Anual e Vitalício</strong>.
            </p>
            <Button type="button" size="lg" className="h-auto min-h-12 w-full whitespace-normal rounded-xl bg-cyan-300 px-3 py-2.5 font-bold text-slate-950 hover:bg-cyan-200 focus-visible:ring-cyan-200" onClick={showPlans}>
              Ver planos do Modo Completo <ArrowRight aria-hidden="true" />
            </Button>
            <div className="flex justify-center border-t border-slate-400/20 pt-2">
              <Button type="button" variant="ghost" className="h-11 rounded-lg px-4 text-sm text-slate-300 hover:bg-white/10 hover:text-white focus-visible:ring-sky-300" onClick={() => setModalOpen(false)}>
                Agora não
              </Button>
            </div>
          </div>
        </DialogContent>
      ) : (
        <DialogContent className="roleta-theme max-w-sm overflow-hidden border-white/10 bg-[#0b1220] p-0 text-foreground shadow-2xl">
          <div className="relative overflow-hidden px-6 pt-6 pb-5 text-center">
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-primary/18 via-primary/5 to-transparent" />
            <div className={`pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full blur-3xl ${copy.gold ? 'bg-amber-300/18' : 'bg-primary/20'}`} />
            <DialogHeader className="relative items-center text-center">
              <span className={`relative flex h-14 w-14 items-center justify-center rounded-2xl ring-1 ${copy.gold ? 'bg-gradient-to-br from-amber-300/30 to-amber-300/10 ring-amber-300/45' : 'bg-gradient-to-br from-primary/30 to-primary/10 ring-primary/40'}`}>
                {copy.icon}
                <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#0b1220] ring-1 ring-white/10">
                  <Lock className="h-3.5 w-3.5 text-muted-foreground" />
                </span>
              </span>
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground ring-1 ring-white/10">
                {copy.badge}
              </span>
              <DialogTitle className="mt-2 font-display text-[21px] font-semibold leading-tight tracking-tight">
                {state.label}
              </DialogTitle>
              <DialogDescription className="mt-1 text-[13px] leading-snug text-muted-foreground">
                {state.sublabel ?? copy.blurb}
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="space-y-2.5 px-6 pb-6">
            <Button size="lg" className="w-full font-semibold" onClick={showPlans}>
              Ver planos e liberar <ArrowRight className="ml-auto" />
            </Button>
            <button type="button" className="mx-auto block text-[12px] text-muted-foreground underline-offset-2 hover:underline" onClick={() => setModalOpen(false)}>
              Agora não
            </button>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );

  return { api, modal };
}

/** Compartilha a instância do gate com os componentes filhos. */
export function UpgradeGateProvider({ api, children }: { api: GateApi; children: ReactNode }) {
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

/**
 * Cadeado visual para marcar uma função travada sem escondê-la. O clique abre o
 * CTA do plano correspondente.
 */
export function LockBadge({ cap, label }: { cap: Capability; label: string }) {
  const gate = useUpgradeGate();
  if (gate.can(cap)) return null;
  const tier = CAP_PLAN[cap] ?? 'C';
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); gate.open(label, tier); }}
      className="inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-muted-foreground ring-1 ring-white/10 hover:bg-white/10"
      title={`${label} — ${tier === 'D' ? 'Vitalício' : 'planos pagos'}`}
    >
      <Lock className="h-3 w-3" /> {tier === 'D' ? 'Vitalício' : 'Pro'}
    </button>
  );
}
