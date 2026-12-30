import { useCallback, useEffect, useState } from 'react';
import {
  MARKET_OPTIONS,
  type OfferLocale,
  type OfferMarket,
} from '@/i18n/offerGlobal';
import { writeLocaleHandoff } from '@/lib/localeHandoff';
import { trackOfferEvent } from '@/lib/offerAnalytics';

/**
 * Idioma/mercado da oferta internacional.
 * Isolado: usado apenas pela página /oferta-global.
 * NÃO influencia moeda/preço — isso continua vindo do geo por IP.
 */

const STORAGE_KEY = 'iaroleta_offer_locale_v1';

const LOCALES: OfferLocale[] = ['en', 'es', 'pt-PT', 'fr'];

export interface OfferLocaleState {
  locale: OfferLocale;
  market: OfferMarket | null;
}

function readStored(): OfferLocaleState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfferLocaleState;
    if (!parsed?.locale || !LOCALES.includes(parsed.locale)) return null;
    return { locale: parsed.locale, market: parsed.market ?? null };
  } catch {
    return null;
  }
}

function writeStored(state: OfferLocaleState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

function fromQuery(search: string): OfferLocaleState | null {
  const params = new URLSearchParams(search);
  const marketParam = params.get('market')?.toUpperCase();
  const option = MARKET_OPTIONS.find((m) => m.market === marketParam);
  if (option) return { locale: option.locale, market: option.market };

  const langParam = params.get('lang');
  if (langParam) {
    const normalized = LOCALES.find((l) => l.toLowerCase() === langParam.toLowerCase());
    if (normalized) return { locale: normalized, market: null };
  }
  return null;
}

export function useOfferLocale(search: string) {
  const [state, setState] = useState<OfferLocaleState>({ locale: 'en', market: null });

  useEffect(() => {
    const next = fromQuery(search) ?? readStored() ?? { locale: 'en' as OfferLocale, market: null };
    setState(next);
    writeStored(next);
    writeLocaleHandoff({ market: next.market, locale: next.locale, source: 'offer-global' });
    trackOfferEvent('offer_locale_handoff', { locale: next.locale, market: next.market });
  }, [search]);

  useEffect(() => {
    document.documentElement.lang = state.locale;
  }, [state.locale]);

  const select = useCallback((market: OfferMarket) => {
    const option = MARKET_OPTIONS.find((m) => m.market === market);
    if (!option) return;
    const next: OfferLocaleState = { locale: option.locale, market: option.market };
    setState(next);
    writeStored(next);
    writeLocaleHandoff({ market: next.market, locale: next.locale, source: 'offer-global' });
  }, []);

  return { ...state, select };
}
