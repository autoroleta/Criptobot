import * as Dialog from '@radix-ui/react-dialog';
import { ArrowDown, ArrowLeft, BrainCircuit, Check, Crown, MessageCircle, ShieldCheck, Sparkles } from 'lucide-react';
import { AutoRoletaMark } from '@/components/roleta/AutoRoletaLogo';
import { planDisplayLabel } from '@/components/roleta/light/PlanBadge';
import { PLAN_FEATURES, PlansComparison } from '@/components/roleta/light/PlansComparison';
import { OPERAI_SUPPORT_WHATSAPP } from '@/components/roleta/TrialExpiredModal';
import { formatPlanPrice, useOperAIPlans, type OperAIPlan } from '@/hooks/useOperAIPlans';
import { cn } from '@/lib/utils';

const FOCUS = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-amber-300';
const SUPPORT_URL = `https://wa.me/${OPERAI_SUPPORT_WHATSAPP}`;
const CARD_INSTALLMENTS = 12;

function accessTerm(plan: OperAIPlan) {
  if (plan.billing_days == null) return plan.slug === 'vitalicio' ? 'Acesso vitalício' : null;
  if (plan.billing_days === 180) return '6 meses de acesso';
  if (plan.billing_days === 365) return '1 ano de acesso';
  return `${plan.billing_days} dias de acesso`;
}

function PlanCard({ plan, featured, current }: { plan: OperAIPlan; featured: boolean; current: boolean }) {
  const term = accessTerm(plan);
  const installment = formatPlanPrice(Math.round(plan.price_cents / CARD_INSTALLMENTS));
  const features = PLAN_FEATURES.filter(({ key }) => plan.features?.[key]);
  const superIA = plan.features?.super_ia;
  const description = featured && superIA && plan.billing_days == null
    ? 'Acesso vitalício à Super I.A.'
    : plan.slug === 'anual' && plan.features?.ia_exclusiva
      ? 'Inclui o motor de I.A. exclusivo do OperAI para suas estratégias.'
      : plan.slug === 'semestral' && plan.features?.demo && plan.features?.real && plan.features?.gerenciamento_avancado
        ? 'Teste estratégias no Demo e use sua configuração de banca no Modo Real.'
        : plan.description || 'Confira os recursos incluídos neste acesso.';
  const href = `${SUPPORT_URL}?text=${encodeURIComponent(`Olá! Quero contratar o plano ${plan.name} do OperAI.`)}`;
  const action = plan.billing_days == null ? `Quero o ${plan.name}` : `Contratar ${plan.name}`;
  const button = cn('flex min-h-12 items-center justify-center gap-2 rounded-xl px-3 py-3 text-center text-sm font-bold transition-colors motion-reduce:transition-none', FOCUS,
    featured ? 'bg-amber-300 text-[#211603] hover:bg-amber-200' : 'border border-slate-500/70 bg-slate-800 text-white hover:bg-slate-700');

  return (
    <article id={featured ? 'operai-plano-destaque' : undefined} tabIndex={featured ? -1 : undefined} className={cn('relative flex h-full min-w-0 scroll-mt-5 flex-col overflow-hidden rounded-[1.625rem] border px-5 pb-6 pt-5 sm:px-6',
      featured ? 'border-amber-300/60 bg-gradient-to-b from-[#2b2116] to-[#151318] shadow-[0_16px_60px_-26px_rgba(251,191,36,0.4)]' : 'border-white/10 bg-[#101219]')}>
      {featured && <div aria-hidden="true" className="absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-amber-200 to-transparent" />}
      <div className="flex min-h-8 flex-wrap items-center gap-2">
        {featured ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-300/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-200"><Crown aria-hidden="true" className="h-3.5 w-3.5" /> Mais completo</span>
        ) : (
          <span className="text-[11px] font-bold uppercase tracking-widest text-slate-300">{plan.features?.ia_exclusiva ? 'Com motor de I.A.' : 'Acesso OperAI'}</span>
        )}
        {current && <span className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-xs font-bold text-emerald-200">Seu plano</span>}
      </div>
      <h3 className="mt-3 break-words text-3xl font-bold tracking-tight text-white">{plan.name}</h3>
      <p className="mt-3 break-words text-sm leading-6 text-slate-300 lg:min-h-[3rem]">{description}</p>
      <div className="pt-5">
        <p className="text-xs font-semibold text-slate-300">Simulação no cartão</p>
        <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="text-lg font-semibold text-slate-200">{CARD_INSTALLMENTS}x de</span>
          <span className={cn('break-words text-[clamp(1.85rem,4vw,2.65rem)] font-bold leading-none tracking-[-0.055em] tabular-nums', featured ? 'text-amber-200' : 'text-white')}>{installment}</span>
        </p>
        <p className="mt-2 text-sm text-slate-300">Valor do plano: {formatPlanPrice(plan.price_cents)}</p>
        {term && <p className="mt-0.5 text-xs leading-5 text-slate-300">{term}</p>}
        <p className="mt-2 text-xs leading-5 text-slate-400">Confirme o parcelamento e o valor final pelo WhatsApp.</p>
        <div className="mt-4">
          {current ? (
            <div className="flex min-h-[3rem] items-center justify-center rounded-xl border border-emerald-300/20 bg-emerald-300/10 px-3 py-3 text-sm font-semibold text-emerald-200">Plano atual</div>
          ) : (
            <a href={href} target="_blank" rel="noopener noreferrer" className={button} aria-label={`${action} pelo WhatsApp (abre em nova aba)`}>
              <MessageCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
              {action}
            </a>
          )}
          <p className="mt-2 min-h-5 text-center text-xs text-slate-400">{!current && 'Contratação pelo WhatsApp'}</p>
        </div>
      </div>
      <div className="mt-4 border-t border-white/10 pt-4">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-300">O que você recebe</p>
        {featured && superIA && (
          <div className="mt-3 flex gap-2.5 rounded-xl border border-amber-300/20 bg-amber-300/[0.07] p-3">
            <Sparkles aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-amber-200" />
            <div><p className="text-sm font-bold text-amber-100">Super I.A.</p><p className="mt-0.5 text-xs leading-5 text-slate-300">Estratégias selecionadas pela equipe, prontas para ativar com a sua gestão.</p></div>
          </div>
        )}
        <ul className="mt-3 grid gap-2">
          {features.filter(({ key }) => !(featured && key === 'super_ia')).map(({ key, label }) => (
            <li key={key} className="flex items-start gap-2.5 text-sm leading-5 text-slate-200"><Check aria-hidden="true" className={cn('mt-0.5 h-4 w-4 shrink-0', featured ? 'text-amber-200' : 'text-emerald-300')} />{label}</li>
          ))}
        </ul>
      </div>
    </article>
  );
}

export function PlansScreen({ open, onClose, currentPlanSlug }: { open: boolean; onClose: () => void; currentPlanSlug: string | null | undefined }) {
  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-[#090b10]" />
        <Dialog.Content className="fixed inset-0 z-[91] overflow-y-auto overscroll-contain bg-[#090b10] font-sans text-white outline-none">
          <PlansContent currentPlanSlug={currentPlanSlug} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function PlansContent({ currentPlanSlug }: { currentPlanSlug: string | null | undefined }) {
  const plans = useOperAIPlans();
  const paidPlans = plans?.filter((plan) => plan.price_cents > 0);
  const featured = paidPlans?.find((plan) => plan.slug === 'vitalicio');
  const paid = featured && paidPlans ? [featured, ...paidPlans.filter((plan) => plan.slug !== featured.slug)] : paidPlans;
  const hasComparison = (paid?.length ?? 0) > 1 && PLAN_FEATURES.some(({ key }) => paid?.some((plan) => plan.features?.[key]));

  return (
    <>
      <header className="border-b border-white/10 bg-[#0c0e15]">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-4 px-4 py-2 sm:px-8">
          <Dialog.Close asChild>
            <button type="button" className={cn('inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-slate-200 hover:bg-white/5 hover:text-white', FOCUS)}>
              <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Voltar
            </button>
          </Dialog.Close>
          <div className="flex items-center gap-2">
            <AutoRoletaMark className="h-8 w-8" />
            <span className="text-base font-bold tracking-tight">OperAI</span>
          </div>
          {currentPlanSlug !== undefined && (
            <p className="hidden rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 sm:block">Seu plano: <strong className="text-white">{planDisplayLabel(currentPlanSlug)}</strong></p>
          )}
        </div>
      </header>
      <main className="relative isolate mx-auto max-w-6xl px-4 pb-10 sm:px-8">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[28rem] bg-[radial-gradient(ellipse_at_80%_0%,rgba(214,153,60,0.14),transparent_65%)]" />
        <div className="grid items-center gap-7 py-9 sm:py-12 lg:grid-cols-[1.7fr_1fr] lg:py-14">
          <div>
            <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-amber-300"><span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-amber-300" /> Planos OperAI</p>
            <Dialog.Title className="mt-3 max-w-[21ch] text-balance text-[clamp(2rem,5vw,3.5rem)] font-bold leading-[1.04] tracking-[-0.045em]">
              Estratégias de roleta e <span className="text-amber-200">gestão da banca</span> no mesmo lugar
            </Dialog.Title>
            <Dialog.Description className="mt-4 max-w-[55ch] text-sm leading-relaxed text-slate-300 sm:text-base">
              Teste no Demo, configure seus limites e compare os planos para escolher quais recursos quer usar no OperAI.
            </Dialog.Description>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1">
              {featured && (
                <a href="#operai-plano-destaque" className={cn('inline-flex min-h-11 items-center gap-2 rounded-lg bg-amber-300 px-3.5 text-sm font-bold text-[#211603] hover:bg-amber-200', FOCUS)}>
                  <Crown aria-hidden="true" className="h-4 w-4" /> Conhecer o {featured.name}
                </a>
              )}
              {hasComparison && (
                <a href="#operai-planos-comparacao" className={cn('inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-bold text-amber-200 hover:text-white', FOCUS)}>
                  Comparar recursos <ArrowDown aria-hidden="true" className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
          {featured?.features?.super_ia && (
            <div className="hidden rounded-3xl border border-amber-200/20 bg-gradient-to-br from-amber-300/10 to-white/[0.02] p-6 lg:block">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-300/20 bg-amber-300/10 text-amber-200"><BrainCircuit aria-hidden="true" className="h-6 w-6" /></div>
              <p className="mt-4 text-xs font-bold uppercase tracking-[0.17em] text-amber-300">Incluída no {featured.name}</p>
              <p className="mt-1 text-xl font-bold text-white">Super I.A.</p>
              <p className="mt-2 text-sm leading-6 text-slate-300">Escolha quais estratégias prontas ativar. A Super I.A. identifica a hora de entrar e segue os limites que você configurou.</p>
            </div>
          )}
        </div>
        <section id="operai-planos-opcoes" aria-labelledby="operai-planos-opcoes-titulo">
          <h2 id="operai-planos-opcoes-titulo" className="sr-only">Escolha seu plano</h2>
          {paid == null ? (
            <p role="status" className="rounded-2xl border border-white/10 bg-[#101219] p-6 text-sm text-slate-300">Carregando os planos…</p>
          ) : paid.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#101219] p-6 text-sm text-slate-300">
              Nenhum plano disponível para exibição no momento. <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className={cn('font-semibold text-amber-200 underline underline-offset-4', FOCUS)}>Consultar o atendimento</a>
            </div>
          ) : (
            <div className={cn('grid gap-4', paid.length > 1 && 'sm:grid-cols-2', paid.length > 2 && 'lg:grid-cols-3')}>
              {paid.map((plan) => <PlanCard key={plan.slug} plan={plan} current={currentPlanSlug === plan.slug} featured={featured?.slug === plan.slug} />)}
            </div>
          )}
        </section>
        {paid && paid.length > 0 && (
          <>
            <div className="mt-5 flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm leading-relaxed text-slate-300">
              <ShieldCheck aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
              <p><strong className="text-white">Demo com saldo simulado.</strong> Apostar no Modo Real envolve risco de perda. O plano dá acesso aos recursos da plataforma e não garante resultados.</p>
            </div>
            <PlansComparison plans={paid} featuredSlug={featured?.slug} />
          </>
        )}
      </main>
    </>
  );
}
