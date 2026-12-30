import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Crown,
  CalendarCheck,
  ShieldCheck,
  Sparkles,
  Infinity as InfinityIcon,
  Lock,
  Zap,
  BadgePercent,
  ArrowRight,
  CheckCircle2,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { useRoletaLicense } from '@/hooks/useRoletaLicense';
import { useRoletaUpgrade, getUpgradePreview, type UpgradeOffer } from '@/hooks/useRoletaUpgrade';
import { CaktoCheckoutModal } from '@/components/roleta/CaktoCheckoutModal';

/**
 * Mini LP de migração de plano (/upgrade).
 * Acesso restrito: somente assinantes com plano mensal ou anual ativo.
 * `?upgrade_preview=mensal|anual` libera a visualização para testes (dono).
 */
export default function RoletaUpgrade() {
  const navigate = useNavigate();
  const { isLicensed, licensePlan, isLoading, user } = useRoletaLicense();
  const preview = getUpgradePreview();
  const effectivePlan = preview ?? licensePlan;
  const planAllows = isLicensed && (licensePlan === 'mensal' || licensePlan === 'anual' || !!preview);
  // Planos fora do fluxo (ex.: vitalício) ainda podem ter acesso liberado
  // individualmente pelo servidor; nesse caso consultamos a cotação.
  const { quote, loading: quoteLoading, isEligible } = useRoletaUpgrade(isLicensed);
  const allowed = planAllows || !!quote?.eligible;
  const [selected, setSelected] = useState<UpgradeOffer | null>(null);

  const waitingQuote = !!isLicensed && !planAllows && !quote && quoteLoading;

  useEffect(() => {
    if (!isLoading && !waitingQuote && !allowed) {
      navigate(user ? '/autoroleta' : '/autoroleta?upgrade=1', { replace: true });
    }
  }, [isLoading, waitingQuote, allowed, navigate, user]);

  if (isLoading || waitingQuote) {
    return (
      <div className="min-h-[100svh] bg-black flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
      </div>
    );
  }

  if (!allowed) return null;

  const offers: UpgradeOffer[] =
    quote?.offers?.length
      ? quote.offers
      : quote?.checkoutUrl
        ? [{ plan: quote.plan ?? 'upgrade_mensal', targetPlan: 'vitalicio', price: Number(quote.price ?? 0), checkoutUrl: quote.checkoutUrl }]
        : [];

  const lifetime = offers.find((o) => o.targetPlan === 'vitalicio');
  const annual = offers.find((o) => o.targetPlan === 'anual');
  const planLabel = effectivePlan === 'anual' ? 'plano anual' : 'plano mensal';

  return (
    <div className="min-h-[100svh] bg-black text-white overflow-x-hidden">
      {/* fundo decorativo */}
      <div className="pointer-events-none fixed inset-0 max-w-full">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[480px] h-[480px] max-w-full rounded-full bg-amber-500/10 blur-3xl" />
        <div className="absolute bottom-0 right-0 w-72 h-72 rounded-full bg-emerald-500/5 blur-3xl" />
      </div>

      <div className="relative max-w-lg mx-auto px-4 py-6 sm:py-10">
        <button
          type="button"
          onClick={() => navigate('/autoroleta')}
          className="mb-5 flex items-center gap-1.5 text-xs text-white/50 hover:text-white/80 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Voltar para o sistema
        </button>

        {/* Hero */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 mb-4">
            <BadgePercent className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
              Oferta exclusiva de migração
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight">
            Migre de plano <span className="text-amber-400">pagando só a diferença</span>
          </h1>
          <p className="mt-3 text-sm text-white/60 leading-relaxed">
            Você já é assinante do {planLabel}. Tudo o que você já investiu é descontado na
            migração — você não paga nada duas vezes.
          </p>
        </div>

        {/* Vantagens */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5 mb-6">
          <h2 className="text-xs font-bold uppercase tracking-widest text-white/50 mb-4">
            Por que migrar agora
          </h2>
          <ul className="space-y-3.5">
            {[
              {
                icon: BadgePercent,
                color: 'text-amber-400',
                title: 'Desconto do valor já pago',
                desc: 'O que você investiu no plano atual vira crédito na migração.',
              },
              {
                icon: Sparkles,
                color: 'text-emerald-400',
                title: 'Gerenci.app VIP incluso',
                desc: 'Na migração para o vitalício você ganha a licença VIP do Gerenci.app.',
              },
              {
                icon: InfinityIcon,
                color: 'text-amber-400',
                title: 'Acesso sem renovação',
                desc: 'No vitalício você usa para sempre, sem mensalidade e sem limite de sinais.',
              },
              {
                icon: Zap,
                color: 'text-emerald-400',
                title: 'Ativação imediata',
                desc: 'Assim que o pagamento é confirmado, seu novo plano já está ativo.',
              },
            ].map(({ icon: Icon, color, title, desc }) => (
              <li key={title} className="flex items-start gap-3">
                <div className="shrink-0 mt-0.5 flex items-center justify-center w-8 h-8 rounded-lg bg-white/5 border border-white/10">
                  <Icon className={`w-4 h-4 ${color}`} />
                </div>
                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="text-xs text-white/50 leading-relaxed">{desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Ofertas */}
        {isEligible && offers.length > 0 ? (
          <div className="space-y-4 mb-6">
            {lifetime && (
              <div className="relative overflow-hidden rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-950/60 via-black to-amber-950/40 p-5">
                <div className="pointer-events-none absolute -top-10 -right-10 w-40 h-40 rounded-full bg-amber-500/15 blur-2xl" />
                <div className="flex items-center gap-2 mb-1.5">
                  <Crown className="w-4 h-4 text-amber-400" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                    Mais escolhido
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold">Licença Vitalícia</h3>
                <p className="text-xs text-white/60 mt-1 mb-3 leading-relaxed">
                  Acesso para sempre, sinais ilimitados e licença VIP do Gerenci.app.
                </p>
                <ul className="space-y-1.5 mb-4">
                  {['Uso vitalício, sem renovação', 'Gerenci.app VIP incluso', 'Sinais ilimitados'].map((f) => (
                    <li key={f} className="flex items-center gap-2 text-xs text-white/70">
                      <CheckCircle2 className="w-3.5 h-3.5 text-amber-400 shrink-0" /> {f}
                    </li>
                  ))}
                </ul>
                <div className="flex flex-col items-start gap-1 mb-4 min-[380px]:flex-row min-[380px]:items-end min-[380px]:gap-2">
                  <span className="text-3xl font-bold text-amber-400">
                    R$ {Number(lifetime.price).toFixed(2).replace('.', ',')}
                  </span>
                  <span className="text-xs text-white/40 mb-1.5">pagamento único (só a diferença)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(lifetime)}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-3.5 text-sm font-bold text-black uppercase tracking-wide transition-all hover:brightness-110 active:scale-[0.98]"
                >
                  Quero o vitalício <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            {annual && (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/20 p-5">
                <div className="flex items-center gap-2 mb-1.5">
                  <CalendarCheck className="w-4 h-4 text-emerald-400" />
                  <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
                    Mais 12 meses
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold">Plano Anual</h3>
                <p className="text-xs text-white/60 mt-1 mb-3 leading-relaxed">
                  Troque o mês a mês por 1 ano completo de acesso, com economia.
                </p>
                <div className="flex flex-col items-start gap-1 mb-4 min-[380px]:flex-row min-[380px]:items-end min-[380px]:gap-2">
                  <span className="text-2xl font-bold text-emerald-400">
                    R$ {Number(annual.price).toFixed(2).replace('.', ',')}
                  </span>
                  <span className="text-xs text-white/40 mb-1">só a diferença</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(annual)}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-600 px-4 py-3 text-sm font-bold text-black uppercase tracking-wide transition-all hover:brightness-110 active:scale-[0.98]"
                >
                  Migrar para o anual <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}

            <p className="flex items-center justify-center gap-1.5 text-[11px] text-white/40">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Pagamento seguro via PIX • Ativação automática após a confirmação
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center mb-6">
            <Lock className="w-6 h-6 text-white/30 mx-auto mb-3" />
            <p className="text-sm font-semibold mb-1">Migração com desconto indisponível no momento</p>
            <p className="text-xs text-white/50 leading-relaxed">
              A migração pagando só a diferença vale para quem está na primeira metade do plano
              atual. Seu período já passou desse limite — mas você pode renovar ou adquirir um novo
              plano a qualquer momento dentro do sistema.
            </p>
          </div>
        )}

        <p className="text-center text-[10px] text-white/30 leading-relaxed">
          Dúvidas sobre a migração? Fale com nosso suporte dentro do sistema.
        </p>
      </div>

      {selected && (
        <CaktoCheckoutModal
          open
          onClose={() => setSelected(null)}
          url={selected.checkoutUrl}
          planLabel={selected.targetPlan === 'anual' ? 'Migração para o plano anual' : 'Migração para o vitalício'}
          price={Number(selected.price ?? 0)}
          suffix={selected.targetPlan === 'anual' ? '/ano' : 'único'}
        />
      )}
    </div>
  );
}
