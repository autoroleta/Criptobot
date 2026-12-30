import { createClient } from 'npm:@supabase/supabase-js@2';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';
import { distil, type Round } from './model.ts';

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', {status:405});
  const denied = authenticateCronRequest(request);
  if (denied) return denied;
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth:{persistSession:false}});
  try {
    // The database chooses one eligible Demo table, oldest model first. Ignore request payload.
    const {data:job,error:queueError} = await db.rpc('next_roleta_neural_job_v2');
    if (queueError) throw queueError;
    if (!job) return Response.json({state:'idle'});
    const {table, kinds} = job as {table:string;kinds:string[]};
    const {data:rounds,error} = await db.rpc('read_roleta_neural_sample',{p_table:table});
    if (error || !Array.isArray(rounds) || !rounds.length) throw error ?? new Error('empty sample');
    const candidates = distil(rounds as Round[],kinds,table);
    const {error:saveError} = await db.rpc('save_roleta_neural_patterns_v2',{p_table:table,p_end:rounds.at(-1).occurred_at,p_rounds:rounds.length,p_kinds:kinds,p_candidates:candidates});
    if (saveError) throw saveError;
    return Response.json({state:candidates.length?'validated':'no_entry',table,rounds:rounds.length,candidates:candidates.length});
  } catch (error) {
    // PostgREST errors are plain objects; keep their message in server logs only.
    const message = typeof error === 'object' && error !== null && 'message' in error
      ? String(error.message)
      : 'database request failed';
    console.error('Demo neural training failed',message);
    return Response.json({error:'Não foi possível atualizar o modelo Demo.'},{status:500});
  }
});
