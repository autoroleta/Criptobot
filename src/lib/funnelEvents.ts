// Avisa o ManyLead (funil do Telegram) quando o lead avança no onboarding do OperAI.
// Fase 1: "account_created" (conta criada e confirmada via OTP) -> o ManyLead manda
// a mensagem de parabéns pelo bot do funil. O tg/ref vêm do link do funil
// (/light?ref=<id>&tg=<telegram_id>) e ficam no sessionStorage para sobreviver ao
// cadastro. Nunca quebra o fluxo: qualquer erro é silencioso.

const MANYLEAD_EVENT_URL = 'https://manylead.app/api/public/operai-event';

/** telegram_id do lead do funil, da URL (?tg=) ou do sessionStorage. Vazio se não for lead do funil. */
export function readFunnelTg(): string {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('tg');
    const clean = (fromUrl ?? '').replace(/\D/g, '').slice(0, 19);
    if (clean) {
      try { sessionStorage.setItem('operai_funnel_tg', clean); } catch { /* ignore */ }
      return clean;
    }
    return sessionStorage.getItem('operai_funnel_tg') ?? '';
  } catch {
    return '';
  }
}

/** id da corretora (1win) do funil, da URL (?ref=) ou do sessionStorage. */
export function readFunnelRef(): string {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('ref');
    const clean = (fromUrl ?? '').replace(/\D/g, '').slice(0, 12);
    if (clean) return clean;
    return sessionStorage.getItem('operai_funnel_ref') ?? '';
  } catch {
    return '';
  }
}

// Etapas do onboarding do OperAI reportadas ao ManyLead (para parabéns + follow-up por etapa):
//  - conta_criada:        cadastro enviado (OTP pendente)
//  - acessou:             confirmou o código / fez login (conta liberada) -> dispara os parabéns
//  - demo_usado:          ligou o modo demonstração
//  - corretora_conectada: vinculou o ID da corretora
//  - demo_meta_batida:    o teste (demo) bateu o stop win (ex.: +R$550) -> parabéns + empurrão pro real
export type FunnelEvent = 'conta_criada' | 'acessou' | 'demo_usado' | 'corretora_conectada' | 'account_created' | 'demo_meta_batida';

/** Dispara o evento para o ManyLead. Só age se houver tg (lead vindo do funil). */
export async function emitFunnelEvent(event: FunnelEvent): Promise<void> {
  try {
    const tg = readFunnelTg();
    if (!tg) return; // não veio do funil -> nada a fazer
    const onewin_id = readFunnelRef() || undefined;
    await fetch(MANYLEAD_EVENT_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ event, tg, onewin_id }),
      keepalive: true, // sobrevive se o usuário sair da página logo em seguida
    });
  } catch {
    /* silencioso: o aviso ao funil nunca pode atrapalhar o cadastro */
  }
}
