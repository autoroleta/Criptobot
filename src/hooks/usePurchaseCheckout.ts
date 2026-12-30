import { useCallback, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useCaktoCheckout, type CaktoPlan } from '@/hooks/useCaktoCheckout';

/**
 * Serviço CENTRAL de compra do IA ROLETA.
 *
 * Regra única de provedor:
 *  - market === 'BR'  -> Cakto (fluxo brasileiro atual, intacto)
 *  - qualquer outro   -> Stripe (edge function `stripe-create-checkout`)
 *
 * Nenhum componente deve conter link de checkout Stripe.
 */

export type PurchasePlan = CaktoPlan; // 'mensal' | 'anual' | 'vitalicio'
export type CheckoutProvider = 'cakto' | 'stripe';

export interface StartCheckoutResult {
  provider: CheckoutProvider;
  /** Preenchido apenas no Brasil: URL para o CaktoCheckoutModal embutido. */
  caktoUrl?: string;
  /** true quando o navegador já foi redirecionado para o Stripe Checkout. */
  redirected?: boolean;
  error?: 'unavailable' | 'not_configured' | 'failed';
}

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'];

function readUtms(): Record<string, string> {
  const utms: Record<string, string> = {};
  try {
    const params = new URLSearchParams(window.location.search);
    UTM_KEYS.forEach((k) => {
      const v = params.get(k);
      if (v) utms[k] = v;
    });
    if (!Object.keys(utms).length) {
      const stored = localStorage.getItem('iaroleta_utms');
      if (stored) {
        const parsed = JSON.parse(stored) as Record<string, string>;
        UTM_KEYS.forEach((k) => {
          if (parsed[k]) utms[k] = parsed[k];
        });
      }
    }
  } catch {
    // ignore
  }
  return utms;
}

interface Options {
  /** Mercado atual da superfície de venda ('BR', 'AR', 'CL', 'ES', 'PT', 'AFRICA'). */
  market: string;
  locale?: string;
  /** Identifica a origem da compra nos metadados (ex: 'roleta-modal'). */
  source: string;
  /** Caminho para onde o Stripe volta se o cliente cancelar. */
  cancelPath?: string;
}

export function usePurchaseCheckout({ market, locale, source, cancelPath }: Options) {
  const isBrazil = (market || 'BR').toUpperCase() === 'BR';
  const provider: CheckoutProvider = isBrazil ? 'cakto' : 'stripe';
  const { links: caktoLinks, loading: caktoLoading } = useCaktoCheckout(isBrazil);
  const [pendingPlan, setPendingPlan] = useState<PurchasePlan | null>(null);

  const startCheckout = useCallback(
    async (plan: PurchasePlan): Promise<StartCheckoutResult> => {
      if (isBrazil) {
        const url = caktoLinks[plan];
        if (!url) return { provider: 'cakto', error: 'unavailable' };
        return { provider: 'cakto', caktoUrl: url };
      }

      setPendingPlan(plan);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const email = sessionData?.session?.user?.email ?? undefined;

        const { data, error } = await supabase.functions.invoke('stripe-create-checkout', {
          body: {
            plan,
            market,
            locale,
            source,
            cancelPath: cancelPath ?? window.location.pathname,
            email: email && !email.endsWith('@roleta.app') ? email : undefined,
            utms: readUtms(),
          },
        });

        if (error || !data?.url) {
          const code =
            data?.error === 'price_not_configured' || data?.error === 'stripe_not_configured'
              ? 'not_configured'
              : 'failed';
          return { provider: 'stripe', error: code };
        }

        window.location.href = data.url as string;
        return { provider: 'stripe', redirected: true };
      } catch {
        return { provider: 'stripe', error: 'failed' };
      } finally {
        setPendingPlan(null);
      }
    },
    [isBrazil, caktoLinks, market, locale, source, cancelPath],
  );

  return {
    provider,
    isBrazil,
    caktoLinks,
    /** No internacional não há links a carregar. */
    loadingLinks: isBrazil ? caktoLoading : false,
    pendingPlan,
    startCheckout,
  };
}
