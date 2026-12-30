/**
 * Tipos base da internacionalização da plataforma /roleta.
 * Isolado do i18n da /oferta-global (storage key e locales próprios).
 */

export type RoletaLocale = 'pt-BR' | 'es' | 'pt-PT' | 'en';

export type RoletaMarket = 'BR' | 'AR' | 'CL' | 'ES' | 'PT' | 'AO' | 'GB' | 'US' | 'FR' | 'AFRICA';

export interface RoletaMarketOption {
  market: RoletaMarket;
  locale: RoletaLocale;
  flag: string;
  label: string;
  short: string;
}

/** pt-BR é sempre o texto-fonte (chave), por isso não aparece nas traduções. */
export type RoletaTranslated = Partial<Record<Exclude<RoletaLocale, 'pt-BR'>, string>>;

export type RoletaDict = Record<string, RoletaTranslated>;

export const ROLETA_MARKETS: RoletaMarketOption[] = [
  { market: 'BR', locale: 'pt-BR', flag: '🇧🇷', label: 'Brasil', short: 'BR' },
  { market: 'AR', locale: 'es', flag: '🇦🇷', label: 'Argentina', short: 'AR' },
  { market: 'CL', locale: 'es', flag: '🇨🇱', label: 'Chile', short: 'CL' },
  { market: 'ES', locale: 'es', flag: '🇪🇸', label: 'España', short: 'ES' },
  { market: 'PT', locale: 'pt-PT', flag: '🇵🇹', label: 'Portugal', short: 'PT' },
  { market: 'AO', locale: 'pt-PT', flag: '🇦🇴', label: 'Angola', short: 'AO' },
  { market: 'GB', locale: 'en', flag: '🇬🇧', label: 'English', short: 'GB' },
  { market: 'US', locale: 'en', flag: '🇺🇸', label: 'USA', short: 'US' },
  // Sem dicionário francês na plataforma: FR cai em inglês, sem quebrar o retorno da oferta.
  { market: 'FR', locale: 'en', flag: '🇫🇷', label: 'Français', short: 'FR' },
  { market: 'AFRICA', locale: 'en', flag: '🌍', label: 'Africa', short: 'AF' },
];

export const ROLETA_LOCALES: RoletaLocale[] = ['pt-BR', 'es', 'pt-PT', 'en'];
