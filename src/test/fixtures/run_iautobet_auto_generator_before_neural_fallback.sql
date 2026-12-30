CREATE OR REPLACE FUNCTION public.run_iautobet_auto_generator(p_generator_id uuid, p_reason text DEFAULT 'manual'::text)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE g public.iautobet_auto_generators%ROWTYPE;v_sample integer;v_active integer;v_needed integer;v_created integer:=0;v_latest uuid;v_candidates jsonb:='[]';c record;v_bets jsonb;v_signature text;v_name text;v_strategy_id uuid;v_gateway text;v_error text;v_kinds boolean;v_target text;v_desc text; v_neural boolean; v_model public.roleta_neural_models%ROWTYPE;
BEGIN
 SELECT * INTO g FROM public.iautobet_auto_generators WHERE id=p_generator_id FOR UPDATE;
 IF NOT FOUND OR NOT g.enabled THEN RETURN 0;END IF;
 IF auth.uid() IS NOT NULL AND auth.uid()<>g.user_id AND NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'forbidden';END IF;
 IF NOT pg_try_advisory_xact_lock(hashtextextended('iautobet_auto_generator:'||g.id::text,0)) THEN RETURN 0;END IF;
 IF g.lease_until IS NOT NULL AND g.lease_until>now() THEN RETURN 0;END IF;
 IF true THEN
  v_gateway:=public.iautobet_real_gateway_roulette(g.table_name);
  IF v_gateway IS NULL THEN
   UPDATE public.iautobet_auto_generators SET status='unavailable',status_message='Mesa aguardando confirmação da integração Real',lease_until=null,updated_at=now() WHERE id=g.id;
   RETURN 0;
  END IF;
 END IF;
 v_kinds:=coalesce(cardinality(g.entry_kinds),0)>0;
 UPDATE public.iautobet_auto_generators SET status='analyzing',status_message='Executando análise preditiva',lease_until=now()+interval '2 minutes',updated_at=now() WHERE id=g.id;
 SELECT count(*),(array_agg(id ORDER BY coalesce(occurred_at,created_at) DESC,created_at DESC,id DESC))[1] INTO v_sample,v_latest FROM(SELECT id,occurred_at,created_at FROM public.roleta_resultados WHERE roleta=g.table_name ORDER BY coalesce(occurred_at,created_at) DESC,created_at DESC,id DESC LIMIT g.window_size)q;
 v_neural:=g.mode='demo'; IF v_neural THEN g.entry_kinds:=public.roleta_neural_effective_kinds(g.entry_kinds,g.bet_target_type); v_kinds:=true; END IF; IF v_neural THEN
    SELECT m.* INTO v_model FROM public.roleta_neural_models m
    WHERE m.roleta=g.table_name AND cardinality(m.trained_kinds)>0
      AND g.entry_kinds <@ m.trained_kinds AND m.sample_end>now()-interval '2 hours';
    IF NOT FOUND THEN
      -- An absent, stale or incomplete model is not evidence against existing strategies.
      UPDATE public.iautobet_auto_generators SET status='waiting',
        status_message='Rede GRU: aguardando treino atualizado para os tipos escolhidos',
        results_since_analysis=0,last_result_id=v_latest,last_analyzed_at=now(),lease_until=NULL,updated_at=now()
      WHERE id=g.id AND mode='demo';
      RETURN 0;
    END IF;
    v_sample:=v_model.rounds;
  END IF; IF NOT v_neural AND v_sample<150 THEN INSERT INTO public.iautobet_auto_analyses(generator_id,user_id,table_name,trigger_result_id,reason,sample_size,status,message) VALUES(g.id,g.user_id,g.table_name,v_latest,p_reason,v_sample,'insufficient_data','Aguardando dados suficientes para validação') ON CONFLICT(generator_id,trigger_result_id) WHERE trigger_result_id IS NOT NULL DO NOTHING;UPDATE public.iautobet_auto_generators SET status='insufficient_data',status_message='Aguardando dados suficientes para validação',results_since_analysis=0,last_result_id=v_latest,last_analyzed_at=now(),lease_until=null,updated_at=now() WHERE id=g.id;RETURN 0;END IF;
 SELECT count(*) INTO v_active FROM public.iautobet_strategies WHERE generator_id=g.id AND origin='automatic' AND lifecycle='active' AND ready;
 v_needed:=CASE WHEN v_kinds THEN 1000 ELSE greatest(0,g.max_active-v_active) END;
 IF v_neural THEN 
    SELECT coalesce(jsonb_agg(r.pattern_json ORDER BY r.net DESC NULLS LAST, r.operations DESC, r.pattern_json->>'kind'), '[]'::jsonb)
    INTO v_candidates
    FROM (
      SELECT j.pattern_json,
        (j.pattern_json->'backtest'->>'validation_net_per_entry')::numeric AS net,
        (j.pattern_json->'backtest'->>'validation_operations')::int AS operations
      FROM jsonb_array_elements(v_model.candidates) AS j(pattern_json)
      WHERE j.pattern_json->>'kind'=ANY(g.entry_kinds) AND j.pattern_json->>'pattern' LIKE 'gru:v2:%'
      ORDER BY net DESC NULLS LAST, operations DESC, j.pattern_json->>'kind'
      LIMIT 3
    ) AS r;
   ELSIF v_kinds THEN
  v_candidates:=public.iautobet_kind_candidates(g.table_name,g.window_size,g.entry_kinds,coalesce((g.strategy_config->>'gale_count')::integer,0),coalesce((g.strategy_config->>'gale_multiplier')::numeric,2));
 ELSE
  v_candidates:=public.get_iautobet_auto_candidates(g.table_name,g.window_size);
 END IF;
 IF v_kinds THEN
  WITH bad AS (
   UPDATE public.iautobet_strategies s SET active=false,lifecycle='retired',updated_at=now()
   WHERE s.generator_id=g.id AND s.origin='automatic' AND s.lifecycle='active'
    AND (coalesce(s.generated_metadata->>'kind','')<>ALL(g.entry_kinds)
      OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(v_candidates) x WHERE x->>'bet_key'=s.generated_metadata->>'bet_key' AND x->>'pattern'=s.generated_metadata->>'pattern'))
    AND NOT EXISTS(SELECT 1 FROM public.iautobet_strategy_states st WHERE st.strategy_id=s.id
      AND (st.pending_stage IS NOT NULL OR st.operation_id IS NOT NULL OR coalesce(st.cycle_level,0)>0))
   RETURNING s.id,s.user_id,s.mode,s.current_balance)
  INSERT INTO public.iautobet_strategy_activity(strategy_id,user_id,table_name,mode,kind,message,stage,balance,meta)
  SELECT id,user_id,g.table_name,mode,'estrategia_trocada',CASE WHEN v_neural THEN 'Estratégia substituída na comparação dos padrões Demo.' ELSE 'Estratégia trocada: deixou de dar lucro no backtest ou o tipo não está mais escolhido.' END,'substituicao',current_balance,'{}'::jsonb FROM bad;
  SELECT count(*) INTO v_active FROM public.iautobet_strategies WHERE generator_id=g.id AND origin='automatic' AND lifecycle='active' AND ready;
  v_needed:=CASE WHEN v_kinds THEN 1000 ELSE greatest(0,g.max_active-v_active) END;
 END IF;
 INSERT INTO public.iautobet_auto_analyses(generator_id,user_id,table_name,trigger_result_id,reason,sample_size,candidates,strategies_created,status,message) VALUES(g.id,g.user_id,g.table_name,v_latest,p_reason,v_sample,v_candidates,0,CASE WHEN jsonb_array_length(v_candidates)=0 THEN 'no_candidate' ELSE 'completed' END,CASE WHEN jsonb_array_length(v_candidates)=0 THEN CASE WHEN v_neural THEN 'Aguardando amostra e padrões dos tipos escolhidos' WHEN v_kinds THEN 'Nenhuma estratégia dos tipos escolhidos deu lucro no backtest' ELSE 'Nenhum modelo atingiu a confiança mínima' END ELSE 'Análise preditiva concluída' END) ON CONFLICT(generator_id,trigger_result_id) WHERE trigger_result_id IS NOT NULL DO UPDATE SET reason=excluded.reason,candidates=excluded.candidates,status=excluded.status,message=excluded.message;
 IF v_needed>0 THEN
  FOR c IN SELECT value candidate FROM jsonb_array_elements(v_candidates) LOOP
   EXIT WHEN v_created>=v_needed;
   v_target:=CASE WHEN v_kinds THEN c.candidate->>'bet_target_type' ELSE g.bet_target_type END;
   v_signature:=md5(g.id::text||':'||coalesce(v_latest::text,'none')||':'||v_target||':'||(c.candidate->>'pattern')||':'||(c.candidate->>'bet_key'));
   IF EXISTS(SELECT 1 FROM public.iautobet_strategies WHERE generator_id=g.id AND strategy_signature=v_signature) THEN CONTINUE;END IF;
   IF v_kinds AND EXISTS(SELECT 1 FROM public.iautobet_strategies WHERE generator_id=g.id AND origin='automatic' AND lifecycle='active' AND generated_metadata->>'pattern'=c.candidate->>'pattern' AND generated_metadata->>'bet_key'=c.candidate->>'bet_key') THEN CONTINUE;END IF;
   v_strategy_id:=gen_random_uuid();
   v_name:=(ARRAY['Neural Vector','Predict Core','Quantum Signal','Cortex Pulse','Synapse Engine','Deep Forecast'])[1+(get_byte(uuid_send(v_strategy_id),0)%6)]||' '||upper(substr(replace(v_strategy_id::text,'-',''),1,5));
   IF v_kinds THEN v_bets:=c.candidate->'bet_items';
   ELSIF g.bet_target_type IN('outside','mixed') THEN v_bets:=jsonb_build_array(jsonb_build_object('key','choice:'||(c.candidate->>'bet_key'),'label',c.candidate->>'bet_label','numbers',c.candidate->'bet_numbers'));
   ELSE SELECT coalesce(jsonb_agg(jsonb_build_object('key','number:'||n,'label','Número '||n,'numbers',jsonb_build_array(n::integer)) ORDER BY n::integer),'[]') INTO v_bets FROM jsonb_array_elements_text(c.candidate->'bet_numbers')x(n);END IF;
   v_desc:=CASE WHEN v_neural THEN 'Padrão selecionado pelo resultado por entrada no Demo' WHEN v_kinds THEN (c.candidate->>'bet_label')||' · backtest +'||(c.candidate->'backtest'->>'profit_units')||' fichas em '||(c.candidate->'backtest'->>'operations')||' entradas' ELSE 'Modelo preditivo validado por análise probabilística' END;
   INSERT INTO public.iautobet_strategies(id,user_id,name,public_description,mode,reading_mode,reading_count,reading_items,bet_items,table_names,house,config,initial_balance,current_balance,session_profit,active,ready,origin,generator_id,lifecycle,strategy_signature,generated_metadata,bet_target_type) VALUES(v_strategy_id,g.user_id,v_name,v_desc,g.mode,c.candidate->>'reading_mode',greatest(1,least(99,(c.candidate->>'reading_count')::integer)),c.candidate->'reading_items',v_bets,ARRAY[g.table_name],'apostaonline',g.strategy_config,g.initial_balance,g.initial_balance,0,true,true,'automatic',g.id,'active',v_signature,c.candidate||jsonb_build_object('analysis_result_id',v_latest,'generated_reason',p_reason,'bet_target_type',v_target,'model_signature',CASE WHEN v_neural THEN 'gru-distilled-v2' WHEN v_kinds THEN 'kinds-backtest-v1' ELSE 'predictive-v2' END),v_target);
   INSERT INTO public.iautobet_strategy_activity(strategy_id,user_id,table_name,mode,kind,message,stage,balance,meta) VALUES(v_strategy_id,g.user_id,g.table_name,g.mode,'estrategia_criada',CASE WHEN v_neural THEN 'Estratégia criada pela rede GRU no Demo.' ELSE 'Novo modelo preditivo de IA disponível.' END,'analise',g.initial_balance,'{}'::jsonb);
   v_created:=v_created+1;
  END LOOP;
 END IF;
 PERFORM public.iautobet_keep_best_auto_strategies(g.id);
 UPDATE public.iautobet_auto_analyses SET strategies_created=v_created WHERE generator_id=g.id AND trigger_result_id IS NOT DISTINCT FROM v_latest;
 UPDATE public.iautobet_auto_generators SET status=CASE WHEN jsonb_array_length(v_candidates)>0 THEN 'active' ELSE 'waiting' END,status_message=CASE WHEN v_neural THEN CASE WHEN v_model.roleta IS NULL THEN 'Rede GRU: aguardando 500 giros únicos e treino atualizado' WHEN jsonb_array_length(v_candidates)=0 THEN 'Rede GRU: não entrar · nenhum padrão validado em '||v_sample||' giros' ELSE 'Rede GRU: padrão validado em '||v_sample||' giros' END WHEN jsonb_array_length(v_candidates)>0 THEN 'Modelos preditivos validados pela IA' WHEN v_kinds THEN 'Nenhum tipo escolhido deu lucro no backtest; nova análise em breve' ELSE 'Aguardando validação preditiva' END,results_since_analysis=0,last_result_id=v_latest,last_analyzed_at=now(),lease_until=null,updated_at=now() WHERE id=g.id;
 RETURN v_created;
EXCEPTION WHEN OTHERS THEN
 v_error:=SQLERRM;
  IF g.mode='demo' THEN
    RAISE LOG 'Falha no gerador neural Demo (SQLSTATE %)', SQLSTATE;
  END IF;
 UPDATE public.iautobet_auto_generators SET status=CASE WHEN v_error='real_table_unmapped' THEN 'unavailable' ELSE 'error' END,status_message=CASE WHEN v_error='real_table_unmapped' THEN 'Mesa aguardando confirmação da integração Real' ELSE 'A análise será tentada novamente automaticamente' END,lease_until=null,updated_at=now() WHERE id=p_generator_id;
 RETURN 0;
END$function$;
