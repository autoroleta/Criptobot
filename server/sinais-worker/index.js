// Worker do motor de sinais do CripTrade (roda na VPS, ao lado dos executores).
// Lê as rodadas reais do crash-api, confere os padrões (repetição/ausência) do banco
// do CripToBot e grava os sinais prontos em signal_events — SEM o gatilho.
// Provably-fair: o padrão é gatilho de TIMING, nunca previsão. Zero dependências (Node 18+).

const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SERVICE_KEY = process.env.SERVICE_KEY || "";
const CRASH_API = (process.env.CRASH_API || "https://crash-api.187-77-240-224.sslip.io").replace(/\/$/, "");
const POLL_MS = Number(process.env.POLL_MS || 3000);
const ASSETS = ["btc", "eth", "sol", "meme"];
const RTP = 0.95;

if (!SUPABASE_URL || !SERVICE_KEY) {
  console.error("Faltam SUPABASE_URL e/ou SERVICE_KEY no ambiente.");
  process.exit(1);
}

const toMult = (cp) => cp / 100;
const realChance = (alvo) => (alvo > 1 ? Math.min(0.99, Math.max(0.01, RTP / alvo)) : 0.99);

// gatilho satisfeito AGORA? rounds do mais novo ao mais antigo.
function matchPattern(rounds, p) {
  const n = p.type === "repeticao" ? Number(p.rep_n || 0) : Number(p.aus_n || 0);
  if (n <= 0 || rounds.length < n) return null;
  const rec = rounds.slice(0, n);
  let ok = false;
  if (p.type === "repeticao") {
    if (p.rep_x == null || !p.rep_dir) return null;
    ok = rec.every((r) =>
      p.rep_dir === "abaixo" ? toMult(r.crash_percent) < Number(p.rep_x) : toMult(r.crash_percent) >= Number(p.rep_x),
    );
  } else {
    if (p.aus_x == null) return null;
    ok = rec.every((r) => toMult(r.crash_percent) < Number(p.aus_x));
  }
  if (!ok) return null;
  const ref = rounds[0];
  return { referencia_round_id: ref.round_id, referencia_mult: toMult(ref.crash_percent) };
}

async function sb(path, opts = {}) {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...opts,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      Prefer: opts.method === "POST" ? "return=minimal" : "",
      ...(opts.headers || {}),
    },
  });
  if (!r.ok) throw new Error(`sb ${path} ${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}

async function history(asset, limit = 40) {
  try {
    const r = await fetch(`${CRASH_API}/fast-trade/history?asset=${asset}&limit=${limit}`);
    const j = await r.json();
    return Array.isArray(j?.data) ? j.data : [];
  } catch {
    return [];
  }
}

const lastFired = {}; // pattern_id|asset -> referencia_round_id

async function tick() {
  const patterns = await sb("signal_patterns?ativo=eq.true&select=*");
  const byAsset = {};
  for (const a of ASSETS) byAsset[a] = await history(a, 40);

  // 1) DISPARO: confere cada padrão com as rodadas do ativo
  for (const a of ASSETS) {
    const rounds = byAsset[a];
    if (!rounds.length) continue;
    for (const p of patterns || []) {
      if (p.asset !== "todos" && p.asset !== a) continue;
      const m = matchPattern(rounds, p);
      if (!m) continue;
      const key = `${p.id}|${a}`;
      if (lastFired[key] === m.referencia_round_id) continue; // trava: 1 disparo por rodada de referência
      lastFired[key] = m.referencia_round_id;
      await sb("signal_events", {
        method: "POST",
        body: JSON.stringify({
          pattern_id: p.id,
          pattern_code: p.code,
          asset: a,
          alvo: p.alvo,
          protecoes: p.protecoes,
          chance: realChance(Number(p.alvo)),
          referencia_round_id: m.referencia_round_id,
          referencia_mult: m.referencia_mult,
        }),
      });
      await sb(`signal_patterns?id=eq.${p.id}`, {
        method: "PATCH",
        body: JSON.stringify({ disparos: Number(p.disparos || 0) + 1, updated_at: new Date().toISOString() }),
      });
      console.log(new Date().toISOString(), "SINAL", a, "Modelo IA", p.code, "alvo", p.alvo, "ref", m.referencia_round_id);
    }
  }

  // 2) LIQUIDAÇÃO: preenche o resultado dos sinais pendentes (rodada de entrada = a 1ª após a referência)
  const pend = await sb("signal_events?resultado_mult=is.null&select=id,asset,alvo,referencia_round_id,pattern_id");
  for (const ev of pend || []) {
    const rounds = byAsset[ev.asset] || [];
    const after = rounds
      .filter((r) => r.round_id > ev.referencia_round_id)
      .sort((x, y) => x.round_id - y.round_id)[0];
    if (!after) continue; // entrada ainda não aconteceu
    const resultado = toMult(after.crash_percent);
    const green = resultado >= Number(ev.alvo);
    await sb(`signal_events?id=eq.${ev.id}`, {
      method: "PATCH",
      body: JSON.stringify({ entrada_round_id: after.round_id, resultado_mult: resultado, green }),
    });
    if (ev.pattern_id) {
      // assertividade real: lê e incrementa greens/reds do padrão
      const rows = await sb(`signal_patterns?id=eq.${ev.pattern_id}&select=greens,reds`);
      const cur = (rows && rows[0]) || { greens: 0, reds: 0 };
      await sb(`signal_patterns?id=eq.${ev.pattern_id}`, {
        method: "PATCH",
        body: JSON.stringify({
          greens: Number(cur.greens || 0) + (green ? 1 : 0),
          reds: Number(cur.reds || 0) + (green ? 0 : 1),
        }),
      });
    }
    console.log(new Date().toISOString(), "RESULTADO", ev.asset, green ? "GREEN" : "RED", resultado.toFixed(2) + "x");
  }
}

async function loop() {
  try {
    await tick();
  } catch (e) {
    console.error(new Date().toISOString(), "erro no tick:", e.message);
  }
  setTimeout(loop, POLL_MS);
}

console.log("sinais-worker iniciado · poll", POLL_MS, "ms ·", CRASH_API);
loop();
