import { authDict } from './roleta/auth';
import { coreDict } from './roleta/core';
import { gameDict } from './roleta/game';
import { pageDict } from './roleta/page';
import { salesDict } from './roleta/sales';
import type { RoletaDict, RoletaLocale } from './roletaTypes';

export * from './roletaTypes';

/**
 * Dicionário da plataforma /roleta.
 * A chave é sempre o texto original em pt-BR, então pt-BR nunca muda:
 * se faltar tradução, o texto original é exibido.
 */
export const ROLETA_DICT: RoletaDict = {
  ...coreDict,
  ...authDict,
  ...gameDict,
  ...salesDict,
  ...pageDict,
};

export function translate(text: string, locale: RoletaLocale): string {
  if (locale === 'pt-BR') return text;
  return ROLETA_DICT[text]?.[locale] ?? text;
}
