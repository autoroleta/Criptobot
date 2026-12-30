import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';
import { fromBetsvcGame } from '../_shared/crashBets.ts';

const Item = z.object({
  // Aceita lucky_jet ou luckyjet (nome do betsvc/history.db).
  game: z.string().min(1).max(40).transform((g, ctx) => { const v = fromBetsvcGame(g); if (!v) { ctx.addIssue({ code: 'custom', message: 'jogo inválido' }); return z.NEVER; } return v; }),
  round_id: z.union([z.string(), z.number()]).transform(String).pipe(z.string().min(1).max(120)),
  crash: z.number().min(1).max(1_000_000),
  observed_at: z.string().datetime().optional().nullable(),
});
const BodySchema = z.object({
  api_key: z.string().min(1),
  results: z.array(Item).min(1).max(200),
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const json = (b: unknown, s = 200) =>
    new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
  if (req.method !== 'POST') return json({ error: 'method not allowed' }, 405);
  try {
    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: 'invalid body', details: parsed.error.flatten().fieldErrors }, 400);
    // Aceita a chave própria do Crash ou a da roleta.
    const keys = [Deno.env.get('CRASH_INGEST_KEY'), Deno.env.get('ROLETA_INGEST_KEY')].filter((k): k is string => !!k);
    if (!keys.includes(parsed.data.api_key)) return json({ error: 'unauthorized' }, 401);

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
    const rows = parsed.data.results.map((r) => ({ ...r, crash: Math.round(r.crash * 100) / 100, observed_at: r.observed_at ?? null }));
    // Idempotente: rodada repetida (game + round_id) é ignorada.
    const { data, error } = await supabase.from('crash_resultados')
      .upsert(rows, { onConflict: 'game,round_id', ignoreDuplicates: true }).select('id');
    if (error) { console.error('insert error', error); return json({ error: 'insert failed' }, 500); }
    return json({ success: true, inserted: data?.length ?? 0, received: rows.length });
  } catch (e) {
    console.error('ingest-crash error', e);
    return json({ error: 'internal error' }, 500);
  }
});
