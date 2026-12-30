import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, AlertTriangle } from 'lucide-react';
import { SpaFooter } from '@/components/SpaFooter';
import { usePurchaseCheckout, type PurchasePlan } from '@/hooks/usePurchaseCheckout';

/**
 * Rotas permanentes de suporte internacional:
 *   /comprar/mensal | /comprar/anual | /comprar/vitalicio
 *
 * Criam imediatamente uma nova Stripe Checkout Session via o fluxo
 * internacional central (usePurchaseCheckout -> stripe-create-checkout)
 * e redirecionam direto para checkout.stripe.com, sem landing page.
 *
 * Defaults internacionais seguros: market US / locale en; a Stripe
 * localiza a moeda via Adaptive Pricing. Source de rastreamento:
 * 'support-direct'. Não interfere no fluxo BR/Cakto.
 */
export default function ComprarRedirect({ plan }: { plan: PurchasePlan }) {
  const { startCheckout } = usePurchaseCheckout({
    market: 'US',
    locale: 'en',
    source: 'support-direct',
    cancelPath: '/oferta-global',
  });
  const [error, setError] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    document.title = 'IA ROLETA — Redirecting to secure checkout…';
    void startCheckout(plan).then((result) => {
      if (!result.redirected) setError(true);
    });
  }, [plan, startCheckout]);

  return (
    <div className="min-h-[100svh] overflow-x-hidden bg-background">
      <div className="flex flex-col items-center justify-center gap-6 p-6 text-center py-12">
        {!error ? (
          <>
            <Loader2 className="h-10 w-10 animate-spin text-primary" aria-hidden />
            <p className="text-sm text-muted-foreground max-w-xs">
              Redirecting to secure checkout… / Redirecionando para o pagamento seguro…
            </p>
          </>
        ) : (
          <>
            <AlertTriangle className="h-10 w-10 text-destructive" aria-hidden />
            <div className="space-y-2">
              <h1 className="text-lg font-semibold text-foreground">
                Checkout unavailable right now
              </h1>
              <p className="text-sm text-muted-foreground max-w-sm">
                Não foi possível iniciar o pagamento agora. Tente novamente pela oferta internacional.
              </p>
            </div>
            <Link
              to="/oferta-global"
              className="text-sm font-medium text-primary underline underline-offset-4"
            >
              Go to /oferta-global
            </Link>
          </>
        )}
      </div>
      <SpaFooter variant="default" compact />
    </div>
  );
}
