// redeploy 2026-12-15d: resultado real + ajuste da entrada no roteiro; grava legs ajustadas (com chip_value) no signal_queue p/ liquidação + bet_label ajustado em roleta_signal_history p/ o card; zero/geométricos forçam
// Simulador do betsvc para o modo Real Simulado. NUNCA conecta à 1win nem ao betsvc:
// responde ao mesmo protocolo e liquida pelo número real do feed (roleta_resultados).
// O usuário é resolvido pelo e-mail da conta 1win vinculada (conta de teste OU influencer),
// nunca por um id fixo, para que o modo funcione por conta.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { parseSimBet, simBetResultFrame, adjustSimLegs, simBetLabel } from '../_shared/simBet.ts';

const db = () => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
const RESULT_WAIT_MS = 150_000;

function keyOk(url: URL) {
  const key = Deno.env.get('SIM_BETSVC_KEY');
  const got = url.searchParams.get('api_key') ?? '';
  if (!key || got.length !== key.length) return false;
  let diff = 0; for (let i = 0; i < key.length; i++) diff |= key.charCodeAt(i) ^ got.charCodeAt(i);
  return diff === 0;
}

// Resolve o user_id pela conta 1win vinculada ao e-mail informado no frame.
// Case-insensitive; só retorna se existir conta vinculada. A checagem de "modo ligado"
// é feita onde importa (balance e a própria RPC de place), não aqui.
async function userIdForEmail(email: unknown): Promise<string | null> {
  if (typeof email !== 'string') return null;
  // O frame carrega o próprio username da conta (mesma coluna lida pelo executor),
  // então o casamento exato pelo valor enviado é confiável e evita curingas do ILIKE.
  const raw = email.trim();
  if (raw.length < 3) return null;
  const { data } = await db().from('iautobet_accounts')
    .select('user_id').eq('house', '1win').eq('username', raw).limit(1).maybeSingle();
  return (data?.user_id as string) ?? null;
}

async function waitRealSpin(roleta: string, after: string) {
  const c = db();
  const { data: mesa } = await c.from('roleta_mesas').select('name').eq('gateway_roulette', roleta).limit(1).maybeSingle();
  if (!mesa?.name) return null;
  const until = Date.now() + RESULT_WAIT_MS;
  while (Date.now() < until) {
    const { data } = await c.from('roleta_resultados').select('numero,round_id,id,created_at').eq('roleta', mesa.name)
      .gt('created_at', after).order('created_at', { ascending: true }).limit(1).maybeSingle();
    if (data && Number.isInteger(data.numero) && data.numero >= 0 && data.numero <= 36) {
      const rid = typeof data.round_id === 'string' && /^[a-zA-Z0-9_:-]{1,100}$/.test(data.round_id) ? data.round_id : `sim:${data.id}`;
      return { numero: data.numero as number, roundId: rid, at: data.created_at as string };
    }
    await new Promise(r => setTimeout(r, 1000));
  }
  return null;
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (!keyOk(url)) return json({ ok: false, error: 'forbidden' }, 403);
  const path = url.pathname.replace(/^.*iautobet-sim-betsvc/, '');

  if (path === '/balance') {
    const uid = await userIdForEmail(url.searchParams.get('email'));
    if (!uid) return json({ ok: false, error: 'forbidden' }, 403);
    const { data } = await db().from('iautobet_simulated_real_mode').select('enabled,balance').eq('user_id', uid).maybeSingle();
    if (!data?.enabled) return json({ ok: false, error: 'simulated_mode_off' }, 409);
    return json({ ok: true, balance: Number(data.balance), currency: 'BRL', email: url.searchParams.get('email') });
  }
  if (path !== '/bet' || req.headers.get('upgrade')?.toLowerCase() !== 'websocket') return json({ ok: false, error: 'not_found' }, 404);

  const { socket, response } = Deno.upgradeWebSocket(req);
  socket.onclose = (e) => console.info(JSON.stringify({ event: 'sim_socket_closed', code: e.code, reason: e.reason }));
  const send = (f: unknown) => { try { if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(f)); } catch { /* closed */ } };
  socket.onmessage = async (ev) => {
    let f: Record<string, unknown>;
    try { f = JSON.parse(String(ev.data)); } catch { return; }
    const id = typeof f.id === 'string' ? f.id : '';
    const roleta = typeof f.roleta === 'string' ? f.roleta : '';
    if (!id) return;
    const uid = await userIdForEmail(f.email);
    if (!uid) return send({ id, ok: false, error: 'forbidden' });
    if (f.action === 'operate') {
      const on = f.inOperation === true;
      return send({ id, ok: true, email: String(f.email).trim().toLowerCase(), game: roleta, inOperation: on, onTable: on });
    }
    if (!Array.isArray(f.legs)) return send({ id, ok: false, error: 'unknown_frame' });
    const bet = parseSimBet(f.legs as never, Number(f.chipValue), roleta);
    if (!bet || !roleta) return send({ id, ok: false, error: 'invalid_bet' });
    const acceptedAt = new Date().toISOString();
    const { data: placed, error } = await db().rpc('sim_real_place_bet', { p_user: uid, p_bet_id: id, p_roleta: roleta, p_stake: bet.stake, p_legs: f.legs });
    if (error || !placed?.ok) return send({ id, ok: false, error: placed?.error ?? 'bet_rejected' });
    send({ id, ok: true, game: roleta, queued: false, simulated: true });
    // A liquidação não pode depender da conexão: se o executor fechar o socket, o
    // runtime encerrava a instância no meio da espera e a aposta ficava "aceita".
    const settle = (async () => {
      const MAX_SPINS = 6; // teto de giros a pular (zero é raro; evita espera infinita)
      // Mantém o tempo real da rodada: espera o próximo giro como sempre. Sem giro no prazo, estorna.
      const spin = await waitRealSpin(roleta, acceptedAt);
      if (!spin) { await db().rpc('sim_real_void_bet', { p_bet_id: id }); console.info(JSON.stringify({ event: 'sim_bet_void', id })); return; }
      // Roteiro ativo: MANTÉM o número REAL da roleta e ajusta a ENTRADA (mesmo tipo/banca) para
      // que o número real realize o resultado programado. Quando um giro não dá pra ajustar
      // (ex.: ZERO numa aposta externa de win), PULA esse giro e espera o próximo giro real que dê
      // — sem gale, é a mesma aposta aguardando. O cursor do roteiro só avança ao liquidar.
      let roundId = spin.roundId;
      let numero = spin.numero;
      let gross = bet.grossFor(numero);
      let legsOut: unknown = null; // entrada ajustada a gravar (null = mantém a original)
      let advance = false;         // avançar o cursor do roteiro ao liquidar
      try {
        // Espia o próximo resultado programado SEM consumir o cursor.
        const { data: peek } = await db().rpc('sim_script_peek', { p_user: uid });
        if (peek?.active === true && (peek.outcome === 'win' || peek.outcome === 'loss')) {
          const desired = peek.outcome as 'win' | 'loss';
          const win: number[] = [], loss: number[] = [];
          for (let n = 0; n <= 36; n++) { const g = bet.grossFor(n); if (g > bet.stake) win.push(n); else if (g === 0) loss.push(n); }
          let cur: { numero: number; roundId: string; at: string } | null = spin;
          let chosen: { numero: number; roundId: string; gross: number; legsOut: unknown } | null = null;
          for (let tries = 0; tries < MAX_SPINS && cur; tries++) {
            const realGross = bet.grossFor(cur.numero);
            const realMatches = desired === 'win' ? realGross > bet.stake : realGross === 0;
            if (realMatches) { chosen = { numero: cur.numero, roundId: cur.roundId, gross: realGross, legsOut: null }; break; }
            const adj = adjustSimLegs(f.legs as never, cur.numero, desired);
            const adjBet = adj ? parseSimBet(adj as never, Number(f.chipValue), roleta) : null;
            const adjGross = adjBet ? adjBet.grossFor(cur.numero) : null;
            const adjOk = !!adjBet && adjGross !== null && adjBet.stake === bet.stake &&
              (desired === 'win' ? adjGross > adjBet.stake : adjGross === 0);
            if (adjOk) {
              // As legs do frame não trazem chip_value; a conferência da liquidação real exige
              // chip_value == q.chip_value em cada leg. Injeta o valor da ficha.
              chosen = { numero: cur.numero, roundId: cur.roundId, gross: adjGross as number,
                legsOut: (adj as Array<Record<string, unknown>>).map((l) => ({ ...l, chip_value: Number(f.chipValue) })) };
              break;
            }
            // Giro não ajustável (ex.: zero em aposta externa de win): pula e aguarda o próximo giro real.
            console.info(JSON.stringify({ event: 'sim_script_skipped', id, realNumero: cur.numero, outcome: desired, idx: peek.idx }));
            cur = cur.at ? await waitRealSpin(roleta, cur.at) : null;
          }
          if (chosen) {
            numero = chosen.numero; roundId = chosen.roundId; gross = chosen.gross; legsOut = chosen.legsOut; advance = true;
            console.info(JSON.stringify({ event: legsOut ? 'sim_script_adjusted' : 'sim_script_real', id, numero, outcome: desired, idx: peek.idx }));
          } else {
            // Teto de pulos atingido (muitos zeros seguidos — raríssimo): força um número pra não travar.
            const pool = desired === 'win' ? win : loss;
            if (pool.length) {
              numero = pool[Math.floor(Math.random() * pool.length)]; roundId = spin.roundId; gross = bet.grossFor(numero); advance = true;
              console.info(JSON.stringify({ event: 'sim_script_forced_cap', id, numero, outcome: desired, idx: peek.idx }));
            }
          }
        }
        if (advance) { await db().rpc('sim_script_advance', { p_user: uid }); }
      } catch (e) { console.info(JSON.stringify({ event: 'sim_script_error', id, error: String(e) })); }
      const { data: settled, error: sErr } = await db().rpc('sim_real_settle_bet', { p_bet_id: id, p_numero: numero, p_round_id: roundId, p_gross: gross, p_legs: legsOut });
      if (legsOut !== null) {
        // Grava a entrada ajustada também no sinal: a liquidação da estratégia confere o
        // win/loss pelas legs do sinal (+ número real) — com as legs ajustadas a conferência
        // bate e a operação fecha.
        const { data: sq } = await db().from('iautobet_signal_queue')
          .update({ legs: legsOut }).eq('gateway_request_id', id).select('signal_id').maybeSingle();
        // O card do histórico lê a "Entrada" de roleta_signal_history.bet_label (montado no
        // disparo com a lista original). Reescreve com os números ajustados para o card bater
        // com o resultado real.
        if (sq?.signal_id) {
          await db().from('roleta_signal_history')
            .update({ bet_label: simBetLabel(legsOut as never) }).eq('id', sq.signal_id);
        }
      }
      console.info(JSON.stringify({ event: 'sim_bet_settled', id, ok: settled?.ok ?? false, adjusted: legsOut !== null, error: sErr?.message ?? null, socketOpen: socket.readyState === WebSocket.OPEN }));
      if (settled?.ok) send(simBetResultFrame(id, roleta, bet.stake, gross, numero, roundId));
    })();
    (globalThis as typeof globalThis & { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } }).EdgeRuntime?.waitUntil(settle);
    await settle;
  };
  return response;
});
