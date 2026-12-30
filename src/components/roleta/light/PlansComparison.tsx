import { Check, ChevronDown, Minus } from 'lucide-react';
import type { OperAIPlan, OperAIPlanFeatures } from '@/hooks/useOperAIPlans';

export const PLAN_FEATURES = [
  { key: 'demo', label: 'Modo Demo' },
  { key: 'real', label: 'Modo Real' },
  { key: 'gerenciamento_avancado', label: 'Gerenciamento avançado' },
  { key: 'ia_exclusiva', label: 'Motor de I.A. exclusivo' },
  { key: 'super_ia', label: 'Super I.A.' },
  { key: 'ranking_estrategias', label: 'Ranking de estratégias' },
  { key: 'grupo_exclusivo', label: 'Grupo exclusivo' },
  { key: 'estrategia_exclusiva', label: 'Estratégia dos criadores do OperAI' },
] as const satisfies readonly { key: keyof OperAIPlanFeatures; label: string }[];

const questions = [
  {
    title: 'Qual é a diferença entre Demo e Real?',
    answer: 'No Demo você usa saldo simulado para testar estratégias. No Real, as apostas usam o saldo da sua conta 1win. Apostas com dinheiro real envolvem risco de perda.',
  },
  {
    title: 'Como funciona o pagamento em 12x no cartão?',
    answer: 'A simulação divide o preço do plano em 12 parcelas, sem incluir possíveis juros ou taxas. Confirme a disponibilidade e o valor final pelo WhatsApp. O prazo de acesso está indicado em cada plano.',
  },
  {
    title: 'Como faço para contratar um plano?',
    answer: 'Toque no botão do plano que você quer contratar. Ele abre uma conversa com o atendimento no WhatsApp, com o nome do plano na mensagem.',
  },
];

export function PlansComparison({ plans, featuredSlug }: { plans: OperAIPlan[]; featuredSlug: string | undefined }) {
  const features = PLAN_FEATURES.filter(({ key }) => plans.some((plan) => plan.features?.[key]));

  return (
    <>
      {plans.length > 1 && features.length > 0 && (
        <section id="operai-planos-comparacao" className="mt-14 scroll-mt-5 sm:mt-20" aria-labelledby="operai-planos-comparacao-titulo">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Comparativo</p>
          <h3 id="operai-planos-comparacao-titulo" className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">O que cada plano inclui</h3>
          <div role="region" aria-label="Tabela de recursos por plano" tabIndex={0} className="mt-5 overflow-x-auto rounded-2xl border border-white/10 bg-[#101219] focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 bg-white/[0.03]">
                <tr>
                  <th scope="col" className="px-3 py-4 font-semibold text-slate-300 sm:px-6">Recurso</th>
                  {plans.map((plan) => (
                    <th key={plan.slug} scope="col" className={`px-1.5 py-4 text-center text-xs font-bold sm:px-4 sm:text-sm ${plan.slug === featuredSlug ? 'text-amber-200' : 'text-white'}`}>
                      {plan.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {features.map(({ key, label }) => (
                  <tr key={key}>
                    <th scope="row" className="px-3 py-3 text-xs font-medium text-slate-200 sm:px-6 sm:text-sm">{label}</th>
                    {plans.map((plan) => (
                      <td key={plan.slug} className="px-1.5 py-3 text-center sm:px-4">
                        {plan.features?.[key] ? (
                          <><Check aria-hidden="true" className="mx-auto h-4 w-4 text-emerald-300" /><span className="sr-only">Incluído</span></>
                        ) : (
                          <><Minus aria-hidden="true" className="mx-auto h-4 w-4 text-slate-500" /><span className="sr-only">Não incluído</span></>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <section className="mt-14 grid gap-5 sm:mt-20 lg:grid-cols-[1fr_2fr] lg:gap-12" aria-labelledby="operai-planos-duvidas">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Antes de escolher</p>
          <h3 id="operai-planos-duvidas" className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">Dúvidas frequentes</h3>
        </div>
        <div className="divide-y divide-white/10 rounded-2xl border border-white/10 bg-[#101219] px-4 sm:px-6">
          {questions.map(({ title, answer }) => (
            <details key={title} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-sm font-semibold text-slate-100 marker:content-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 [&::-webkit-details-marker]:hidden">
                {title}<ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 text-amber-300 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
              </summary>
              <p className="pb-4 text-sm leading-relaxed text-slate-300">{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
