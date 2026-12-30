import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ROLETA_MARKETS, translate, type RoletaLocale, type RoletaMarket } from './roleta';
import { readLocaleHandoff } from '@/lib/localeHandoff';
import { detectCountry } from '@/hooks/useGeoPricing';

/**
 * Idioma da plataforma /roleta.
 * pt-BR é o padrão. Storage próprio — independente da /oferta-global.
 * Não altera país, moeda nem checkout: só o idioma da interface.
 *
 * Prioridade de resolução:
 * A. ?market= / ?lang= na própria /roleta   (source: 'query')
 * B. escolha manual salva na plataforma      (source: 'manual' — nunca sobrescrita por handoff)
 * C. handoff recente vindo da oferta         (source: 'offer')
 * D. fallback pt-BR / BR
 */

const STORAGE_KEY = 'iaroleta_platform_locale_v1';

type PrefSource = 'manual' | 'offer' | 'query';

interface State {
  locale: RoletaLocale;
  market: RoletaMarket;
  source: PrefSource;
}

const DEFAULT_STATE: State = { locale: 'pt-BR', market: 'BR', source: 'offer' };

interface RoletaI18nValue extends State {
  t: (text: string) => string;
  select: (market: RoletaMarket) => void;
}

const RoletaI18nContext = createContext<RoletaI18nValue>({
  ...DEFAULT_STATE,
  t: (text) => text,
  select: () => {},
});

interface StoredState extends State {
  updatedAt?: number;
}

function readStored(): StoredState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredState>;
    const option = ROLETA_MARKETS.find((m) => m.market === parsed?.market);
    if (!option) return null;
    // Formato antigo (sem source): tratamos como escolha manual, para não surpreender.
    const source: PrefSource =
      parsed.source === 'manual' || parsed.source === 'offer' || parsed.source === 'query'
        ? parsed.source
        : 'manual';
    return { locale: option.locale, market: option.market, source, updatedAt: parsed.updatedAt };
  } catch {
    return null;
  }
}

function writeStored(state: State) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, updatedAt: Date.now() }));
  } catch {
    // ignore
  }
}

function fromQuery(): State | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const marketParam = params.get('market')?.toUpperCase();
    const byMarket = ROLETA_MARKETS.find((m) => m.market === marketParam);
    if (byMarket) return { locale: byMarket.locale, market: byMarket.market, source: 'query' };

    const langParam = params.get('lang');
    if (langParam) {
      const byLang = ROLETA_MARKETS.find((m) => m.locale.toLowerCase() === langParam.toLowerCase());
      if (byLang) return { locale: byLang.locale, market: byLang.market, source: 'query' };
    }
  } catch {
    // ignore
  }
  return null;
}

/** Handoff da oferta → estado da plataforma (só idioma/mercado de UI). */
function fromHandoff(): State | null {
  const handoff = readLocaleHandoff();
  if (!handoff) return null;
  const byMarket = handoff.market
    ? ROLETA_MARKETS.find((m) => m.market === handoff.market.toUpperCase())
    : null;
  if (byMarket) return { locale: byMarket.locale, market: byMarket.market, source: 'offer' };
  const byLocale = ROLETA_MARKETS.find(
    (m) => m.locale.toLowerCase() === handoff.locale.toLowerCase(),
  );
  if (byLocale) return { locale: byLocale.locale, market: byLocale.market, source: 'offer' };
  return null;
}

export function RoletaI18nProvider({ children }: { children: ReactNode }) {
  // Estado inicial sempre BR: evita flash internacional e qualquer clique em Stripe
  // antes da confirmação do país atual do acesso.
  const [state, setState] = useState<State>(DEFAULT_STATE);

  useEffect(() => {
    let active = true;

    const stored = readStored();
    const query = fromQuery();

    let candidate: State;
    if (query) {
      candidate = query;
    } else if (stored?.source === 'manual') {
      candidate = { locale: stored.locale, market: stored.market, source: 'manual' };
    } else {
      candidate = fromHandoff() ?? (stored ? { locale: stored.locale, market: stored.market, source: stored.source } : DEFAULT_STATE);
    }

    const applyBrazil = () => {
      setState(DEFAULT_STATE);
      writeStored(DEFAULT_STATE);
    };

    const applyCandidate = () => {
      setState({ locale: candidate.locale, market: candidate.market, source: candidate.source });
      // Query nunca apaga a escolha manual anterior: mantemos o source 'manual' salvo.
      if (query && stored?.source === 'manual') {
        writeStored({ locale: stored.locale, market: stored.market, source: 'manual' });
      } else {
        writeStored(candidate);
      }
    };

    if (candidate.market === 'BR') {
      applyCandidate();
      return () => {
        active = false;
      };
    }

    // Preferência internacional (manual antiga, handoff ou query): só vale se o país
    // ATUAL do acesso for confirmado como não-BR. Falha de geolocalização mantém BR.
    (async () => {
      let info = null;
      try {
        info = await detectCountry({ refresh: true });
      } catch {
        info = null;
      }
      if (!active) return;
      const country = info?.country?.toUpperCase() ?? null;
      if (!country || country === 'BR') {
        applyBrazil();
      } else {
        applyCandidate();
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    document.documentElement.lang = state.locale;
  }, [state.locale]);

  const select = useCallback((market: RoletaMarket) => {
    const option = ROLETA_MARKETS.find((m) => m.market === market);
    if (!option) return;
    const next: State = { locale: option.locale, market: option.market, source: 'manual' };
    setState(next);
    writeStored(next);
  }, []);

  const value = useMemo<RoletaI18nValue>(
    () => ({ ...state, select, t: (text: string) => translate(text, state.locale) }),
    [state, select],
  );

  return <RoletaI18nContext.Provider value={value}>{children}</RoletaI18nContext.Provider>;
}

export function useRoletaI18n() {
  return useContext(RoletaI18nContext);
}

/** Atalho para componentes que só precisam traduzir. */
export function useRoletaT() {
  return useContext(RoletaI18nContext).t;
}
