// Configuração analítica do modo Real. Não recebe credenciais nem envia apostas.
import { corsHeaders, json, admin, requireUser } from '../_shared/iautobetCore.ts';

const num = (v: unknown, def: number, min = 0, max = 1_000_000) => {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
};
const int = (v: unknown, def: number, min = 0, max = 10) => Math.round(num(v, def, min, max));
const READ_TIMEOUT_MS = 12_000;

async function withTimeout<T>(operation: PromiseLike<T>, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      Promise.resolve(operation),
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label}_timeout`)), READ_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const body = await req.json().catch(() => ({} as Record<string, unknown>));
  const action = body.action === 'save' ? 'save' : 'get';
  try {
    const db = admin();
    let user;
    try {
      user = await withTimeout(requireUser(req, db), 'auth');
    } catch (authError) {
      const authMessage = authError instanceof Error ? authError.message : '';
      if (action === 'get' && (authMessage === 'auth_validation_unavailable' || authMessage === 'auth_timeout')) {
        return json({
          config: null,
          account: null,
          temporarily_unavailable: true,
          error: 'config_temporarily_unavailable',
          message: 'O serviço está se recuperando. A tela continuará disponível e tentará novamente.',
        });
      }
      throw authError;
    }
    if (!user) return json({ error: 'auth_required' }, 401);

    if (action === 'save') {
      const { data: prev } = await withTimeout(
        db
          .from('iautobet_configs')
          .select('stake, auto_enabled, cycle_level')
          .eq('user_id', user.id)
          .maybeSingle(),
        'config_save_read',
      );

      const stake = num(body.stake, 1, 0.1, 100000);
      const autoEnabled = !!body.auto_enabled;
      // O ciclo em andamento é zerado quando a automação é desligada ou quando
      // o valor da ficha muda — a base do ciclo deixa de fazer sentido.
      const resetCycle =
        !autoEnabled || (prev != null && Number(prev.stake) !== stake) || Number(prev?.cycle_level ?? 0) === 0;

      const cfg = {
        user_id: user.id,
        stake,
        gale_count: int(body.gale_count, 2, 0, 50),
        gale_multiplier: num(body.gale_multiplier, 2, 1, 20),
        cycle_count: int(body.cycle_count, 1, 0, 50),
        cycle_multiplier: num(body.cycle_multiplier, 2, 1, 20),
        cycle_scope: body.cycle_scope === 'global' ? 'global' : 'strategy',
        zero_protection: !!body.zero_protection,
        zero_stake: body.zero_stake == null ? null : num(body.zero_stake, stake, 0.1, 100000),
        zero_gale_multiplier: num(body.zero_gale_multiplier, 2, 1, 20),
        zero_cycle_multiplier: num(body.zero_cycle_multiplier, 2, 1, 20),
        stop_limit_unit: body.stop_limit_unit === 'percent' ? 'percent' : 'value',
        stop_win: num(body.stop_win, 0, 0, body.stop_limit_unit === 'percent' ? 1000 : 1_000_000),
        stop_loss: num(body.stop_loss, 0, 0, body.stop_limit_unit === 'percent' ? 100 : 1_000_000),
        max_per_round: num(body.max_per_round, 0, 0, 1_000_000),
        auto_enabled: autoEnabled,
        direct_enabled: !!body.direct_enabled,
        direct_rounds: int(body.direct_rounds, 0, 0, 1000),
        direct_stop_wins: int(body.direct_stop_wins, 0, 0, 1000),
        direct_stop_losses: int(body.direct_stop_losses, 0, 0, 1000),
        direct_continue_on_strategic_win_negative_pnl: body.direct_continue_on_strategic_win_negative_pnl === true,
        management_mode: body.management_mode === 'real_loss_recovery' ? 'real_loss_recovery' : 'fixed_multiplier',
        recovery_target_profit: Math.round(num(body.recovery_target_profit, 1, 0.01, 100000) * 100) / 100,
        recovery_installments: int(body.recovery_installments, 1, 1, 10),
        recovery_equal_split: !!body.recovery_equal_split,
        recovery_auto_multiplier: !!body.recovery_auto_multiplier,
        // Como tratar uma NOVA derrota enquanto já existe prejuízo em recuperação:
        // 'somar' (padrão) acumula essa derrota ao prejuízo pendente; 'manter' ignora
        // o valor desta derrota e preserva o prejuízo/parcelas como estavam antes dela.
        recovery_loss_mode: body.recovery_loss_mode === 'manter' ? 'manter' : 'somar',
        // Gale/ciclo exclusivos da recuperação: null = usar o gale_count/cycle_count normais mesmo em recuperação.
        recovery_gale_count: body.recovery_gale_count == null ? null : int(body.recovery_gale_count, 0, 0, 50),
        recovery_gale_multiplier: body.recovery_gale_multiplier == null ? null : num(body.recovery_gale_multiplier, 2, 1, 20),
        recovery_cycle_count: body.recovery_cycle_count == null ? null : int(body.recovery_cycle_count, 0, 0, 50),
        recovery_cycle_multiplier: body.recovery_cycle_multiplier == null ? null : num(body.recovery_cycle_multiplier, 2, 1, 20),
        ...(resetCycle ? { cycle_level: 0, cycle_base_stake: null, cycle_updated_at: new Date().toISOString() } : {}),
        updated_at: new Date().toISOString(),
      };
      const { error } = await withTimeout(
        db.from('iautobet_configs').upsert(cfg, { onConflict: 'user_id' }),
        'config_save',
      );
      if (error) return json({ error: error.message }, 400);
    }

    // Essas leituras são independentes. Executá-las em paralelo evita que uma
    // consulta lenta multiplique o tempo total da resposta.
    let configResult;
    let globalCycleResult;
    try {
      [configResult, globalCycleResult] = await withTimeout(
        Promise.all([
          db
            .from('iautobet_configs')
            .select('*')
            .eq('user_id', user.id)
            .maybeSingle(),
          db
            .from('iautobet_global_cycle_states')
            .select('cycle_level, cycle_base_stake, cycle_zero_base_stake')
            .eq('user_id', user.id)
            .eq('mode', 'real')
            .maybeSingle(),
        ]),
        'config_read',
      );
    } catch (readError) {
      const readMessage = readError instanceof Error ? readError.message : '';
      if (action === 'get' && readMessage.endsWith('_timeout')) {
        return json({
          config: null,
          account: null,
          temporarily_unavailable: true,
          error: 'config_temporarily_unavailable',
          message: 'A configuração está demorando para responder. A tela continuará disponível e tentará novamente.',
        });
      }
      throw readError;
    }

    if (configResult.error) throw new Error(`config_read_failed: ${configResult.error.message}`);
    if (globalCycleResult.error) throw new Error(`cycle_read_failed: ${globalCycleResult.error.message}`);

    const config = configResult.data;
    const globalCycle = globalCycleResult.data;

    return json({
      config: config ? {
        ...config,
        cycle_level: Number(globalCycle?.cycle_level ?? 0),
        cycle_base_stake: globalCycle?.cycle_base_stake ?? null,
        cycle_zero_base_stake: globalCycle?.cycle_zero_base_stake ?? null,
      } : null,
      account: null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'config_unavailable';
    const timedOut = message.endsWith('_timeout');
    const authUnavailable = message === 'auth_validation_unavailable';
    return json(
      {
        error: timedOut || authUnavailable ? 'config_temporarily_unavailable' : message,
        ...(timedOut || authUnavailable ? { message: 'A configuração demorou para responder. Tente novamente.' } : {}),
      },
      timedOut || authUnavailable ? 503 : 500,
    );
  }
});
