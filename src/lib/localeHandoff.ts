/**
 * Handoff de idioma/mercado entre as páginas de oferta e a plataforma /roleta.
 * Isolado: não altera moeda, preço, checkout nem qualquer lógica de negócio.
 * Só carrega uma preferência de UI (idioma/mercado) de uma página para outra.
 */

export const HANDOFF_KEY = 'iaroleta_offer_handoff_v1';

/** Handoff da oferta é considerado válido por 30 dias. */
export const HANDOFF_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export type HandoffSource = 'offer-global' | 'offer-br';

export interface LocaleHandoff {
  /** Pode ser null quando só houver idioma (ex.: ?lang=es) — não inventamos país. */
  market: string | null;
  locale: string;
  source: HandoffSource;
  updatedAt: number;
}

export function writeLocaleHandoff(input: {
  market: string | null;
  locale: string;
  source: HandoffSource;
}) {
  if (!input?.locale) return;
  try {
    const payload: LocaleHandoff = {
      market: input.market ?? null,
      locale: input.locale,
      source: input.source,
      updatedAt: Date.now(),
    };
    localStorage.setItem(HANDOFF_KEY, JSON.stringify(payload));
  } catch {
    // ignore
  }
}

/** Lê o handoff válido; remove silenciosamente dados inválidos ou expirados. */
export function readLocaleHandoff(): LocaleHandoff | null {
  try {
    const raw = localStorage.getItem(HANDOFF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocaleHandoff;
    if (!parsed || typeof parsed.locale !== 'string' || typeof parsed.updatedAt !== 'number') {
      localStorage.removeItem(HANDOFF_KEY);
      return null;
    }
    if (Date.now() - parsed.updatedAt > HANDOFF_MAX_AGE_MS) {
      localStorage.removeItem(HANDOFF_KEY);
      return null;
    }
    return { ...parsed, market: parsed.market ?? null };
  } catch {
    try {
      localStorage.removeItem(HANDOFF_KEY);
    } catch {
      // ignore
    }
    return null;
  }
}

/**
 * Anexa market/lang a uma URL interna (ex.: CTA da oferta para /roleta).
 * Arquitetura pronta para reaproveitar em success/return URLs futuras da Stripe.
 */
export function withLocaleParams(
  url: string,
  opts: { market?: string | null; locale?: string | null },
): string {
  const [path, query = ''] = url.split('?');
  const params = new URLSearchParams(query);
  if (opts.market) params.set('market', opts.market);
  else if (opts.locale) params.set('lang', opts.locale);
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}
