import { useSyncExternalStore } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Preferência de moeda de EXIBIÇÃO do usuário (R$ / US$).
 *
 * Isso NUNCA muda o que é apostado de verdade: a conta 1win do usuário é
 * sempre em reais, o saldo real sempre vem em reais da 1win, e todo o
 * cálculo de stake/gale/ciclo continua em reais por baixo. Este módulo só
 * converte o que é MOSTRADO na tela (Demo, Real, relatórios), usando uma
 * cotação de câmbio buscada automaticamente.
 *
 * `formatBRL`/`formatSignedBRL` em `automatoFormat.ts` leem este estado, então
 * qualquer tela que já usa essas funções passa a respeitar a moeda escolhida
 * sem precisar de nenhuma mudança adicional.
 */

export type DisplayCurrency = 'BRL' | 'USD';

const CURRENCY_STORAGE_KEY = 'iaroleta_display_currency_v1';
const RATE_STORAGE_KEY = 'iaroleta_display_currency_rate_v1';
const RATE_TTL_MS = 60 * 60 * 1000; // 1h: cotação "atualizada" sem bater na API a cada render/reload.

interface CurrencyState {
  currency: DisplayCurrency;
  /** BRL -> USD. null enquanto não carregou (ou se a busca falhou). */
  rate: number | null;
  loading: boolean;
}

let state: CurrencyState = { currency: 'BRL', rate: null, loading: true };
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function setState(partial: Partial<CurrencyState>) {
  state = { ...state, ...partial };
  emit();
}

function readCachedCurrency(): DisplayCurrency | null {
  try {
    const raw = localStorage.getItem(CURRENCY_STORAGE_KEY);
    return raw === 'BRL' || raw === 'USD' ? raw : null;
  } catch {
    return null;
  }
}

function writeCachedCurrency(currency: DisplayCurrency) {
  try {
    localStorage.setItem(CURRENCY_STORAGE_KEY, currency);
  } catch {
    // ignore
  }
}

async function fetchRate(): Promise<number | null> {
  try {
    const raw = localStorage.getItem(RATE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { ts: number; usd: number };
      if (parsed?.ts && Date.now() - parsed.ts < RATE_TTL_MS && parsed.usd > 0) return parsed.usd;
    }
  } catch {
    // ignore
  }
  try {
    const response = await fetch('https://open.er-api.com/v6/latest/BRL');
    if (!response.ok) throw new Error('rate_fetch_failed');
    const data = await response.json();
    const usd = data?.rates?.USD as number | undefined;
    if (!usd || usd <= 0) throw new Error('missing_usd_rate');
    try {
      localStorage.setItem(RATE_STORAGE_KEY, JSON.stringify({ ts: Date.now(), usd }));
    } catch {
      // ignore
    }
    return usd;
  } catch {
    return null;
  }
}

let initPromise: Promise<void> | null = null;

/** Chamar uma vez no boot do app. Idempotente — chamadas extras reaproveitam a mesma promise. */
export function initCurrency(): Promise<void> {
  if (initPromise) return initPromise;
  initPromise = (async () => {
    const cached = readCachedCurrency();
    if (cached) setState({ currency: cached });

    const ratePromise = fetchRate();

    try {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth?.user?.id;
      if (userId) {
        const { data: profile } = await supabase
          .from('autoroleta_profiles')
          .select('display_currency')
          .eq('user_id', userId)
          .maybeSingle();
        const dbCurrency = profile?.display_currency === 'USD' ? 'USD' : profile?.display_currency === 'BRL' ? 'BRL' : null;
        if (dbCurrency) {
          setState({ currency: dbCurrency });
          writeCachedCurrency(dbCurrency);
        }
      }
    } catch {
      // mantém a preferência em cache/local; a tela segue funcionando em BRL por padrão.
    }

    const rate = await ratePromise;
    setState({ rate, loading: false });
  })();
  return initPromise;
}

/** Troca a moeda exibida e persiste a escolha para o usuário logado. */
export async function setDisplayCurrency(currency: DisplayCurrency): Promise<void> {
  setState({ currency });
  writeCachedCurrency(currency);
  try {
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth?.user?.id;
    if (userId) {
      await supabase.from('autoroleta_profiles').update({ display_currency: currency }).eq('user_id', userId);
    }
  } catch {
    // a preferência já está aplicada localmente; a persistência é best-effort.
  }
}

export function subscribeCurrency(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getCurrencySnapshot(): CurrencyState {
  return state;
}

/** Converte um valor em reais para a moeda atualmente escolhida (número puro, sem formatação). */
export function convertFromBRL(valueInBRL: number): number {
  const { currency, rate } = state;
  if (currency === 'USD' && rate) return valueInBRL * rate;
  return valueInBRL;
}

/** Hook para componentes que precisam re-renderizar quando a moeda/cotação muda. */
export function useCurrency() {
  const snapshot = useSyncExternalStore(subscribeCurrency, getCurrencySnapshot, getCurrencySnapshot);
  return { ...snapshot, setCurrency: setDisplayCurrency };
}
