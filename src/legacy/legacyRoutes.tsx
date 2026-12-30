import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { PurchasePlan } from '@/hooks/usePurchaseCheckout';

export type LegacyIaRoletaRouteDefinition = {
  path: string;
  owner: 'IA Roleta';
  purpose: 'oferta' | 'comunidade' | 'checkout' | 'upgrade';
  status: 'compatibilidade-comercial';
  Component: LazyExoticComponent<ComponentType<Record<string, never>>>;
};

const RoletaLanding = lazy(() => import('@/legacy/pages/RoletaLanding'));
const RoletaLandingGlobal = lazy(() => import('@/legacy/pages/RoletaLandingGlobal'));
const Comunidade = lazy(() => import('@/legacy/pages/Comunidade'));
const RoletaUpgrade = lazy(() => import('@/legacy/pages/RoletaUpgrade'));

function lazyCheckout(plan: PurchasePlan) {
  return lazy(async () => {
    const module = await import('@/legacy/pages/ComprarRedirect');
    return { default: () => <module.default plan={plan} /> };
  });
}

const ComprarMensal = lazyCheckout('mensal');
const ComprarAnual = lazyCheckout('anual');
const ComprarVitalicio = lazyCheckout('vitalicio');

/**
 * Manifesto executável das URLs do IA Roleta ainda preservadas neste domínio.
 * Todas carregam sob demanda e permanecem fora da navegação do AutoRoleta.
 */
export const LEGACY_IA_ROLETA_ROUTES: LegacyIaRoletaRouteDefinition[] = [
  { path: '/oferta', owner: 'IA Roleta', purpose: 'oferta', status: 'compatibilidade-comercial', Component: RoletaLanding },
  { path: '/roleta/oferta', owner: 'IA Roleta', purpose: 'oferta', status: 'compatibilidade-comercial', Component: RoletaLanding },
  { path: '/oferta-global', owner: 'IA Roleta', purpose: 'oferta', status: 'compatibilidade-comercial', Component: RoletaLandingGlobal },
  { path: '/roleta/oferta-global', owner: 'IA Roleta', purpose: 'oferta', status: 'compatibilidade-comercial', Component: RoletaLandingGlobal },
  { path: '/global', owner: 'IA Roleta', purpose: 'oferta', status: 'compatibilidade-comercial', Component: RoletaLandingGlobal },
  { path: '/comunidade', owner: 'IA Roleta', purpose: 'comunidade', status: 'compatibilidade-comercial', Component: Comunidade },
  { path: '/comprar/mensal', owner: 'IA Roleta', purpose: 'checkout', status: 'compatibilidade-comercial', Component: ComprarMensal },
  { path: '/comprar/anual', owner: 'IA Roleta', purpose: 'checkout', status: 'compatibilidade-comercial', Component: ComprarAnual },
  { path: '/comprar/vitalicio', owner: 'IA Roleta', purpose: 'checkout', status: 'compatibilidade-comercial', Component: ComprarVitalicio },
  { path: '/upgrade', owner: 'IA Roleta', purpose: 'upgrade', status: 'compatibilidade-comercial', Component: RoletaUpgrade },
];
