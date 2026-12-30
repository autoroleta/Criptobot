import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';

const TRIAL_LIMIT = 3;
// Folga para internet compartilhada, mas corta fábricas de contas.
const IP_DEVICE_LIMIT_24H = 4;
const IP_SIGNAL_LIMIT_24H = 9;
// Mesma identidade (e-mail/telefone) espalhada por N aparelhos = fábrica de contas.
const IDENTITY_DEVICE_LIMIT = 3;
// Mesmo nome repetido na mesma conexão.
const NAME_DEVICE_LIMIT_PER_IP = 4;

const DISPOSABLE_DOMAINS = new Set([
  'mailinator.com', 'yopmail.com', 'tempmail.com', 'temp-mail.org', 'guerrillamail.com',
  'sharklasers.com', '10minutemail.com', 'trashmail.com', 'getnada.com', 'dispostable.com',
  'maildrop.cc', 'mohmal.com', 'fakeinbox.com', 'throwawaymail.com', 'emailtemporario.com.br',
  'tempmail.net', 'mailnesia.com', 'inboxbear.com', 'spam4.me', 'grr.la', 'tmail.ws',
  'mail7.io', 'harakirimail.com', 'inbox.lv', 'moakt.com', 'tempr.email', 'linshiyouxiang.net',
]);

async function sha256(v: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function clientIp(req: Request) {
  const xff = req.headers.get('x-forwarded-for') || '';
  return xff.split(',')[0].trim() || req.headers.get('cf-connecting-ip') || 'unknown';
}

const digits = (v: unknown) => (typeof v === 'string' ? v.replace(/\D/g, '') : '');

// Telefone normalizado (mesma regra do banco): sem 55, sem zeros à esquerda, com nono dígito.
function normPhone(raw: unknown): string | null {
  let d = digits(raw);
  if (!d) return null;
  if (d.length > 11 && d.startsWith('55')) d = d.slice(2);
  while (d.length > 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 10 && /[6-9]/.test(d.charAt(2))) d = `${d.slice(0, 2)}9${d.slice(2)}`;
  return d.slice(0, 11) || null;
}

// Todas as formas em que o telefone pode ter sido gravado historicamente.
function phoneVariants(norm: string | null): string[] {
  if (!norm) return [];
  const set = new Set([norm, `55${norm}`]);
  if (norm.length === 11) {
    const short = `${norm.slice(0, 2)}${norm.slice(3)}`;
    set.add(short);
    set.add(`55${short}`);
  }
  return [...set];
}

// E-mail normalizado: minúsculas, sem "+alias"; pontos ignorados no Gmail.
function normEmail(raw: unknown): string | null {
  const v = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (!v || !/^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(v)) return null;
  const [localRaw, domain] = v.split('@');
  const local = localRaw.split('+')[0];
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    return `${local.replace(/\./g, '')}@gmail.com`;
  }
  return `${local}@${domain}`;
}

const isDisposable = (email: string | null) =>
  !!email && DISPOSABLE_DOMAINS.has(email.split('@')[1] || '');

const normName = (raw: unknown) =>
  typeof raw === 'string' ? raw.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 120) || null : null;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  try {
    const body = await req.json().catch(() => ({}));
    const action = body.action === 'consume' ? 'consume' : 'check';
    const deviceId = typeof body.deviceId === 'string' ? body.deviceId.slice(0, 100) : null;
    const fingerprint = typeof body.fingerprint === 'string' ? body.fingerprint.slice(0, 200) : null;
    const phoneNorm = normPhone(body.phone);
    const phone = digits(body.phone).slice(0, 20) || null;
    const emailNorm = normEmail(body.email);
    const name = normName(body.name);

    if (!deviceId && !fingerprint) {
      return json({ error: 'missing identifiers' }, 400);
    }

    const ipHash = await sha256(clientIp(req) + '|roleta-trial');
    const userAgent = (req.headers.get('user-agent') || '').slice(0, 300);

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    );

    // Casa a MESMA PESSOA por qualquer identificador forte: aparelho, impressão digital,
    // telefone (em todas as variações) e e-mail normalizado.
    // NOTE: o IP é guardado para auditoria mas nunca casa trials sozinho (CGNAT/wifi).
    const filters: string[] = [];
    if (deviceId) filters.push(`device_id.eq.${deviceId}`);
    if (fingerprint) filters.push(`fingerprint.eq.${fingerprint}`);
    if (phoneNorm) {
      filters.push(`phone_norm.eq.${phoneNorm}`);
      for (const v of phoneVariants(phoneNorm)) filters.push(`phone.eq.${v}`);
    }
    if (emailNorm) filters.push(`email_norm.eq.${emailNorm}`);

    const { data: matches, error } = await supabase
      .from('roleta_trial_guard')
      .select('*')
      .or(filters.join(','));

    if (error) {
      console.error('roleta-trial-guard db unavailable', error?.message ?? error);
      // Nunca derruba a tela do usuário: responde de forma degradada.
      return json({
        used: 0,
        remaining: TRIAL_LIMIT,
        limit: TRIAL_LIMIT,
        blocked: false,
        allowed: action !== 'consume',
        degraded: true,
      });
    }

    const rows = matches || [];
    let blocked = rows.some((r: any) => r.blocked);
    let blockedReason: string | null = null;
    let used = rows.reduce((max: number, r: any) => Math.max(max, r.signals_used || 0), 0);

    // Lista de liberados (lan house, família, cliente pagante): nunca bloqueia por conexão.
    let allowlisted = false;
    {
      const orParts: string[] = [];
      if (deviceId) orParts.push(`device_id.eq.${deviceId}`);
      if (phoneNorm) for (const v of phoneVariants(phoneNorm)) orParts.push(`phone.eq.${v}`);
      if (emailNorm) orParts.push(`email.eq.${emailNorm}`);
      if (orParts.length) {
        const { data: allow } = await supabase
          .from('roleta_trial_allowlist')
          .select('id')
          .or(orParts.join(','))
          .limit(1);
        allowlisted = !!(allow && allow.length);
      }
    }

    const markBlocked = (reason: string) => {
      blocked = true;
      blockedReason = reason;
      used = Math.max(used, TRIAL_LIMIT);
    };

    // 1) E-mail descartável: teste grátis não vale para caixa temporária.
    if (!allowlisted && !blocked && isDisposable(emailNorm)) {
      markBlocked('auto: e-mail descartavel');
    }

    // 2) Mesma identidade (e-mail ou telefone) espalhada por vários aparelhos.
    if (!allowlisted && !blocked && (emailNorm || phoneNorm)) {
      const devices = new Set<string>();
      for (const r of rows) {
        const sameIdentity =
          (emailNorm && r.email_norm === emailNorm) ||
          (phoneNorm && (r.phone_norm === phoneNorm || phoneVariants(phoneNorm).includes(r.phone || '')));
        if (sameIdentity && r.device_id) devices.add(r.device_id);
      }
      if (deviceId) devices.add(deviceId);
      if (devices.size >= IDENTITY_DEVICE_LIMIT) {
        markBlocked('auto: mesma identidade em varios aparelhos');
      }
    }

    // 3) Limite por conexão nas últimas 24h — evita dezenas de cadastros no mesmo Wi-Fi.
    if (!allowlisted && !blocked) {
      const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const { data: ipRows } = await supabase
        .from('roleta_trial_guard')
        .select('device_id, signals_used, name')
        .eq('ip_hash', ipHash)
        .gte('created_at', since);

      const ipDevices = new Set(
        (ipRows || []).map((r: any) => r.device_id).filter(Boolean).concat(deviceId ? [deviceId] : []),
      ).size;
      const ipSignals = (ipRows || []).reduce((s: number, r: any) => s + (r.signals_used || 0), 0);

      // 4) Mesmo nome repetido em vários aparelhos da mesma conexão.
      let nameDevices = 0;
      if (name) {
        const set = new Set(
          (ipRows || [])
            .filter((r: any) => normName(r.name) === name && r.device_id)
            .map((r: any) => r.device_id),
        );
        if (deviceId) set.add(deviceId);
        nameDevices = set.size;
      }

      if (ipDevices > IP_DEVICE_LIMIT_24H || ipSignals >= IP_SIGNAL_LIMIT_24H) {
        markBlocked('auto: limite de contas por conexao em 24h');
      } else if (nameDevices >= NAME_DEVICE_LIMIT_PER_IP) {
        markBlocked('auto: mesmo nome em varios aparelhos na mesma conexao');
      }
    }

    if (blockedReason) {
      const ids = rows.map((r: any) => r.id);
      if (ids.length) {
        await supabase
          .from('roleta_trial_guard')
          .update({
            blocked: true,
            blocked_reason: blockedReason,
            blocked_at: new Date().toISOString(),
          })
          .in('id', ids);
      }
    }

    // Dados de identidade que devem ser gravados/completados no registro.
    const identityPatch: Record<string, unknown> = {};
    if (phone) identityPatch.phone = phone;
    if (emailNorm) identityPatch.email = emailNorm;
    if (name) identityPatch.name = name;

    if (action === 'consume') {
      if (blocked || used >= TRIAL_LIMIT) {
        return json({
          used,
          remaining: 0,
          limit: TRIAL_LIMIT,
          blocked: true,
          allowed: false,
          reason: blockedReason,
        });
      }
      used = used + 1;

      const own = rows.find((r: any) => deviceId && r.device_id === deviceId) ||
        rows.find((r: any) => fingerprint && r.fingerprint === fingerprint);

      if (own) {
        await supabase
          .from('roleta_trial_guard')
          .update({
            signals_used: used,
            fingerprint: own.fingerprint || fingerprint,
            device_id: own.device_id || deviceId,
            ip_hash: ipHash,
            phone: own.phone || phone,
            email: own.email || emailNorm,
            name: own.name || name,
            user_agent: userAgent,
          })
          .eq('id', own.id);
      } else {
        await supabase.from('roleta_trial_guard').insert({
          device_id: deviceId,
          fingerprint,
          ip_hash: ipHash,
          user_agent: userAgent,
          signals_used: used,
          ...identityPatch,
        });
      }

      // Sync the counter across every linked record so resets are useless
      const ids = rows.map((r: any) => r.id);
      if (ids.length) {
        await supabase
          .from('roleta_trial_guard')
          .update({ signals_used: used })
          .in('id', ids)
          .lt('signals_used', used);
      }

      return json({
        used,
        remaining: Math.max(0, TRIAL_LIMIT - used),
        limit: TRIAL_LIMIT,
        blocked: used >= TRIAL_LIMIT,
        allowed: true,
      });
    }

    // check: also persist the identity so future attempts are linked
    if (!rows.length) {
      await supabase.from('roleta_trial_guard').insert({
        device_id: deviceId,
        fingerprint,
        ip_hash: ipHash,
        user_agent: userAgent,
        signals_used: 0,
        ...identityPatch,
      });
    } else if (Object.keys(identityPatch).length) {
      const own = rows.find((r: any) => deviceId && r.device_id === deviceId);
      if (own) {
        const patch: Record<string, unknown> = {};
        if (phone && !own.phone) patch.phone = phone;
        if (emailNorm && !own.email) patch.email = emailNorm;
        if (name && !own.name) patch.name = name;
        if (Object.keys(patch).length) {
          await supabase.from('roleta_trial_guard').update(patch).eq('id', own.id);
        }
      }
    }

    return json({
      used,
      remaining: Math.max(0, TRIAL_LIMIT - used),
      limit: TRIAL_LIMIT,
      blocked: blocked || used >= TRIAL_LIMIT,
      allowed: !blocked && used < TRIAL_LIMIT,
      reason: blockedReason,
    });
  } catch (e) {
    console.error('roleta-trial-guard error', e);
    return json({ error: 'internal error' }, 500);
  }
});
