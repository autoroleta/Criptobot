// FastPlay_Bot — tela de automação do CripTrade (módulo FastTrade), DENTRO do
// OperAI. Acessada por navegação interna (não abre o site do jogo criptrade.lat).
export const FASTPLAY_BOT_PATH = '/fasttrade';
export const FASTPLAY_BOT_LABEL = 'FastPlay_Bot';

// Site externo do jogo CripTrade (abre em nova aba, fora do OperAI).
export const CRIPTRADE_SITE_URL = 'https://criptrade.lat';
export function openCriptradeSite() {
  window.open(CRIPTRADE_SITE_URL, '_blank', 'noopener,noreferrer');
}
