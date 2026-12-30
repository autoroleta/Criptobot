import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3';

const die = z.number().int().min(1).max(6);
const total = z.number().int().min(2).max(12);

const BodySchema = z.object({
  resultado: z.enum(['Banker', 'Player', 'Tie']),
  api_key: z.string().min(1),
  banker_total: total.optional().nullable(),
  player_total: total.optional().nullable(),
  banker_dice: z.array(die).length(2).optional().nullable(),
  player_dice: z.array(die).length(2).optional().nullable(),
});

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  if (req.method !== 'POST') {
    return json({ error: 'method not allowed' }, 405);
  }

  try {
    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return json({ error: 'invalid body', details: parsed.error.flatten().fieldErrors }, 400);
    }

    const { resultado, api_key, banker_total, player_total, banker_dice, player_dice } = parsed.data;

    const expectedKey = Deno.env.get('ROLETA_INGEST_KEY');
    if (!expectedKey || api_key !== expectedKey) {
      return json({ error: 'unauthorized' }, 401);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    );

    // Campos numéricos são estritamente opcionais: payload antigo segue funcionando.
    const row: Record<string, unknown> = { resultado };
    if (banker_total != null) row.banker_total = banker_total;
    if (player_total != null) row.player_total = player_total;
    if (banker_dice != null) row.banker_dice = banker_dice;
    if (player_dice != null) row.player_dice = player_dice;

    const { error } = await supabase.from('bacbo_resultados').insert(row);

    if (error) {
      console.error('insert error', error);
      return json({ error: 'insert failed' }, 500);
    }

    return json({ success: true });
  } catch (e) {
    console.error('ingest-bacbo error', e);
    return json({ error: 'internal error' }, 500);
  }
});
