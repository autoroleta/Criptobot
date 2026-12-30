import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export type OtpPurpose = 'signup' | 'recovery';
type Result = { ok: boolean; status?: string; phone?: string; email?: string; message?: string; code?: string };

const MESSAGES: Record<string, string> = {
  wait: 'Aguarde um minuto antes de pedir outro código.',
  too_many: 'Muitos pedidos de código. Tente novamente em uma hora.',
  whatsapp_unavailable: 'Não conseguimos enviar pelo WhatsApp agora. Tente de novo em instantes.',
  invalid_code: 'Código inválido ou expirado.',
  phone_taken: 'Este telefone já está vinculado a outra conta.',
  email_taken: 'Este e-mail já possui uma conta. Entre com sua senha.',
  invalid_phone: 'Informe um WhatsApp válido com DDD.',
  wrong_password: 'Senha incorreta. Use a mesma senha do cadastro.',
  invalid_input: 'Confira os dados informados.',
  weak_password: 'Essa senha é fácil demais de adivinhar. Use uma senha mais forte, misturando letras, números e símbolos.',
};

export const NETWORK_MESSAGE = 'Sem conexão com o servidor. Verifique sua internet e tente novamente.';
export const SERVER_MESSAGE = 'Nosso sistema teve uma falha momentânea (não é problema do seu celular). Tente novamente em instantes.';

/** Falha antes de qualquer resposta do servidor (rede/conexão do usuário). */
export const isNetworkError = (e: unknown) => e instanceof FunctionsFetchError;

export async function call(body: Record<string, unknown>, invoke = () => supabase.functions.invoke('operai-whatsapp-otp', { body })): Promise<Result> {
  let { data, error } = await invoke();
  // Uma única retentativa automática, só quando o pedido nem chegou ao servidor e a ação é segura de repetir.
  if (error && isNetworkError(error) && body.action === 'register') {
    await new Promise((r) => setTimeout(r, 1200));
    ({ data, error } = await invoke());
  }
  if (error) {
    if (isNetworkError(error)) return { ok: false, message: NETWORK_MESSAGE };
    let code = '';
    if (error instanceof FunctionsHttpError) { try { code = (await error.context.json())?.error ?? ''; } catch { /* ignore */ } }
    if (MESSAGES[code]) return { ok: false, code, message: MESSAGES[code] };
    return { ok: false, message: error instanceof FunctionsRelayError || error instanceof FunctionsHttpError ? SERVER_MESSAGE : NETWORK_MESSAGE };
  }
  return { ok: true, ...(data ?? {}) };
}

export const sendWhatsappOtp = (purpose: OtpPurpose, identifier: string) => call({ action: 'send', purpose, identifier: identifier.trim() });
export const verifyWhatsappOtp = (purpose: OtpPurpose, identifier: string, code: string, password?: string) =>
  call({ action: 'verify', purpose, identifier: identifier.trim(), code, ...(password ? { password } : {}) });

export const registerWithWhatsapp = (data: { name: string; phone: string; email: string; password: string }) => call({ action: 'register', ...data });

export const changePendingPhone = (email: string, password: string, phone: string) => call({ action: 'change_phone', email: email.trim(), password, phone });
