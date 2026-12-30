// Envio de e-mails via conector Resend (gateway Lovable).
// Regras: nunca lança exceção para o chamador (e-mail não bloqueia fluxo),
// idempotente via tabela email_deliveries, nunca loga secrets nem conteúdo sensível.

export const RESEND_FROM = Deno.env.get('RESEND_FROM') || 'IA Roleta <contato@iaroleta.com>';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/resend';

export const isRealEmail = (e?: string | null): e is string =>
  !!e && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e) && !e.toLowerCase().endsWith('@roleta.app');

interface SendParams {
  db: any; // supabase service-role client
  idemKey: string; // chave única por evento (ex.: license:{id}:activated)
  template: string; // ex.: 'license_activated'
  to: string;
  subject: string;
  html: string;
}

// Retorna true se o envio foi feito (ou já tinha sido feito antes).
export async function sendResendEmail(p: SendParams): Promise<boolean> {
  try {
    if (!isRealEmail(p.to)) return false;

    // Idempotência: primeiro a gravar a chave vence; duplicado = já enviado/em andamento
    const { error: insErr } = await p.db.from('email_deliveries').insert({
      idem_key: p.idemKey,
      template: p.template,
      recipient: p.to.toLowerCase(),
      status: 'sending',
    });
    if (insErr) {
      if (insErr.code === '23505') return true; // já tratado
      console.error('email_deliveries insert falhou', insErr.message);
      return false;
    }

    const lovKey = Deno.env.get('LOVABLE_API_KEY');
    const resendKey = Deno.env.get('RESEND_API_KEY');
    if (!lovKey || !resendKey) {
      await markDone(p, 'failed', 'missing_api_key');
      return false;
    }

    const res = await fetch(`${GATEWAY_URL}/emails`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${lovKey}`,
        'X-Connection-Api-Key': resendKey,
      },
      body: JSON.stringify({ from: RESEND_FROM, to: [p.to], subject: p.subject, html: p.html }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.error(`resend falhou [${res.status}]`, body.slice(0, 300));
      await markDone(p, 'failed', `${res.status}: ${body.slice(0, 300)}`);
      return false;
    }

    await markDone(p, 'sent', null);
    return true;
  } catch (err) {
    console.error('sendResendEmail erro', (err as Error)?.message);
    try {
      await markDone(p, 'failed', String((err as Error)?.message || 'unknown').slice(0, 300));
    } catch (_e) { /* best-effort */ }
    return false;
  }
}

async function markDone(p: SendParams, status: string, error: string | null) {
  await p.db
    .from('email_deliveries')
    .update({ status, error, sent_at: status === 'sent' ? new Date().toISOString() : null })
    .eq('idem_key', p.idemKey);
}

// ---------- Templates ----------

type Locale = 'pt-BR' | 'pt-PT' | 'es' | 'en';

export function normalizeLocale(l?: string | null): Locale {
  const v = (l || '').toLowerCase();
  if (v.startsWith('es')) return 'es';
  if (v.startsWith('en')) return 'en';
  if (v === 'pt-pt') return 'pt-PT';
  return 'pt-BR';
}

const PLAN_LABEL: Record<Locale, Record<string, string>> = {
  'pt-BR': { mensal: 'Mensal', anual: 'Anual', vitalicio: 'Vitalício' },
  'pt-PT': { mensal: 'Mensal', anual: 'Anual', vitalicio: 'Vitalício' },
  es: { mensal: 'Mensual', anual: 'Anual', vitalicio: 'De por vida' },
  en: { mensal: 'Monthly', anual: 'Annual', vitalicio: 'Lifetime' },
};

function layout(title: string, bodyHtml: string) {
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#f4f6f8;font-family:Arial,sans-serif;">
  <div style="max-width:520px;margin:0 auto;padding:24px;">
    <div style="background:#0a0f1a;border-radius:12px 12px 0 0;padding:20px 24px;text-align:center;">
      <span style="color:#22d3ee;font-size:20px;font-weight:bold;letter-spacing:1px;">IA ROLETA</span>
    </div>
    <div style="background:#ffffff;border-radius:0 0 12px 12px;padding:28px 24px;color:#111827;">
      <h1 style="font-size:18px;margin:0 0 16px;">${title}</h1>
      ${bodyHtml}
    </div>
    <p style="font-size:11px;color:#9ca3af;text-align:center;margin-top:16px;">IA Roleta · iaroleta.com</p>
  </div></body></html>`;
}

export function licenseActivatedEmail(locale: Locale, plan: string, expiresAt?: string | null) {
  const planLabel = PLAN_LABEL[locale][plan] || plan;
  const validade = expiresAt ? new Date(expiresAt).toLocaleDateString('pt-BR') : null;
  const t = {
    'pt-BR': {
      subject: '✅ Sua licença IA Roleta está ativa',
      title: 'Licença ativada com sucesso!',
      body: `<p>Seu pagamento foi confirmado e sua licença <b>${planLabel}</b> já está ativa.</p>
        ${validade ? `<p>Válida até: <b>${validade}</b></p>` : '<p>Acesso <b>vitalício</b> liberado.</p>'}
        <p style="text-align:center;margin:24px 0;"><a href="https://iaroleta.com/roleta" style="background:#22d3ee;color:#0a0f1a;text-decoration:none;font-weight:bold;padding:12px 28px;border-radius:8px;display:inline-block;">ACESSAR O SISTEMA</a></p>
        <p style="font-size:13px;color:#6b7280;">Entre com o telefone e a senha cadastrados. Se esquecer a senha, use a recuperação na tela de login.</p>`,
    },
    'pt-PT': {
      subject: '✅ A sua licença IA Roleta está ativa',
      title: 'Licença ativada com sucesso!',
      body: `<p>O seu pagamento foi confirmado e a sua licença <b>${planLabel}</b> já está ativa.</p>
        ${validade ? `<p>Válida até: <b>${validade}</b></p>` : '<p>Acesso <b>vitalício</b> liberado.</p>'}
        <p style="text-align:center;margin:24px 0;"><a href="https://iaroleta.com/roleta" style="background:#22d3ee;color:#0a0f1a;text-decoration:none;font-weight:bold;padding:12px 28px;border-radius:8px;display:inline-block;">ACESSE O SISTEMA</a></p>
        <p style="font-size:13px;color:#6b7280;">Entre com o telefone e a senha registados.</p>`,
    },
    es: {
      subject: '✅ Tu licencia IA Roleta está activa',
      title: '¡Licencia activada con éxito!',
      body: `<p>Tu pago fue confirmado y tu licencia <b>${planLabel}</b> ya está activa.</p>
        ${validade ? `<p>Válida hasta: <b>${validade}</b></p>` : '<p>Acceso <b>de por vida</b> liberado.</p>'}
        <p style="text-align:center;margin:24px 0;"><a href="https://iaroleta.com/roleta" style="background:#22d3ee;color:#0a0f1a;text-decoration:none;font-weight:bold;padding:12px 28px;border-radius:8px;display:inline-block;">ACCEDER AL SISTEMA</a></p>
        <p style="font-size:13px;color:#6b7280;">Ingresa con el teléfono y la contraseña registrados.</p>`,
    },
    en: {
      subject: '✅ Your IA Roleta license is active',
      title: 'License activated successfully!',
      body: `<p>Your payment was confirmed and your <b>${planLabel}</b> license is now active.</p>
        ${validade ? `<p>Valid until: <b>${validade}</b></p>` : '<p><b>Lifetime</b> access unlocked.</p>'}
        <p style="text-align:center;margin:24px 0;"><a href="https://iaroleta.com/roleta" style="background:#22d3ee;color:#0a0f1a;text-decoration:none;font-weight:bold;padding:12px 28px;border-radius:8px;display:inline-block;">ACCESS THE SYSTEM</a></p>
        <p style="font-size:13px;color:#6b7280;">Sign in with your registered phone and password.</p>`,
    },
  }[locale];
  return { subject: t.subject, html: layout(t.title, t.body) };
}

export function passwordCodeEmail(code: string) {
  return {
    subject: '🔐 Seu código de recuperação — IA Roleta',
    html: layout(
      'Recuperação de senha',
      `<p>Recebemos um pedido para redefinir a senha da sua conta IA Roleta.</p>
       <p style="text-align:center;margin:24px 0;"><span style="font-size:32px;font-weight:bold;letter-spacing:6px;background:#f3f4f6;padding:12px 24px;border-radius:8px;display:inline-block;">${code}</span></p>
       <p style="font-size:13px;color:#6b7280;">O código vale por 30 minutos. Se você não pediu isso, ignore este e-mail — sua senha não será alterada.</p>`,
    ),
  };
}

export function abandonedCartEmail(name?: string | null) {
  const first = (name || '').trim().split(' ')[0];
  return {
    subject: 'Seu acesso à IA Roleta ficou reservado 🎯',
    html: layout(
      `Falta pouco${first ? `, ${first}` : ''}!`,
      `<p>Você começou a garantir seu acesso à <b>IA Roleta</b>, mas o pagamento não foi concluído.</p>
       <p>Seu PIX/reserva pode expirar. Conclua agora para liberar o sistema imediatamente:</p>
       <p style="text-align:center;margin:24px 0;"><a href="https://iaroleta.com/oferta" style="background:#22d3ee;color:#0a0f1a;text-decoration:none;font-weight:bold;padding:12px 28px;border-radius:8px;display:inline-block;">CONCLUIR MINHA COMPRA</a></p>
       <p style="font-size:13px;color:#6b7280;">Se já pagou, desconsidere este e-mail.</p>`,
    ),
  };
}
