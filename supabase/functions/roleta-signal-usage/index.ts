// Caminho seguro (service-role) para o lead/uso de sinais.
// Prova de posse por capability token (hash SHA-256 no banco) OU por sessão
// autenticada dona do telefone. Nunca retorna mais de UM registro.
//
// Modelo anti pre-claim:
// - Um device_id NUNCA é, por si só, prova de posse.
// - Cada chamador sem token recebe um registro PRÓPRIO (shadow) com device_id
//   sintético `cap:<uuid>` e uma capability nova. Vários chamadores podem
//   coexistir no mesmo device_id legado: ninguém bloqueia ninguém.
// - O registro legado (device_id original) NUNCA é alterado nem assumido:
//   apenas a contagem de jogadas é COPIADA para o shadow, preservando o trial.
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const digits = (v: unknown, max = 20) => (typeof v === 'string' ? v.replace(/\D/g, '').slice(0, max) : '');
const isEmail = (v: string) => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(v);

function phoneVariants(raw: string): string[] {
  let normalized = digits(raw);
  if (normalized.startsWith('55') && normalized.length > 11) normalized = normalized.slice(2);
  while (normalized.length > 11 && normalized.startsWith('0')) normalized = normalized.slice(1);
  if (normalized.length === 10 && /^[6-9]/.test(normalized.slice(2, 3))) {
    normalized = `${normalized.slice(0, 2)}9${normalized.slice(2)}`;
  }
  normalized = normalized.slice(0, 11);
  if (!normalized) return [];

  const variants = new Set([normalized, `55${normalized}`]);
  if (normalized.length === 11) {
    const withoutNinthDigit = `${normalized.slice(0, 2)}${normalized.slice(3)}`;
    variants.add(withoutNinthDigit);
    variants.add(`55${withoutNinthDigit}`);
  }
  return [...variants];
}

const FIELDS = 'id, device_id, phone, name, email, signals_used';

// Todas as contas de acesso (e-mails de login) ligadas a um e-mail real.
// Cobre conta criada com o próprio e-mail e contas com e-mail virtual do telefone.
async function accountsForEmail(db: any, email: string): Promise<string[]> {
  const logins = new Set<string>();
  const phones = new Set<string>();

  const { data: usageRows } = await db.from('roleta_signal_usage')
    .select('phone').ilike('email', email).limit(20);
  for (const row of usageRows || []) {
    for (const v of phoneVariants(String(row.phone || ''))) phones.add(v);
  }
  const { data: licRows } = await db.from('roleta_licenses')
    .select('phone, auth_user_id').ilike('email', email).limit(20);
  for (const row of licRows || []) {
    for (const v of phoneVariants(String(row.phone || ''))) phones.add(v);
    if (row.auth_user_id) {
      try {
        const { data: u } = await db.auth.admin.getUserById(String(row.auth_user_id));
        const e = String(u?.user?.email || '').toLowerCase();
        if (e) logins.add(e);
      } catch { /* ignora */ }
    }
  }

  // Varre todas as contas: e-mail igual ou e-mail virtual de um telefone ligado.
  const wanted = new Set<string>([email, ...[...phones].map((p) => `${p}@roleta.app`)]);
  for (let page = 1; page <= 30; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 200 });
    const users = data?.users || [];
    if (error || users.length === 0) break;
    for (const u of users) {
      const e = String(u.email || '').toLowerCase();
      if (e && wanted.has(e)) logins.add(e);
    }
    if (users.length < 200) break;
  }
  return [...logins];
}


async function sha256(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function newToken(): string {
  const bytes = new Uint8Array(32); // 256 bits
  crypto.getRandomValues(bytes);
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// rate limit básico em memória (por instância)
const hits = new Map<string, { n: number; reset: number }>();
function rateLimited(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const cur = hits.get(key);
  if (!cur || cur.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    return false;
  }
  cur.n += 1;
  return cur.n > max;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  try {
    const body = await req.json().catch(() => ({}));
    const action = str(body.action, 30);
    const deviceId = str(body.deviceId, 100);
    const token = str(body.token, 128);
    const phone = digits(body.phone);
    const rawEmail = str(body.email, 255).toLowerCase();
    const email = rawEmail && isEmail(rawEmail) ? rawEmail : '';
    const name = str(body.name, 120) || null;

    const db = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    );

    // ---- identidade autenticada (derivada do JWT, nunca do body) ----
    let authPhone: string | null = null;
    const bearer = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') || '';
    if (bearer && bearer !== Deno.env.get('SUPABASE_ANON_KEY')) {
      const { data: userRes } = await db.auth.getUser(bearer);
      const u = userRes?.user;
      if (u) {
        const m = (u.email || '').match(/^(\d{10,13})@roleta\.app$/);
        if (m) authPhone = digits(m[1]);
        if (!authPhone) {
          const { data: lic } = await db.from('roleta_licenses')
            .select('phone').eq('auth_user_id', u.id).limit(1).maybeSingle();
          if (lic?.phone) authPhone = digits(lic.phone);
        }
      }
    }

    // ---- capability: resolvida SOMENTE pelo token (nunca pelo device_id) ----
    let cap:
      | { id: string; device_id: string; record_id: string | null }
      | null = null;
    if (token) {
      const { data } = await db.from('roleta_usage_capabilities')
        .select('id, device_id, record_id')
        .eq('token_hash', await sha256(token))
        .maybeSingle();
      cap = (data as any) ?? null;
    }
    const tokenOk = !!cap;
    if (cap) {
      await db.from('roleta_usage_capabilities')
        .update({ last_seen: new Date().toISOString() }).eq('id', cap.id);
    }

    const loadById = async (id: string) => {
      const { data } = await db.from('roleta_signal_usage').select(FIELDS).eq('id', id).maybeSingle();
      return data;
    };

    // Registro legado (somente LEITURA da contagem, jamais alterado por device_id)
    const legacyUsage = async (): Promise<number> => {
      if (!deviceId) return 0;
      const { data } = await db.from('roleta_signal_usage')
        .select('id, signals_used').eq('device_id', deviceId).maybeSingle();
      return Math.max(0, Number((data as any)?.signals_used) || 0);
    };
    const legacyId = async (): Promise<string | null> => {
      if (!deviceId) return null;
      const { data } = await db.from('roleta_signal_usage')
        .select('id').eq('device_id', deviceId).maybeSingle();
      return (data as any)?.id ?? null;
    };

    // registro autorizado: capability válida OU usuário autenticado dono do telefone
    const loadAuthorized = async () => {
      if (cap?.record_id) return await loadById(cap.record_id);
      if (authPhone) {
        const { data } = await db.from('roleta_signal_usage').select(FIELDS)
          .eq('phone', authPhone).order('created_at', { ascending: false }).limit(1).maybeSingle();
        return data;
      }
      return null;
    };

    const authorized = tokenOk || !!authPhone;

    // Cria um registro PRÓPRIO (shadow) + capability nova, semeando a contagem legada.
    const createOwnRecord = async (patch: Record<string, unknown>, usedOverride?: number) => {
      const seededFrom = await legacyId();
      const seededUsed = usedOverride ?? (await legacyUsage());
      const shadowDeviceId = `cap:${crypto.randomUUID()}`;
      const { data: created } = await db.from('roleta_signal_usage')
        .insert({ device_id: shadowDeviceId, signals_used: seededUsed, ...patch })
        .select(FIELDS).maybeSingle();
      const recordId = (created as any)?.id ?? null;

      if (cap) {
        await db.from('roleta_usage_capabilities')
          .update({ record_id: recordId, seeded_from_record_id: seededFrom, last_seen: new Date().toISOString() })
          .eq('id', cap.id);
        return { record: created, token: null as string | null };
      }
      const t = newToken();
      await db.from('roleta_usage_capabilities').insert({
        device_id: deviceId || shadowDeviceId,
        record_id: recordId,
        token_hash: await sha256(t),
        kind: 'shadow',
        seeded_from_record_id: seededFrom,
        last_seen: new Date().toISOString(),
      });
      return { record: created, token: t };
    };

    switch (action) {
      case 'get': {
        if (!authorized) return json({ record: null });
        return json({ record: await loadAuthorized() });
      }

      case 'bootstrap': {
        // Migração graciosa: qualquer chamador recebe um registro próprio,
        // com a contagem de jogadas copiada do registro legado do device.
        if (tokenOk) return json({ record: await loadAuthorized(), token: null });
        if (!deviceId) return json({ error: 'missing identifier' }, 400);
        const { record, token: issued } = await createOwnRecord({});
        return json({ record, token: issued });
      }

      case 'register_lead': {
        const patch: Record<string, unknown> = {};
        if (phone) patch.phone = phone;
        if (name) patch.name = name;
        if (email) patch.email = email;

        const own = authorized ? await loadAuthorized() : null;
        if (own) {
          await db.from('roleta_signal_usage').update(patch).eq('id', (own as any).id);
          if (cap && !cap.record_id) {
            await db.from('roleta_usage_capabilities').update({ record_id: (own as any).id }).eq('id', cap.id);
          }
          return json({ record: { ...own, ...patch } });
        }
        if (!deviceId && !authPhone) return json({ error: 'missing identifier' }, 400);
        const { record, token: issued } = await createOwnRecord(patch);
        return json({ record, token: issued });
      }

      case 'save_email': {
        if (!email) return json({ error: 'invalid email' }, 400);
        if (!authorized) return json({ error: 'proof_required' }, 403);
        const own = await loadAuthorized();
        if (own) {
          if (!(own as any).email) await db.from('roleta_signal_usage').update({ email }).eq('id', (own as any).id);
          return json({ record: { ...own, email: (own as any).email || email } });
        }
        const { record } = await createOwnRecord({ phone: authPhone || phone || null, email });
        return json({ record });
      }

      case 'sync_usage': {
        if (!authorized) return json({ error: 'proof_required' }, 403);
        const used = Math.max(0, Math.min(999, Number(body.signalsUsed) || 0));
        const own = await loadAuthorized();
        if (own) {
          await db.from('roleta_signal_usage').update({ signals_used: used }).eq('id', (own as any).id);
          return json({ record: { ...own, signals_used: used } });
        }
        const { record } = await createOwnRecord({ phone: authPhone || phone || null }, used);
        return json({ record });
      }

      case 'resolve_login': {
        // Resolve cadastros antigos por todas as variações brasileiras do telefone.
        // O login exato só é devolvido depois de a senha ser validada pelo Auth.
        const password = typeof body.password === 'string' ? body.password : '';
        const attemptedEmail = str(body.attemptedEmail, 255).toLowerCase();
        const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
        if (rateLimited(`login:${ip}`, 10, 10 * 60_000) || rateLimited(`login:p:${phone}`, 5, 10 * 60_000)) {
          return json({ email: null, reason: 'rate_limited' });
        }
        if (!phone || !password) return json({ email: null, reason: 'invalid_credentials' });
        const variants = phoneVariants(phone);
        const { data: usageRows, error: usageError } = await db.from('roleta_signal_usage')
          .select('email').in('phone', variants).not('email', 'is', null).limit(10);
        if (usageError) {
          console.error('resolve_login lookup unavailable', usageError.message);
          return json({ email: null, reason: 'service_unavailable' });
        }
        const candidates = new Set<string>(variants.map((variant) => `${variant}@roleta.app`));
        for (const row of usageRows || []) {
          const candidate = String(row.email || '').trim().toLowerCase();
          if (candidate && isEmail(candidate)) candidates.add(candidate);
        }
        // Contas criadas com e-mail real: resolve pela licença vinculada ao telefone.
        const { data: licenseRows } = await db.from('roleta_licenses')
          .select('email, auth_user_id').in('phone', variants).limit(10);
        for (const lic of licenseRows || []) {
          const candidate = String(lic.email || '').trim().toLowerCase();
          if (candidate && isEmail(candidate)) candidates.add(candidate);
          if (lic.auth_user_id) {
            try {
              const { data: userData } = await db.auth.admin.getUserById(String(lic.auth_user_id));
              const userEmail = String(userData?.user?.email || '').trim().toLowerCase();
              if (userEmail && isEmail(userEmail)) candidates.add(userEmail);
            } catch { /* ignora e segue com os demais candidatos */ }
          }
        }
        const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
          auth: { persistSession: false },
        });

        // Testa pequenos lotes em paralelo para manter compatibilidade com contas
        // antigas sem multiplicar a espera do usuário por cada formato histórico.
        // O navegador já testou o endereço atual. As variantes históricas são
        // verificadas uma por vez para não ampliar uma oscilação do Auth.
        const candidateList = [...candidates]
          .filter((candidate) => candidate !== attemptedEmail)
          .slice(0, 12);
        for (const candidate of candidateList) {
          try {
            const { error } = await anon.auth.signInWithPassword({ email: candidate, password });
            if (!error) return json({ email: candidate });
            const message = String(error.message || '').toLowerCase();
            const transient = error.status === 0
              || error.status >= 500
              || ['fetch', 'network', 'timeout', 'aborted', 'connection'].some((term) => message.includes(term));
            if (transient) return json({ email: null, reason: 'service_unavailable' });
          } catch {
            return json({ email: null, reason: 'service_unavailable' });
          }
        }
        return json({ email: null, reason: 'invalid_credentials' });
      }

      // Já existe conta com esse e-mail? (bloqueio de cadastro duplicado)
      case 'check_email': {
        if (!email) return json({ taken: false });
        const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
        if (rateLimited(`chkmail:${ip}`, 30, 10 * 60_000)) return json({ taken: false, reason: 'rate_limited' });
        const found = await accountsForEmail(db, email);
        return json({ taken: found.length > 0 });
      }

      // Login por e-mail real em contas criadas com e-mail virtual do telefone.
      case 'resolve_login_email': {
        const password = typeof body.password === 'string' ? body.password : '';
        const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
        if (rateLimited(`loginmail:${ip}`, 10, 10 * 60_000) || rateLimited(`loginmail:e:${email}`, 5, 10 * 60_000)) {
          return json({ email: null, reason: 'rate_limited' });
        }
        if (!email || !password) return json({ email: null, reason: 'invalid_credentials' });
        const candidates = (await accountsForEmail(db, email)).filter((c) => c !== email).slice(0, 12);
        const anon = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
          auth: { persistSession: false },
        });
        for (const candidate of candidates) {
          try {
            const { error } = await anon.auth.signInWithPassword({ email: candidate, password });
            if (!error) return json({ email: candidate });
            const message = String(error.message || '').toLowerCase();
            const transient = error.status === 0
              || (error.status ?? 0) >= 500
              || ['fetch', 'network', 'timeout', 'aborted', 'connection'].some((term) => message.includes(term));
            if (transient) return json({ email: null, reason: 'service_unavailable' });
          } catch {
            return json({ email: null, reason: 'service_unavailable' });
          }
        }
        return json({ email: null, reason: 'invalid_credentials' });
      }


      default:
        return json({ error: 'unknown action' }, 400);
    }
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
