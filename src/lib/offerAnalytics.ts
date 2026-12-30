/**
 * Analytics leve para a oferta internacional.
 * Não adiciona nenhum serviço externo: envia para dataLayer/gtag
 * caso já existam na página, e sempre registra no console em dev.
 */
export type OfferGlobalEvent =
  | 'offer_global_view'
  | 'offer_global_checkout_click'
  | 'offer_global_checkout_unavailable'
  | 'offer_locale_handoff';

export interface OfferEventPayload {
  plan?: string;
  country?: string | null;
  currency?: string | null;
  [key: string]: unknown;
}

export function trackOfferEvent(event: OfferGlobalEvent, payload: OfferEventPayload = {}) {
  const data = { event, ...payload };
  try {
    const w = window as any;
    if (Array.isArray(w.dataLayer)) w.dataLayer.push(data);
    if (typeof w.gtag === 'function') w.gtag('event', event, payload);
    if (typeof w.fbq === 'function' && event === 'offer_global_checkout_click') {
      w.fbq('track', 'InitiateCheckout', payload);
    }
  } catch {
    // no-op
  }
  if (import.meta.env.DEV) console.debug('[offer-analytics]', data);
}
