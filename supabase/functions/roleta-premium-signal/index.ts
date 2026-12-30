// Sinal PREMIUM (IA Neural / IA Neural Pro) — cálculo 100% server-side.
// Exige SEMPRE sessão válida (JWT) + licença ativa do plano vitalício.
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const WHEEL_ORDER = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5,
  24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
];
const RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
const BLACK = [2, 4, 6, 8, 10, 11, 13, 15, 17, 20, 22, 24, 26, 28, 29, 31, 33, 35];
const COL1 = [1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34];
const COL2 = [2, 5, 8, 11, 14, 17, 20, 23, 26, 29, 32, 35];
const COL3 = [3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36];
const DOZEN1 = Array.from({ length: 12 }, (_, i) => i + 1);
const DOZEN2 = Array.from({ length: 12 }, (_, i) => i + 13);
const DOZEN3 = Array.from({ length: 12 }, (_, i) => i + 25);
const EVENS = Array.from({ length: 18 }, (_, i) => (i + 1) * 2);
const ODDS = Array.from({ length: 18 }, (_, i) => i * 2 + 1);
const LOW = Array.from({ length: 18 }, (_, i) => i + 1);
const HIGH = Array.from({ length: 18 }, (_, i) => i + 19);

type Option = { label: string; numbers: number[] };
const FAMILIES: { name: string; options: Option[] }[] = [
  { name: 'cor', options: [{ label: 'Vermelho', numbers: RED }, { label: 'Preto', numbers: BLACK }] },
  { name: 'paridade', options: [{ label: 'Par', numbers: EVENS }, { label: 'Ímpar', numbers: ODDS }] },
  { name: 'metade', options: [{ label: 'Baixo (1-18)', numbers: LOW }, { label: 'Alto (19-36)', numbers: HIGH }] },
  { name: 'duzia', options: [{ label: '1ª Dúzia', numbers: DOZEN1 }, { label: '2ª Dúzia', numbers: DOZEN2 }, { label: '3ª Dúzia', numbers: DOZEN3 }] },
  { name: 'coluna', options: [{ label: '1ª Coluna', numbers: COL1 }, { label: '2ª Coluna', numbers: COL2 }, { label: '3ª Coluna', numbers: COL3 }] },
];

const NEURAL_THRESHOLD = 0.15;
const NEURAL_STRONG_THRESHOLD = 0.35;

type Pick = { family: string; label: string; numbers: number[]; deviation: number };

function analyzeRegions(history: number[], window = 100): Pick[] {
  const sample = history.slice(0, window).filter((n) => n >= 1 && n <= 36);
  if (sample.length < 10) return [];
  const picks: Pick[] = [];
  for (const family of FAMILIES) {
    const counts = family.options.map((o) => sample.filter((n) => o.numbers.includes(n)).length);
    let minIdx = 0;
    counts.forEach((c, i) => { if (c < counts[minIdx]) minIdx = i; });
    const others = counts.filter((_, i) => i !== minIdx);
    const othersAvg = others.reduce((a, b) => a + b, 0) / others.length;
    if (othersAvg <= 0) continue;
    const deviation = (othersAvg - counts[minIdx]) / othersAvg;
    if (deviation < NEURAL_THRESHOLD) continue;
    picks.push({ family: family.name, label: family.options[minIdx].label, numbers: family.options[minIdx].numbers, deviation });
  }
  return picks.sort((a, b) => b.deviation - a.deviation);
}

function buildNeuralSignal(history: number[]) {
  const picks = analyzeRegions(history);
  const sample = history.slice(0, 100).filter((n) => n >= 1 && n <= 36);
  const crossPicks = picks.filter((p) => p.family === 'cor' || p.family === 'paridade' || p.family === 'metade');

  const strong = crossPicks.find((p) => p.deviation >= NEURAL_STRONG_THRESHOLD);
  if (strong) {
    return {
      type: strong.family,
      label: strong.label,
      numbers: [...strong.numbers],
      regions: picks.map((p) => p.label),
      color: strong.family === 'cor' ? (strong.label === 'Vermelho' ? 'red' : 'black') : undefined,
    };
  }

  const groups = [
    ...FAMILIES.find((f) => f.name === 'duzia')!.options.map((o) => ({ family: 'duzia', option: o })),
    ...FAMILIES.find((f) => f.name === 'coluna')!.options.map((o) => ({ family: 'coluna', option: o })),
  ];

  let best = groups[0];
  let bestScore = -Infinity;
  let bestCount = Infinity;
  for (const g of groups) {
    const count = sample.filter((n) => g.option.numbers.includes(n)).length;
    let confluence = 0;
    for (const cp of crossPicks) {
      const overlap = g.option.numbers.filter((n) => cp.numbers.includes(n)).length;
      confluence += overlap * (1 + cp.deviation);
    }
    const selfPick = picks.find((p) => p.family === g.family && p.label === g.option.label);
    const score = confluence + (selfPick ? 12 * (1 + selfPick.deviation) : 0);
    if (score > bestScore || (score === bestScore && count < bestCount)) {
      bestScore = score; bestCount = count; best = g;
    }
  }

  return { type: best.family, label: best.option.label, numbers: [...best.option.numbers], regions: picks.map((p) => p.label) };
}

function wheelNeighbors(n: number, count: number): number[] {
  const idx = WHEEL_ORDER.indexOf(n);
  const out: number[] = [];
  for (let i = 1; i <= count; i++) {
    out.push(WHEEL_ORDER[(idx - i + 37) % 37]);
    out.push(WHEEL_ORDER[(idx + i) % 37]);
  }
  return out;
}

function buildAusenciaSignal(history: number[], window = 200) {
  const sample = history.slice(0, window).filter((n) => n >= 1 && n <= 36);
  const counts = new Array(37).fill(0);
  const lastSeen = new Array(37).fill(-1);
  sample.forEach((n, idx) => {
    counts[n]++;
    if (lastSeen[n] === -1) lastSeen[n] = idx;
  });
  const ranked = Array.from({ length: 36 }, (_, i) => i + 1).sort((a, b) => {
    if (counts[a] !== counts[b]) return counts[a] - counts[b];
    const sa = lastSeen[a] === -1 ? Infinity : lastSeen[a];
    const sb = lastSeen[b] === -1 ? Infinity : lastSeen[b];
    if (sa !== sb) return sb - sa;
    return a - b;
  });
  const base = ranked.slice(0, 10);
  const all = new Set<number>(base);
  for (const n of base) for (const v of wheelNeighbors(n, 1)) all.add(v);
  const numbers = [...all].sort((a, b) => a - b);
  return {
    type: 'vizinhos',
    label: 'Predição Neural Pro',
    numbers,
    baseNumbers: [...base].sort((a, b) => a - b),
    extraLabel: `Base: ${base.join(', ')}`,
  };
}

function computeConfidence(covered: number, attempts = 3): number {
  const k = Math.min(36, Math.max(1, covered));
  const real = (1 - Math.pow(1 - k / 37, attempts)) * 100;
  return Math.round(Math.min(99.1, Math.max(0.1, real)) * 10) / 10;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const json = (b: unknown, status = 200) =>
    new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  try {
    const body = await req.json().catch(() => ({}));
    const betArea = typeof body.betArea === 'string' ? body.betArea : '';
    const tableName = typeof body.table === 'string' ? body.table.slice(0, 120) : '';
    if (betArea !== 'ia_neural' && betArea !== 'ia_ausencia') return json({ error: 'invalid bet area' }, 400);

    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    if (!jwt || jwt === anonKey) return json({ error: 'premium_required' }, 403);

    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    });

    const { data: userRes } = await db.auth.getUser(jwt);
    const user = userRes?.user;
    if (!user) return json({ error: 'premium_required' }, 403);

    const { data: licenses } = await db
      .from('roleta_licenses')
      .select('plan, status, expires_at')
      .eq('auth_user_id', user.id)
      .eq('status', 'active');

    const lifetime = (licenses || []).some((l: any) => {
      const isLifetime = ['vitalicio', 'vitalício', 'lifetime'].includes(String(l.plan || '').toLowerCase());
      const valid = !l.expires_at || new Date(l.expires_at) > new Date();
      return isLifetime && valid;
    });
    if (!lifetime) return json({ error: 'premium_required', message: 'Disponível apenas no plano vitalício.' }, 403);

    let history: number[] = [];
    if (tableName) {
      const { data: rows } = await db
        .from('roleta_resultados')
        .select('numero')
        .eq('roleta', tableName)
        .order('created_at', { ascending: false })
        .limit(200);
      history = (rows || []).map((r: any) => Number(r.numero)).filter((n) => Number.isInteger(n) && n >= 0 && n <= 36);
    }
    if (history.length < 5) return json({ error: 'insufficient_history' }, 409);

    const signal = betArea === 'ia_neural' ? buildNeuralSignal(history) : buildAusenciaSignal(history);
    return json({ signal, confidenceIndex: computeConfidence(signal.numbers.length) });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
