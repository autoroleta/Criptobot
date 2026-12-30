import { corsHeaders, json, admin, requireUser } from '../_shared/iautobetCore.ts';

// Provisiona um lead do funil para o MODO DEMO com resultado forçado (roteiro).
// Sem role influencer, sem Real Simulado, sem conta real: o Demo é carteira
// simulada que lê o giro real e tem o resultado forçado por iautobet_demo_script.
// Todo o seeding (roteiro + geradores + estratégias demo + carteira) é feito
// atomicamente pela função de banco provision_funnel_demo_lead.

const WINS = 16;
const LOSSES = 4;
type Outcome = 'win' | 'loss';

// Roteiro 16 win / 4 loss, uma saída por operação (estratégias com gale_count=0).
// As primeiras FIRST_WINS operações são SEMPRE vitórias (o lead precisa ver o
// sistema ganhando logo de cara); o restante (vitórias + losses) é embaralhado.
// queue = fila plana consumida a cada liquidação.
const FIRST_WINS = 6;
function buildRoteiro(): { operations: Outcome[][]; queue: Outcome[] } {
  const head: Outcome[][] = [];
  for (let i = 0; i < FIRST_WINS; i++) head.push(['win']);
  const rest: Outcome[][] = [];
  for (let i = 0; i < WINS - FIRST_WINS; i++) rest.push(['win']);
  for (let i = 0; i < LOSSES; i++) rest.push(['loss']);
  for (let i = rest.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [rest[i], rest[j]] = [rest[j], rest[i]];
  }
  const ops = [...head, ...rest];
  return { operations: ops, queue: ops.flat() };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const db = admin();
  const user = await requireUser(req, db).catch(() => null);
  if (!user) return json({ error: 'unauthorized' }, 401);

  // Elegibilidade: só provisiona quem já integrou um ID da corretora (lead do funil).
  const { data: integ } = await db
    .from('operai_1win_id_integrations')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();
  if (!integ) return json({ error: 'id_not_integrated' }, 403);

  const { operations, queue } = buildRoteiro();
  const { data, error } = await db.rpc('provision_funnel_demo_lead', {
    p_user: user.id,
    p_operations: operations,
    p_queue: queue,
  });
  if (error) return json({ error: 'provision_failed', detail: error.message }, 500);
  return json({ ok: true, result: data, entries: queue.length });
});
