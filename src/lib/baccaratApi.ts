import { supabase } from '@/integrations/supabase/client';

/** API Baccarat (VPS) usa centavos inteiros; a UI fala em reais. Converter só aqui. */
export const brlToCents = (brl: number) => Math.round(brl * 100);
export const centsToBrl = (cents: number) => cents / 100;
export const fmtCents = (c: unknown) =>
  typeof c === 'number' ? (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—';

export type BaccaratCommand = { request_id: string; action: string; data: Record<string, unknown> };

/** Novo comando lógico: o request_id é preservado em novas tentativas. */
export function newCommand(action: string, data: Record<string, unknown>): BaccaratCommand {
  return { request_id: crypto.randomUUID(), action, data };
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  // Sem sessão o servidor recusa (401): nem chama, evita erro no console e tela em branco.
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) throw new Error('unauthorized');
  const { data, error } = await supabase.functions.invoke('baccarat-api', { body });
  if (error) {
    let code = 'baccarat_unavailable';
    try { code = (await (error as any).context?.json())?.error ?? code; } catch { /* keep default */ }
    throw new Error(code);
  }
  if (data && typeof data === 'object' && 'error' in data && (data as any).error) throw new Error(String((data as any).error));
  return data as T;
}

export const getBaccaratState = () => call<Record<string, any>>({ op: 'state' });
export const getBaccaratRounds = (limit = 20) => call<any>({ op: 'rounds', limit });

export const getBaccaratAnalytics = () => call<any>({ op: 'analytics_latest' });
export const getBaccaratAnalyticsStatus = () => call<any>({ op: 'analytics_status' });
export const getBaccaratPatterns = () => call<any>({ op: 'patterns_active' });
export const refreshBaccaratPatterns = () => call<any>({ op: 'patterns_refresh' });

/** Uma nova tentativa reaproveita o mesmo comando (mesmo request_id e conteúdo). */
export async function sendBaccaratCommand(cmd: BaccaratCommand, retries = 1): Promise<any> {
  try { return await call({ op: 'command', command: cmd }); }
  catch (e) {
    if (retries > 0 && (e as Error).message === 'baccarat_unavailable') return sendBaccaratCommand(cmd, retries - 1);
    throw e;
  }
}

const ERRORS: Record<string, string> = {
  real_unavailable: 'Real indisponível no Baccarat.',
  settle_or_review_before_wallet_change: 'Há uma entrada em andamento ou em revisão. Aguarde o resultado dela sair (ou ela ser arquivada) para reiniciar ou editar a banca.',
  service_not_configured: 'Conexão com o Baccarat ainda não configurada.',
  baccarat_unavailable: 'Servidor do Baccarat indisponível. Tente de novo.',
  unauthorized: 'Entre na sua conta para usar o Baccarat.',
};
export const baccaratErrorText = (code: string) => ERRORS[code] ?? `Não foi possível concluir (${code}).`;
