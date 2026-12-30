import { convertFromBRL, getCurrencySnapshot } from './currency';

const brl = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const TABLE_NAMES: Record<string, string> = {
  American_Roulette: 'American Roulette',
  Auto_Roulette_Prag: 'Auto Roulette Pragmatic',
  French_Roulette: 'French Roulette',
  Immersive_Roulette_Deluxe: 'Immersive Roulette Deluxe',
  Mega_Roulette: 'Mega Roulette',
  Prive_Lounge_Roulette: 'Privé Lounge Roulette',
  Vip_Auto_Roulette: 'VIP Auto Roulette',
};

/**
 * Formata um valor que está em reais, convertendo para a moeda de exibição
 * escolhida pelo usuário (R$ ou US$) quando aplicável. O valor de entrada é
 * sempre em reais — a conversão aqui é só para o que aparece na tela; o saldo
 * real, os cálculos de stake/gale/ciclo e as apostas continuam em reais.
 */
export const formatBRL = (value: number) => {
  const amount = Number.isFinite(value) ? value : 0;
  const { currency, rate } = getCurrencySnapshot();
  if (currency === 'USD' && rate) return usd.format(convertFromBRL(amount));
  return brl.format(amount);
};

export const formatSignedBRL = (value: number) => `${value >= 0 ? '+' : '−'}${formatBRL(Math.abs(value))}`;

export const friendlyTableName = (value?: string | null) => {
  if (!value) return 'Mesa não informada';
  return TABLE_NAMES[value] ?? value.split('_').join(' ');
};