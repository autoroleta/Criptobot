// CripToBot — OTP de WhatsApp (cadastro e recuperação) via Evolution. Único arquivo (deps _shared inline).
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';

// ---- phone.ts (inline) ----
function brNormalizePhone(raw: string | null | undefined): string {
  let p = String(raw || '').replace(/\D/g, '');
  if (!p) return '';
  if (p.startsWith('55') && p.length > 11) p = p.slice(2);
  while (p.length > 11 && p.startsWith('0')) p = p.slice(1);
  if (p.length === 11 && p.startsWith('0')) p = p.slice(1);
  if (p.length === 10 && /^[6-9]/.test(p.slice(2, 3))) p = `${p.slice(0, 2)}9${p.slice(2)}`;
  return p.slice(0, 11);
}
function phoneVariants(raw: string | null | undefined): string[] {
  const n = brNormalizePhone(raw);
  if (!n) return [];
  const set = new Set<string>([n, `55${n}`]);
  if (n.length === 11) { const w = `${n.slice(0, 2)}${n.slice(3)}`; set.add(w); set.add(`55${w}`); }
  return [...set];
}

// ---- evolution.ts (inline, mínimo; URL/instância com padrão, chave só por segredo) ----
function evoCfg() {
  const url = (Deno.env.get('EVOLUTION_API_URL') ?? 'https://whatsapp.operai.lat').replace(/\/+$/, '');
  const key = Deno.env.get('EVOLUTION_API_KEY') || Deno.env.get('VOLUTION_API_KEY') || '';
  const instance = Deno.env.get('EVOLUTION_INSTANCE_NAME') ?? 'OPERAI';
  if (!url || !key || !instance) return null;
  return { url, key, instance };
}
function evoNormalizePhone(raw: unknown): string | null {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  let d = String(raw).split('@')[0].split(':')[0].replace(/\D/g, '');
  if (!d) return null;
  if (d.length === 10 || d.length === 11) d = `55${d}`;
  if (d.length < 12 || d.length > 15) return null;
  return d;
}
const maskPhone = (p: string | null | undefined) => (p ? `${p.slice(0, 4)}****${p.slice(-2)}` : '—');
async function evoPost(path: string, body: unknown): Promise<{ ok: true; id: string | null } | { ok: false; error: string }> {
  const c = evoCfg();
  if (!c) return { ok: false, error: 'evolution_not_configured' };
  try {
    const res = await fetch(`${c.url}${path}/${encodeURIComponent(c.instance)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: c.key },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    const text = await res.text();
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}: ${text.replace(/https?:\/\/[^\s"<>]+/g, '[URL]').split(c.key).join('[KEY]').slice(0, 300)}` };
    let id: string | null = null;
    try { const j = JSON.parse(text); id = j?.key?.id ?? j?.data?.key?.id ?? null; } catch { /* ignore */ }
    return { ok: true, id };
  } catch (e) {
    return { ok: false, error: e instanceof Error && e.name === 'TimeoutError' ? 'Tempo de envio excedido; entrega não confirmada.' : 'network_error' };
  }
}
const sendText = (phone: string, text: string) => evoPost('/message/sendText', { number: phone, text });
const toE164 = evoNormalizePhone;
const normBr = brNormalizePhone;


// Números de teste liberados a repetir em várias contas (funil interno). Vazio = regra normal para todos.
const PHONE_WHITELIST = new Set(['34988396676', '3488396676', '5534988396676', '553488396676']);
const isPhoneWhitelisted = (phone: string) => phoneVariants(phone).some((v) => PHONE_WHITELIST.has(v));

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const maskEmail = (e?: string | null) => {
  if (!e || !e.includes('@')) return null;
  const [u, d] = e.toLowerCase().split('@');
  return `${u.slice(0, 2)}***@${d}`;
};
// Registro permanente de falhas (diagnóstico); nunca bloqueia a resposta.
async function logFailure(action: string, stage: string, code: string, email?: string | null, detail?: unknown, status?: number) {
  try {
    const d = detail == null ? null : String((detail as { message?: string })?.message ?? detail).slice(0, 500);
    await db.from('operai_signup_failures').insert({ action, stage, error_code: code, detail: d, email_masked: maskEmail(email), http_status: status ?? null });
  } catch (e) { console.error('log failure failed', (e as Error)?.message); }
}

const CODE_TTL_MS = 10 * 60_000;
const RESEND_GAP_MS = 60_000;
const MAX_SENDS_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

const Body = z.object({
  action: z.enum(['send', 'verify']),
  purpose: z.enum(['signup', 'recovery']),
  identifier: z.string().trim().email().max(254), // sempre o e-mail da conta; o código vai ao WhatsApp cadastrado nela
  code: z.string().regex(/^\d{6}$/).optional(),
  password: z.string().min(6).max(128).optional(),
});

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function findUser(identifier: string) {
  const isEmail = identifier.includes('@');
  const { data, error } = await db.rpc('operai_find_auth_user', {
    p_email: isEmail ? identifier.toLowerCase() : null,
    p_phone_variants: isEmail ? null : phoneVariants(identifier),
  });
  if (error) { console.error('find_user failed', error.message); await logFailure('lookup', 'find_user', error.code || 'find_user_failed', identifier, error.message, 500); return null; }
  return (Array.isArray(data) ? data[0] : data) as { id: string; email: string; phone: string | null; email_confirmed_at: string | null } | undefined ?? null;
}

// Conta ainda não confirmada: prova de posse = senha correta (GoTrue confere a senha antes da confirmação).
async function passwordMatchesUnconfirmed(email: string, password: string) {
  const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false } });
  const { data, error } = await anon.auth.signInWithPassword({ email, password });
  if (data?.session) { await anon.auth.signOut().catch(() => {}); return false; }
  return !!error && ((error as { code?: string }).code === 'email_not_confirmed' || /not confirmed/i.test(error.message));
}

async function setPendingPhone(userId: string, phone: string, name?: string) {
  if (!isPhoneWhitelisted(phone)) {
    const { data: taken } = await db.from('profiles').select('user_id').in('phone', phoneVariants(phone)).neq('user_id', userId).limit(1);
    if (taken?.length) return 'phone_taken';
  }
  const { data: au } = await db.auth.admin.getUserById(userId);
  const meta = (au?.user?.user_metadata ?? {}) as Record<string, unknown>;
  await db.auth.admin.updateUserById(userId, { user_metadata: { ...meta, phone, ...(name ? { name } : {}) } });
  const prof = await db.from('profiles').update({ phone, ...(name ? { name } : {}), updated_at: new Date().toISOString() }).eq('user_id', userId);
  if (prof.error) return prof.error.code === '23505' ? 'phone_taken' : 'unavailable';
  return null;
}

Deno.serve(async (req) => {
  try { return await handle(req); } catch (e) {
    console.error('unhandled', (e as Error)?.message);
    await logFailure('unknown', 'unhandled', 'exception', null, e, 500);
    return json({ error: 'unavailable' }, 500);
  }
});

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const raw = await req.json().catch(() => null);
  // Corrigir o WhatsApp de uma conta ainda não confirmada (evita o lead criar uma 2ª conta).
  if (raw?.action === 'change_phone') {
    const C = z.object({ email: z.string().trim().email().max(254), password: z.string().min(6).max(128), phone: z.string() }).safeParse(raw);
    if (!C.success) return json({ error: 'invalid_input' }, 400);
    const email = C.data.email.toLowerCase();
    const phone = normBr(C.data.phone);
    if (phone.length < 10 || !toE164(phone)) return json({ error: 'invalid_phone' }, 400);
    const u = await findUser(email);
    if (!u) return json({ error: 'wrong_password' }, 403);
    if (u.email_confirmed_at) return json({ status: 'already_confirmed' });
    if (!(await passwordMatchesUnconfirmed(email, C.data.password))) return json({ error: 'wrong_password' }, 403);
    const err = await setPendingPhone(u.id, phone);
    if (err) return json({ error: err }, err === 'phone_taken' ? 409 : 500);
    return json({ status: 'phone_updated' });
  }
  // Cadastro: cria a conta sem confirmação; ela só passa a entrar após o código do WhatsApp.
  if (raw?.action === 'register') {
    const R = z.object({ name: z.string().trim().min(2).max(100), phone: z.string(), email: z.string().trim().email().max(254), password: z.string().min(6).max(128) }).safeParse(raw);
    if (!R.success) return json({ error: 'invalid_input' }, 400);
    const email = R.data.email.toLowerCase();
    const phone = normBr(R.data.phone);
    if (phone.length < 10 || !toE164(phone)) return json({ error: 'invalid_phone' }, 400);
    const existing = await findUser(email);
    if (!isPhoneWhitelisted(phone)) {
      const { data: taken } = await db.from('profiles').select('user_id').in('phone', phoneVariants(phone)).limit(1);
      if (taken?.length && taken[0].user_id !== existing?.id) return json({ error: 'phone_taken' }, 409);
    }
    if (existing) {
      // Mesmo e-mail ainda não confirmado + mesma senha: retoma o cadastro com os dados novos, sem 2ª conta.
      if (!existing.email_confirmed_at && await passwordMatchesUnconfirmed(email, R.data.password)) {
        const err = await setPendingPhone(existing.id, phone, R.data.name);
        if (err) { if (err !== 'phone_taken') await logFailure('register', 'resume_profile', err, email, null, 500); return json({ error: err }, err === 'phone_taken' ? 409 : 500); }
        return json({ status: 'registered' });
      }
      return json({ error: 'email_taken' }, 409);
    }
    const now = new Date().toISOString();
    const created = await db.auth.admin.createUser({ email, password: R.data.password, email_confirm: false, user_metadata: {
      name: R.data.name, phone, email, whatsapp_support_opt_in: true, whatsapp_support_opt_in_source: 'signup_whatsapp_required', whatsapp_support_opt_in_at: now } });
    if (created.error || !created.data.user) {
      console.error('register failed', created.error?.message);
      const taken = /already|exists|registered/i.test(created.error?.message ?? '');
      const authCode = (created.error as { code?: string })?.code;
      const weak = authCode === 'weak_password' || /weak.*password|password.*weak|easy to guess/i.test(created.error?.message ?? '');
      if (!taken) await logFailure('register', 'create_account', authCode || 'create_failed', email, created.error?.message ?? 'no user', created.error ? 409 : 500);
      return json({ error: taken ? 'email_taken' : weak ? 'weak_password' : 'unavailable' }, created.error ? 409 : 500);
    }
    const prof = await db.from('profiles').upsert({ user_id: created.data.user.id, name: R.data.name, phone, email }, { onConflict: 'user_id' });
    if (prof.error) { if (prof.error.code !== '23505') await logFailure('register', 'save_profile', prof.error.code || 'profile_failed', email, prof.error.message, 500); await db.auth.admin.deleteUser(created.data.user.id); return json({ error: prof.error.code === '23505' ? 'phone_taken' : 'unavailable' }, prof.error.code === '23505' ? 409 : 500); }
    return json({ status: 'registered' });
  }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) return json({ error: 'invalid_input' }, 400);
  const { action, purpose, identifier, code, password } = parsed.data;
  const now = Date.now();

  const user = await findUser(identifier);

  if (action === 'send') {
    const generic = { status: 'sent_if_exists' };
    if (!user) return json(generic);
    if (purpose === 'signup' && user.email_confirmed_at) return json({ status: 'already_confirmed' });
    const phone = toE164(user.phone ?? '');
    if (!phone) return json({ status: 'no_phone' });
    const { data: recent } = await db.from('operai_whatsapp_otps').select('created_at')
      .eq('user_id', user.id).eq('purpose', purpose).gte('created_at', new Date(now - 3600_000).toISOString())
      .order('created_at', { ascending: false });
    if (recent?.length && now - Date.parse(recent[0].created_at) < RESEND_GAP_MS) return json({ error: 'wait' }, 429);
    if ((recent?.length ?? 0) >= MAX_SENDS_PER_HOUR) return json({ error: 'too_many' }, 429);

    const otp = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0');
    // invalida códigos anteriores
    await db.from('operai_whatsapp_otps').update({ used_at: new Date(now).toISOString() }).eq('user_id', user.id).eq('purpose', purpose).is('used_at', null);
    const ins = await db.from('operai_whatsapp_otps').insert({
      user_id: user.id, purpose, phone_e164: phone, code_hash: await sha256(`${user.id}:${otp}`), expires_at: new Date(now + CODE_TTL_MS).toISOString(),
    });
    if (ins.error) { console.error('otp insert failed', ins.error.message); await logFailure('send', 'save_code', ins.error.code || 'otp_insert_failed', identifier, ins.error.message, 500); return json({ error: 'unavailable' }, 500); }
    const text = purpose === 'signup'
      ? `OperAI: seu código para confirmar a conta é *${otp}*. Ele vale por 10 minutos. Não compartilhe com ninguém.`
      : `OperAI: seu código para trocar a senha é *${otp}*. Ele vale por 10 minutos. Se não foi você, ignore esta mensagem.`;
    const r = await sendText(phone, text);
    if (!r.ok) { console.error('whatsapp send failed', r.error); await logFailure('send', 'send_whatsapp', 'whatsapp_unavailable', identifier, r.error, 502); return json({ error: 'whatsapp_unavailable' }, 502); }
    return json({ status: 'sent', phone: maskPhone(phone) });
  }

  // verify
  if (!code) return json({ error: 'invalid_input' }, 400);
  if (purpose === 'recovery' && !password) return json({ error: 'invalid_input' }, 400);
  if (!user) return json({ error: 'invalid_code' }, 400);
  // Aceita qualquer código ativo (WhatsApp ou e-mail); reenvios do e-mail podem gerar mais de um.
  const { data: rows } = await db.from('operai_whatsapp_otps').select('id,code_hash,attempts,expires_at')
    .eq('user_id', user.id).eq('purpose', purpose).is('used_at', null).gt('expires_at', new Date(now).toISOString())
    .order('created_at', { ascending: false }).limit(5);
  const active = (rows ?? []).filter((r) => r.attempts < MAX_ATTEMPTS);
  if (!active.length) return json({ error: 'invalid_code' }, 400);
  const hash = await sha256(`${user.id}:${code}`);
  const match = active.find((r) => r.code_hash === hash);
  if (!match) {
    await db.from('operai_whatsapp_otps').update({ attempts: active[0].attempts + 1 }).eq('id', active[0].id);
    for (const r of active.slice(1)) await db.from('operai_whatsapp_otps').update({ attempts: r.attempts + 1 }).eq('id', r.id);
    return json({ error: 'invalid_code' }, 400);
  }
  await db.from('operai_whatsapp_otps').update({ used_at: new Date(now).toISOString() }).eq('user_id', user.id).eq('purpose', purpose).is('used_at', null);
  const viaEmail = (await db.from('operai_whatsapp_otps').select('phone_e164').eq('id', match.id).maybeSingle()).data?.phone_e164 === 'email';

  // O número recebeu o código: vale como confirmação da conta e aceite do WhatsApp (escolha feita pelo usuário).
  const { data: authUser } = await db.auth.admin.getUserById(user.id);
  const meta = (authUser?.user?.user_metadata ?? {}) as Record<string, unknown>;
  const optInMeta = viaEmail || meta.whatsapp_support_opt_in === true ? {} : {
    whatsapp_support_opt_in: true, whatsapp_support_opt_in_source: `whatsapp_otp_${purpose}`, whatsapp_support_opt_in_at: new Date(now).toISOString(),
  };
  const upd = await db.auth.admin.updateUserById(user.id, {
    email_confirm: true,
    ...(purpose === 'recovery' ? { password } : {}),
    user_metadata: { ...meta, ...optInMeta, ...(viaEmail ? {} : { whatsapp_verified_at: new Date(now).toISOString() }) },
  });
  if (upd.error) { console.error('update user failed', upd.error.message); await logFailure('verify', 'confirm_account', upd.error.code || 'update_failed', identifier, upd.error.message, 500); return json({ error: 'unavailable' }, 500); }
  return json({ status: 'verified', email: user.email });
}
