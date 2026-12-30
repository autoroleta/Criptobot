import { supabase } from '@/integrations/supabase/client';

/** Origem registrada para o aceite do checkbox de cadastro (somente suporte/atendimento/avisos da conta). */
export const WHATSAPP_SUPPORT_OPT_IN_SOURCE = 'signup_support_checkbox';

/** Metadados de cadastro: o aceite fica guardado no login mesmo quando a confirmação por e-mail atrasa a sessão. */
export const whatsappOptInSignupMetadata = (accepted: boolean) => accepted
  ? { whatsapp_support_opt_in: true, whatsapp_support_opt_in_source: WHATSAPP_SUPPORT_OPT_IN_SOURCE, whatsapp_support_opt_in_at: new Date().toISOString() }
  : { whatsapp_support_opt_in: false };

const inFlight = new Set<string>();

/** Idempotente: só chama o servidor quando há aceite pendente; o servidor marca como aplicado. Nunca envia mensagem. */
export async function syncWhatsappSupportOptIn() {
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  const meta = user?.user_metadata ?? {};
  if (!user || meta.whatsapp_support_opt_in !== true || meta.whatsapp_support_opt_in_synced_at || inFlight.has(user.id)) return;
  inFlight.add(user.id);
  try {
    const { data: result } = await supabase.functions.invoke('operai-support', { body: { action: 'sync_whatsapp_support_opt_in' } });
    if (result?.status === 'synced') await supabase.auth.refreshSession();
  } catch { /* tenta novamente no próximo acesso */ }
  finally { inFlight.delete(user.id); }
}
