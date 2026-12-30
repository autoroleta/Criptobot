// Native PostgreSQL integration test. Start the disposable local instance first.
// AUTO_GENERATOR_TEST_SOCKET=/tmp/auto-generator-pg bunx vitest run src/test/autoGeneratorNeuralFallback.test.ts --maxWorkers=1
import { readFileSync } from 'node:fs';
import postgres from 'postgres';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const socket = process.env.AUTO_GENERATOR_TEST_SOCKET;
const suite = socket ? describe : describe.skip;
const generator = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const user = '98589cf1-9e39-4d2a-9239-78675bd8cf57';
const baseline = readFileSync('src/test/fixtures/run_iautobet_auto_generator_before_neural_fallback.sql', 'utf8');
const candidate = readFileSync('drizzle/migrations/0330_auto_generator_neural_fallback.sql', 'utf8');
const db = postgres({ host: socket ?? '/tmp/auto-generator-pg', port: 55435, username: 'lovable', database: 'postgres', ssl: false, max: 1, onnotice: () => {} });

const backtestCandidate = `jsonb_build_array(jsonb_build_object(
  'kind','two_dozens','pattern','backtest:test','bet_key','duzia_1+duzia_2','bet_label','1ª + 2ª dúzia',
  'bet_target_type','outside','reading_mode','repeat','reading_count',1,'reading_items','[]'::jsonb,
  'bet_items',jsonb_build_array(
    jsonb_build_object('key','choice:duzia_1','label','1ª dúzia','numbers','[1,2]'::jsonb,'gross',3),
    jsonb_build_object('key','choice:duzia_2','label','2ª dúzia','numbers','[13,14]'::jsonb,'gross',3)),
  'backtest',jsonb_build_object('profit_units',5,'operations',4)
))`;

suite('gerador Demo: fallback neural para backtest por tipos', () => {
  beforeAll(async () => {
    if (!socket?.startsWith('/tmp/')) throw new Error('Use um PostgreSQL descartável em /tmp');
    await db.unsafe('DROP SCHEMA public CASCADE; CREATE SCHEMA public; DROP SCHEMA IF EXISTS auth CASCADE; CREATE SCHEMA auth');
    await db.unsafe(`
      CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT NULL::uuid $$;
      CREATE TABLE public.roleta_neural_models(roleta text,trained_kinds text[],sample_end timestamptz,rounds integer,candidates jsonb);
      CREATE TABLE public.iautobet_auto_generators(
        id uuid PRIMARY KEY,user_id uuid,table_name text,enabled boolean,mode text,entry_kinds text[],bet_target_type text,
        lease_until timestamptz,window_size integer,strategy_config jsonb,initial_balance numeric,max_active integer,
        status text,status_message text,results_since_analysis integer,last_result_id uuid,last_analyzed_at timestamptz,updated_at timestamptz);
      CREATE TABLE public.roleta_resultados(id uuid PRIMARY KEY,roleta text,occurred_at timestamptz,created_at timestamptz DEFAULT now());
      CREATE TABLE public.iautobet_strategies(
        id uuid PRIMARY KEY,user_id uuid,name text,public_description text,mode text,reading_mode text,reading_count integer,
        reading_items jsonb,bet_items jsonb,table_names text[],house text,config jsonb,initial_balance numeric,current_balance numeric,
        session_profit numeric,active boolean,ready boolean,origin text,generator_id uuid,lifecycle text,strategy_signature text,
        generated_metadata jsonb,bet_target_type text,updated_at timestamptz DEFAULT now());
      CREATE TABLE public.iautobet_strategy_states(strategy_id uuid,pending_stage text,operation_id uuid,cycle_level integer DEFAULT 0);
      CREATE TABLE public.iautobet_strategy_activity(strategy_id uuid,user_id uuid,table_name text,mode text,kind text,message text,stage text,balance numeric,meta jsonb);
      CREATE TABLE public.iautobet_auto_analyses(generator_id uuid,user_id uuid,table_name text,trigger_result_id uuid,reason text,sample_size integer,candidates jsonb,strategies_created integer,status text,message text);
      CREATE UNIQUE INDEX analyses_generator_result ON public.iautobet_auto_analyses(generator_id,trigger_result_id) WHERE trigger_result_id IS NOT NULL;
      CREATE TABLE public.backtest_calls(table_name text,window_size integer,kinds text[],gales integer,multiplier numeric);
      CREATE FUNCTION public.has_role(uuid,text) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
      CREATE FUNCTION public.iautobet_real_gateway_roulette(text) RETURNS text LANGUAGE sql AS $$ SELECT 'test-gateway' $$;
      CREATE FUNCTION public.roleta_neural_effective_kinds(kinds text[],target text) RETURNS text[] LANGUAGE sql AS $$ SELECT kinds $$;
      CREATE FUNCTION public.iautobet_kind_candidates(p_table text,p_window integer,p_kinds text[],p_gales integer,p_mult numeric) RETURNS jsonb LANGUAGE plpgsql AS $$
      BEGIN INSERT INTO public.backtest_calls VALUES(p_table,p_window,p_kinds,p_gales,p_mult); RETURN ${backtestCandidate}; END $$;
      CREATE FUNCTION public.get_iautobet_auto_candidates(text,integer) RETURNS jsonb LANGUAGE sql AS $$ SELECT '[]'::jsonb $$;
      CREATE FUNCTION public.iautobet_keep_best_auto_strategies(uuid) RETURNS void LANGUAGE sql AS $$ SELECT $$;
    `);
    await db.unsafe(baseline);
    await db.unsafe(candidate);
  });
  beforeEach(async () => {
    await db.unsafe(`TRUNCATE public.roleta_neural_models,public.iautobet_auto_generators,public.roleta_resultados,public.iautobet_strategies,public.iautobet_strategy_states,public.iautobet_strategy_activity,public.iautobet_auto_analyses,public.backtest_calls`);
    await db.unsafe(`INSERT INTO public.iautobet_auto_generators(id,user_id,table_name,enabled,mode,entry_kinds,bet_target_type,window_size,strategy_config,initial_balance,max_active,status,results_since_analysis)
      VALUES('${generator}','${user}','Test_Roulette',true,'demo',ARRAY['two_dozens','two_columns'],'outside',200,'{"gale_count":2,"gale_multiplier":3}',1000,3,'waiting',0);
      INSERT INTO public.roleta_resultados(id,roleta,occurred_at) SELECT gen_random_uuid(),'Test_Roulette',now()+(i||' seconds')::interval FROM generate_series(1,200) i;`);
  });
  afterAll(async () => { await db.end(); });

  it('sem modelo, chama o backtest com os mesmos filtros e cria reposição ativa', async () => {
    const [created] = await db`SELECT public.run_iautobet_auto_generator(${generator},'test_missing_model') AS n`;
    expect(created.n).toBe(1);
    const calls = await db`SELECT * FROM public.backtest_calls`;
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ table_name:'Test_Roulette',window_size:200,kinds:['two_dozens','two_columns'],gales:2,multiplier:'3' });
    const strategies = await db`SELECT active,lifecycle,generated_metadata FROM public.iautobet_strategies`;
    expect(strategies).toHaveLength(1);
    expect(strategies[0]).toMatchObject({active:true,lifecycle:'active'});
    expect(strategies[0].generated_metadata).toMatchObject({kind:'two_dozens',model_signature:'kinds-backtest-v1',generated_reason:'test_missing_model'});
    const [g] = await db`SELECT status,status_message FROM public.iautobet_auto_generators WHERE id=${generator}`;
    expect(g.status).toBe('active');
  });

  for (const stale of [true,false]) {
    it(stale ? 'modelo vencido também usa o fallback' : 'modelo incompatível com os tipos também usa o fallback', async () => {
      await db.unsafe(`INSERT INTO public.roleta_neural_models VALUES('Test_Roulette',${stale ? `ARRAY['two_dozens','two_columns']` : `ARRAY['single_color']`},${stale ? `now()-interval '3 hours'` : `now()`},500,'[]')`);
      const [created] = await db`SELECT public.run_iautobet_auto_generator(${generator},'test_unusable_model') AS n`;
      expect(created.n).toBe(1);
      expect(await db`SELECT * FROM public.backtest_calls`).toHaveLength(1);
      const [s] = await db`SELECT generated_metadata FROM public.iautobet_strategies`;
      expect(s.generated_metadata.model_signature).toBe('kinds-backtest-v1');
    });
  }

  it('modelo atualizado e compatível continua usando a rede neural', async () => {
    await db.unsafe(`INSERT INTO public.roleta_neural_models VALUES('Test_Roulette',ARRAY['two_dozens','two_columns'],now(),500,jsonb_build_array(jsonb_build_object(
      'kind','two_dozens','pattern','gru:v2:test','bet_key','neural_pair','bet_label','Par neural','bet_target_type','outside',
      'reading_mode','repeat','reading_count',1,'reading_items','[]'::jsonb,'bet_items','[]'::jsonb,
      'backtest',jsonb_build_object('validation_net_per_entry',1,'validation_operations',10))))`);
    const [created] = await db`SELECT public.run_iautobet_auto_generator(${generator},'test_neural') AS n`;
    expect(created.n).toBe(1);
    expect(await db`SELECT * FROM public.backtest_calls`).toHaveLength(0);
    const [s] = await db`SELECT generated_metadata FROM public.iautobet_strategies`;
    expect(s.generated_metadata).toMatchObject({pattern:'gru:v2:test',model_signature:'gru-distilled-v2'});
  });

  it('fallback aposenta estratégia sem tipo quando o gerador restringe tipos', async () => {
    await db.unsafe(`INSERT INTO public.iautobet_strategies(id,user_id,mode,active,ready,origin,generator_id,lifecycle,generated_metadata)
      VALUES(gen_random_uuid(),'${user}','demo',true,true,'automatic','${generator}','active','{}')`);
    await db`SELECT public.run_iautobet_auto_generator(${generator},'test_kind_guard')`;
    const old = await db`SELECT active,lifecycle FROM public.iautobet_strategies WHERE generated_metadata='{}'::jsonb`;
    expect(old).toEqual([{active:false,lifecycle:'retired'}]);
    const current = await db`SELECT generated_metadata FROM public.iautobet_strategies WHERE active`;
    expect(current).toHaveLength(1);
    expect(current[0].generated_metadata.kind).toBe('two_dozens');
  });

  it('sem modelo e com histórico insuficiente, não inventa candidato', async () => {
    await db.unsafe(`DELETE FROM public.roleta_resultados WHERE id IN (SELECT id FROM public.roleta_resultados LIMIT 51)`);
    const [created] = await db`SELECT public.run_iautobet_auto_generator(${generator},'test_insufficient') AS n`;
    expect(created.n).toBe(0);
    expect(await db`SELECT * FROM public.backtest_calls`).toHaveLength(0);
    const [g] = await db`SELECT status FROM public.iautobet_auto_generators WHERE id=${generator}`;
    expect(g.status).toBe('insufficient_data');
  });
});
