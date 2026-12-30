import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { admin, requireUser } from '../_shared/iautobetCore.ts';

const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const db = admin();
  let caller;
  try { caller = await requireUser(req, db); } catch { return reply({ error: 'auth_required' }, 401); }
  if (!caller) return reply({ error: 'auth_required' }, 401);
  const { data: isAdmin } = await db.rpc('has_role', { _user_id: caller.id, _role: 'admin' });
  if (!isAdmin) return reply({ error: 'forbidden' }, 403);

  const body = await req.json().catch(() => ({}));
  const action = String(body.action || 'list');

  if (action === 'list') {
    const users: any[] = [];
    for (let page = 1; page <= 50; page++) {
      const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) return reply({ error: 'Não foi possível listar usuários.' }, 503);
      users.push(...data.users);
      if (data.users.length < 1000) break;
    }
    const [profiles, accounts, access, trials, bots, licenses, roles, idRows] = await Promise.all([
      db.from('autoroleta_profiles').select('user_id, name, phone, email'),
      db.from('iautobet_accounts').select('user_id, username, connected, last_balance, balance_confirmed_at, last_error').eq('house', '1win'),
      db.from('iautobet_real_access').select('user_id, enabled'),
      db.from('operai_trials').select('user_id, started_at, ends_at, connect_bonus_at'),
      db.from('iautobet_bot_settings').select('user_id, mode, enabled, stop_reason'),
      db.from('roleta_licenses').select('id, email, auth_user_id, plan, status, expires_at'),
      db.from('user_roles').select('user_id, role'),
      db.from('operai_1win_id_integrations').select('user_id, onewin_profile_id'),
    ]);
    const idMap = new Map<string, string>((idRows.data || []).map((r: { user_id: string; onewin_profile_id: string }) => [r.user_id, r.onewin_profile_id]));
    const by = <T extends { user_id: string }>(rows: T[] | null) => {
      const m = new Map<string, T[]>();
      (rows || []).forEach((r) => m.set(r.user_id, [...(m.get(r.user_id) || []), r]));
      return m;
    };
    const P = by(profiles.data as any), A = by(accounts.data as any), R = by(access.data as any),
      T = by(trials.data as any), B = by(bots.data as any), RO = by(roles.data as any);
    const now = Date.now();
    const list = users.map((u) => {
      const email = (u.email || '').toLowerCase();
      const p = P.get(u.id)?.[0] as any;
      const acc = A.get(u.id)?.[0] as any;
      const lic = (licenses.data || []).find((l: any) => l.auth_user_id === u.id || (email && (l.email || '').toLowerCase() === email)) as any;
      const trial = T.get(u.id)?.[0] as any;
      const botRows = (B.get(u.id) || []) as any[];
      const storedOneWinId = idMap.get(u.id);
      const onewinId = storedOneWinId && !storedOneWinId.startsWith('login:') ? storedOneWinId : null;
      return {
        id: u.id,
        email: u.email,
        name: p?.name || u.user_metadata?.name || null,
        phone: p?.phone || u.user_metadata?.phone || null,
        hasProfile: !!p,
        createdAt: u.created_at,
        lastSignInAt: u.last_sign_in_at,
        emailConfirmed: !!u.email_confirmed_at,
        blocked: !!(u.banned_until && new Date(u.banned_until).getTime() > now),
        isAdmin: (RO.get(u.id) || []).some((r: any) => r.role === 'admin'),
        oneWin: acc || onewinId ? { username: acc?.username || 'Sem conta conectada', onewinId, connected: acc?.connected ?? false, balance: acc?.last_balance ?? null, confirmedAt: acc?.balance_confirmed_at ?? null, lastError: acc?.last_error ?? null } : null,
        realAccess: !!(R.get(u.id)?.[0] as any)?.enabled,
        trialStartedAt: trial?.started_at || null,
        connectBonusAt: trial?.connect_bonus_at || null,
        trialEndsAt: trial ? (trial.ends_at || new Date(new Date(trial.started_at).getTime() + 86400000).toISOString()) : null,
        demoOn: botRows.some((b) => b.mode === 'demo' && b.enabled),
        realOn: botRows.some((b) => b.mode === 'real' && b.enabled),
        license: lic ? { id: lic.id, plan: lic.plan, status: lic.status, expiresAt: lic.expires_at } : null,
      };
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return reply({ users: list });
  }

  const userId = typeof body.user_id === 'string' && UUID_RE.test(body.user_id) ? body.user_id : null;
  if (!userId) return reply({ error: 'Usuário inválido.' }, 400);
  if (userId === caller.id && action === 'block') return reply({ error: 'Você não pode bloquear a si mesmo.' }, 400);

  if (action === 'set_password') {
    const pw = String(body.password || '');
    if (pw.length < 6) return reply({ error: 'A senha precisa ter pelo menos 6 caracteres.' }, 400);
    const { error } = await db.auth.admin.updateUserById(userId, { password: pw });
    if (error) return reply({ error: 'Não foi possível trocar a senha.' }, 503);
    return reply({ ok: true });
  }

  if (action === 'block' || action === 'unblock') {
    if (action === 'block') {
      await db.from('iautobet_bot_settings').update({ enabled: false, stop_reason: 'admin_blocked', stopped_at: new Date().toISOString() })
        .eq('user_id', userId).eq('enabled', true);
    }
    const { error } = await db.auth.admin.updateUserById(userId, { ban_duration: action === 'block' ? '876000h' : 'none' } as any);
    if (error) return reply({ error: 'Não foi possível alterar o bloqueio.' }, 503);
    return reply({ ok: true });
  }

  if (action === 'reset_trial') {
    const { error } = await db.from('operai_trials').delete().eq('user_id', userId);
    if (error) return reply({ error: 'Não foi possível reiniciar o teste.' }, 503);
    return reply({ ok: true });
  }

  if (action === 'grant_trial') {
    const end = new Date(String(body.ends_at || ''));
    if (isNaN(end.getTime()) || end.getTime() <= Date.now()) return reply({ error: 'Escolha uma data de vencimento futura.' }, 400);
    if (end.getTime() > Date.now() + 366 * 86400000) return reply({ error: 'Vencimento máximo de 1 ano.' }, 400);
    const { error } = await db.from('operai_trials').upsert({ user_id: userId, started_at: new Date().toISOString(), ends_at: end.toISOString() }, { onConflict: 'user_id' });
    if (error) return reply({ error: 'Não foi possível liberar o teste.' }, 503);
    return reply({ ok: true });
  }

  if (action === 'stop_bots') {
    await db.from('iautobet_bot_settings').update({ enabled: false, stop_reason: 'admin_stop', stopped_at: new Date().toISOString() })
      .eq('user_id', userId).eq('enabled', true);
    return reply({ ok: true });
  }

  return reply({ error: 'Ação inválida.' }, 400);
});
