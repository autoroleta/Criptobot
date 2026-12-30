import { useEffect, useState } from 'react';

/**
 * Detecção de país por IP + conversão de preço (somente exibição).
 * Isolado: usado apenas pela oferta internacional e pelo redirect de /oferta.
 */

const GEO_CACHE_KEY = 'iaroleta_geo_v1';
const RATE_CACHE_KEY = 'iaroleta_rate_brl_v1';
const DAY_MS = 24 * 60 * 60 * 1000;

export interface GeoInfo {
  country: string | null;
  currency: string | null;
}

interface CachedGeo extends GeoInfo {
  ts: number;
}

const QA_COUNTRY_CURRENCY: Record<string, string> = {
  BR: 'BRL',
  US: 'USD',
  PT: 'EUR',
  ES: 'EUR',
  AR: 'ARS',
  MX: 'MXN',
  GB: 'GBP',
  FR: 'EUR',
  CA: 'CAD',
  AU: 'AUD',
  CL: 'CLP',
  AO: 'AOA',
  CO: 'COP',
  PY: 'PYG',
  UY: 'UYU',
};

function readGeoCache(): GeoInfo | null {
  try {
    const raw = localStorage.getItem(GEO_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedGeo;
    if (!parsed?.ts || Date.now() - parsed.ts > DAY_MS) return null;
    return { country: parsed.country, currency: parsed.currency };
  } catch {
    return null;
  }
}

function writeGeoCache(info: GeoInfo) {
  try {
    localStorage.setItem(GEO_CACHE_KEY, JSON.stringify({ ...info, ts: Date.now() }));
  } catch {
    // ignore
  }
}

/** Override de QA por query string: ?country=US */
export function getCountryOverride(search: string): GeoInfo | null {
  const params = new URLSearchParams(search);
  const c = params.get('country');
  if (!c) return null;
  const country = c.toUpperCase().slice(0, 2);
  return { country, currency: QA_COUNTRY_CURRENCY[country] || 'USD' };
}

/** Busca país por IP com cache de 24h. Retorna null se falhar.
 *  `refresh: true` ignora o cache e consulta o país ATUAL do acesso. */
export async function detectCountry(options?: { refresh?: boolean }): Promise<GeoInfo | null> {
  if (!options?.refresh) {
    const cached = readGeoCache();
    if (cached) return cached;
  }

  const endpoints = [
    async (): Promise<GeoInfo> => {
      const r = await fetch('https://ipapi.co/json/');
      if (!r.ok) throw new Error('ipapi failed');
      const d = await r.json();
      if (!d?.country_code) throw new Error('no country');
      return { country: String(d.country_code).toUpperCase(), currency: d.currency || null };
    },
    async (): Promise<GeoInfo> => {
      const r = await fetch('https://get.geojs.io/v1/ip/country.json');
      if (!r.ok) throw new Error('geojs failed');
      const d = await r.json();
      if (!d?.country) throw new Error('no country');
      const country = String(d.country).toUpperCase();
      return { country, currency: QA_COUNTRY_CURRENCY[country] || null };
    },
  ];

  for (const fetcher of endpoints) {
    try {
      const info = await fetcher();
      writeGeoCache(info);
      return info;
    } catch {
      // tenta o próximo
    }
  }
  return null;
}

/** Cotação BRL -> moeda alvo, com cache de 24h e fallback gracioso. */
async function fetchRate(target: string): Promise<number | null> {
  if (target === 'BRL') return 1;
  try {
    const raw = localStorage.getItem(RATE_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { ts: number; rates: Record<string, number> };
      if (parsed?.ts && Date.now() - parsed.ts < DAY_MS && parsed.rates?.[target]) {
        return parsed.rates[target];
      }
    }
  } catch {
    // ignore
  }

  try {
    const r = await fetch('https://open.er-api.com/v6/latest/BRL');
    if (!r.ok) throw new Error('rates failed');
    const d = await r.json();
    const rates = d?.rates as Record<string, number> | undefined;
    if (!rates || !rates[target]) throw new Error('missing rate');
    try {
      localStorage.setItem(RATE_CACHE_KEY, JSON.stringify({ ts: Date.now(), rates }));
    } catch {
      // ignore
    }
    return rates[target];
  } catch {
    return null;
  }
}

export interface GeoPricing {
  loading: boolean;
  country: string | null;
  currency: string;
  /** true quando o valor é convertido (não BRL original) */
  converted: boolean;
  format: (brlAmount: number) => string;
}

/** Preço estimado na moeda local — apenas para exibição na landing. */
export function useGeoPricing(search: string, currencyOverride?: string | null): GeoPricing {
  const [country, setCountry] = useState<string | null>(null);
  const [currency, setCurrency] = useState<string>('USD');
  const [rate, setRate] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      const override = getCountryOverride(search);
      const info = override || (await detectCountry());
      if (!active) return;

      const forced = currencyOverride ? currencyOverride.toUpperCase() : null;
      const cur = forced || (info?.currency || 'USD').toUpperCase();
      setCountry(info?.country ?? null);
      setCurrency(cur);

      const r = await fetchRate(cur);
      if (!active) return;
      if (r) {
        setRate(r);
      } else if (cur !== 'USD') {
        // fallback gracioso para USD
        const usd = await fetchRate('USD');
        if (!active) return;
        setCurrency('USD');
        setRate(usd);
      }
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [search, currencyOverride]);


  const locale = typeof navigator !== 'undefined' ? navigator.language || 'en-US' : 'en-US';

  const format = (brlAmount: number) => {
    const effectiveRate = rate ?? 1;
    const value = currency === 'BRL' ? brlAmount : brlAmount * effectiveRate;
    const rounded = value >= 100 ? Math.round(value) : Math.round(value * 100) / 100;
    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        maximumFractionDigits: value >= 100 ? 0 : 2,
      }).format(rounded);
    } catch {
      return `${currency} ${rounded}`;
    }
  };

  return { loading, country, currency, converted: currency !== 'BRL' && rate !== null, format };
}
