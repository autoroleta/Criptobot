// oppi-feed — feed de leitura para o apresentador ao vivo "Oppi".
//
// O programa do Oppi (rodando no PC da transmissão) CONSULTA este endpoint a
// cada 1-2s passando ?account=<user_id>&since=<cursor> e o token no cabeçalho
// x-oppi-token. Devolve os eventos novos (entrada/resultado) já filtrados, mais
// o estado atual (banca, sessão, modo). O Oppi monta a fala.
//
// Segurança/sigilo:
//  - Autentica por OPPI_FEED_TOKEN (cabeçalho), NÃO por login de usuário.
//  - Só atende contas em modo EXIBIÇÃO (real simulado ligado) — nunca uma conta
//    de dinheiro real de cliente.
//  - A conta roda com ROTEIRO: o NÚMERO do giro é REAL (prova que é ao vivo) e
//    PODE ser falado — o que se ajusta é a estratégia pro número que saiu. O
//    único sigilo da operação é o ALVO da entrada (o que foi apostado): com o
//    alvo escondido, ninguém cruza se aquele número real ganhou ou perdeu.
//    Sai: tipo, mesa, estratégia (mascarada), etapa, ficha, resultado
//    (verde/vermelho), número do giro, líquido e o estado (banca/sessão).
//  - Nunca expõe o alvo, nem evosession/table_config/dados_login, nem o padrão
//    da Super I.A.
import { corsHeaders } from '../_shared/iautobet.ts';
import { createClient } from 'npm:@supabase/supabase-js@2';

const mesaNome = (r: string | null): string => (r ?? '').replace(/_/g, ' ').trim();

const etapaNome = (stage: string | null): string => {
  if (!stage || stage === 'entrada') return 'entrada';
  const m = stage.match(/gale\s*(\d+)/i);
  return m ? `gale ${m[1]}` : stage;
};

// 0 = entrada; 1..n = número do gale. Gale é recuperação de uma entrada que veio contra.
const galeNum = (stage: string | null): number => {
  if (!stage || stage === 'entrada') return 0;
  const m = stage.match(/gale\s*(\d+)/i);
  return m ? Number(m[1]) : 0;
};

const estadoAposta = (ack: string | null): string => {
  switch (ack) {
    case 'placed': return 'feita';
    case 'blocked': return 'bloqueada';
    case 'failed': return 'falhou';
    default: return 'enviando';
  }
};

const num = (v: unknown): number | null => (v == null || v === '' ? null : Number(v));

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const json = (b: unknown, s: number) =>
    new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  // --- autenticação por token próprio ---
  const expected = Deno.env.get('OPPI_FEED_TOKEN');
  if (!expected) return json({ error: 'feed não configurado' }, 503);
  const token = req.headers.get('x-oppi-token') ?? new URL(req.url).searchParams.get('token');
  if (token !== expected) return json({ error: 'unauthorized' }, 401);

  const url = new URL(req.url);
  const account = url.searchParams.get('account');
  const since = url.searchParams.get('since'); // cursor = updated_at ISO
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 40), 1), 100);
  if (!account) return json({ error: 'account obrigatório (user_id ou e-mail)' }, 400);

  const db = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  );

  // Aceita user_id (uuid) ou e-mail. Se vier e-mail, resolve pelo perfil.
  let userId = account;
  if (account.includes('@')) {
    const { data: prof } = await db
      .from('autoroleta_profiles')
      .select('user_id')
      .ilike('email', account.trim())
      .maybeSingle();
    if (!prof?.user_id) return json({ error: 'conta não encontrada para esse e-mail' }, 404);
    userId = prof.user_id;
  }

  // Só contas em modo exibição (real simulado ligado) — nunca conta real de cliente.
  const { data: sim } = await db
    .from('iautobet_simulated_real_mode')
    .select('enabled, balance, start_balance')
    .eq('user_id', userId)
    .maybeSingle();
  if (!sim?.enabled) return json({ error: 'conta não está em modo exibição (real simulado)' }, 403);

  // Eventos novos desde o cursor (pega inserts e liquidações, via updated_at).
  // NÃO buscamos legs de propósito: o alvo da entrada não pode ir pro Oppi.
  let q = db
    .from('iautobet_signal_queue')
    .select('id, roulette, stage, chip_value, ack_status, gateway_result, strategy_id, operation_id, updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: true })
    .limit(limit);
  if (since) q = q.gt('updated_at', since);
  const { data: rows, error: rowsErr } = await q;
  if (rowsErr) return json({ error: rowsErr.message }, 500);

  // Nomes (mascarados) das estratégias envolvidas.
  const stratIds = [...new Set((rows ?? []).map((r) => r.strategy_id).filter(Boolean))];
  const nomePorId: Record<string, string> = {};
  if (stratIds.length) {
    const { data: st } = await db.from('iautobet_strategies').select('id, name').in('id', stratIds as string[]);
    (st ?? []).forEach((s: { id: string; name: string }) => { nomePorId[s.id] = s.name; });
  }

  // Líquido por giro = variação do saldo desde o giro anterior (gateway_result.net
  // é NULL no banco; o saldo confirmado é a verdade). Para o 1º giro da página ter
  // líquido, puxamos o saldo do giro imediatamente anterior ao cursor.
  let prevBal: number | null = null;
  if (since) {
    const { data: prevRow } = await db
      .from('iautobet_signal_queue')
      .select('gateway_result, updated_at')
      .eq('user_id', userId)
      .lte('updated_at', since)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    const pb = (prevRow?.gateway_result as Record<string, unknown> | undefined)?.balance;
    prevBal = pb != null ? num(pb) : null;
  }

  // Operação = entrada + seus gales, ligados por operation_id. O sistema roda UMA
  // operação por vez (trava de conta), então qualquer operação diferente da ATUAL
  // já está encerrada. Regra do resultado da operação:
  //   • VERDE  = alguma etapa (entrada OU gale) deu 'win' — recuperou.
  //   • VERMELHO = operação encerrada sem nenhum 'win' (entrada + todos os gales
  //                vieram contra). Só aí existe prejuízo real.
  //   • Enquanto a operação atual ainda está perdendo nos gales, o resultado fica
  //     null (em recuperação) — gale não é derrota.
  const opIds = [...new Set((rows ?? []).map((r) => r.operation_id).filter(Boolean))] as string[];
  const opInfo: Record<string, { hasWin: boolean; lastTs: string }> = {};
  let currentOpId: string | null = null;
  if (opIds.length) {
    const { data: agg } = await db
      .from('iautobet_signal_queue')
      .select('operation_id, gateway_result, updated_at')
      .eq('user_id', userId)
      .in('operation_id', opIds)
      .order('updated_at', { ascending: true });
    (agg ?? []).forEach((g) => {
      const oid = g.operation_id as string;
      const res = ((g.gateway_result ?? {}) as Record<string, unknown>).result;
      const cur = opInfo[oid] ?? { hasWin: false, lastTs: g.updated_at as string };
      cur.hasWin = cur.hasWin || res === 'win';
      if ((g.updated_at as string) >= cur.lastTs) cur.lastTs = g.updated_at as string;
      opInfo[oid] = cur;
    });
    // Operação atual = a do giro mais recente da conta (a única ainda "aberta").
    const { data: last } = await db
      .from('iautobet_signal_queue')
      .select('operation_id')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    currentOpId = (last?.operation_id as string | null) ?? null;
  }

  const statusOperacao = (oid: string | null) => {
    if (!oid || !opInfo[oid]) return { resultado: null as 'green' | 'red' | null, encerrada: false, lastTs: null as string | null };
    const info = opInfo[oid];
    const encerrada = info.hasWin || oid !== currentOpId; // win fecha; ou já veio operação mais nova
    const resultado = info.hasWin ? 'green' : encerrada ? 'red' : null;
    return { resultado, encerrada, lastTs: info.lastTs };
  };

  const events = (rows ?? []).map((r) => {
    const gr = (r.gateway_result ?? {}) as Record<string, unknown>;
    const resRaw = gr.result ?? null;
    const resEtapa = resRaw === 'win' ? 'green' : resRaw === 'loss' ? 'red' : null;
    // Líquido só em giro liquidado (resultado) e com saldo nos dois lados.
    const curBal = gr.balance != null ? num(gr.balance) : null;
    let liquido: number | null = null;
    if (resEtapa && curBal != null && prevBal != null) {
      liquido = Math.round((curBal - prevBal) * 100) / 100;
    }
    if (curBal != null) prevBal = curBal;

    const g = galeNum(r.stage);
    const op = statusOperacao(r.operation_id);
    // O resultado da OPERAÇÃO só é anunciado na etapa final (último giro de uma
    // operação já encerrada). No meio dos gales fica null — não é derrota ainda.
    const etapaFinal = op.encerrada && op.lastTs != null && r.updated_at === op.lastTs;
    const resultadoOperacao = etapaFinal ? op.resultado : null;

    return {
      id: r.id,
      ts: r.updated_at,
      operacao_id: r.operation_id,
      tipo: resEtapa ? 'resultado' : 'entrada',
      modo: 'simulado',
      mesa: mesaNome(r.roulette),
      estrategia: r.strategy_id ? (nomePorId[r.strategy_id] ?? 'Estratégia') : 'Estratégia',
      etapa: etapaNome(r.stage),            // "entrada" | "gale 1" | "gale 2" ...
      gale: g,                              // 0 = entrada, 1..n = número do gale
      is_gale: g > 0,
      fase: g > 0 ? 'recuperacao' : 'entrada', // gale = recuperação de uma entrada que veio contra
      ficha: num(r.chip_value),
      estado_aposta: estadoAposta(r.ack_status),
      resultado_etapa: resEtapa,            // resultado DESTE giro (verde/vermelho/null) — play-by-play
      resultado: resultadoOperacao,         // resultado da OPERAÇÃO — só na etapa final; null no meio
      operacao_encerrada: etapaFinal,
      numero: gr.crash ?? gr.number ?? gr.winning_number ?? null, // número REAL do giro
      liquido, // variação do saldo neste giro (null se não liquidado)
      // o alvo (o que foi apostado) é OMITIDO de propósito — único sigilo da operação.
    };
  });

  const cursor = rows && rows.length ? rows[rows.length - 1].updated_at : (since ?? null);

  // Estado atual para o painel do Oppi.
  const { data: cfg } = await db
    .from('iautobet_configs')
    .select('stop_win, stop_loss, gale_count, management_mode, recovery_target_profit, recovery_gale_count')
    .eq('user_id', userId)
    .maybeSingle();

  // Sessão real = saldo atual − base da sessão. A base é rebaseada a cada
  // "Reiniciar sessão" e vive em iautobet_bot_settings (mode='real'). O campo
  // iautobet_configs.session_profit NÃO acompanha a sessão ao vivo (fica parado),
  // por isso o Oppi chegava com sessão zerada. Fallback: base do real simulado.
  const { data: real } = await db
    .from('iautobet_bot_settings')
    .select('starting_balance, session_started_at, enabled, stop_reason, stopped_at, stopped_balance')
    .eq('user_id', userId)
    .eq('mode', 'real')
    .maybeSingle();

  const simBal = num(sim?.balance ?? null);
  const baseSessao = real?.starting_balance != null ? num(real.starting_balance) : num(sim?.start_balance ?? null);

  // --- Agregação da SESSÃO atual (desde sessao_desde) ---
  // Alimenta contadores, entradas recentes, histórico, série do saldo e a
  // operação em andamento, pra tela "modo live" nascer completa mesmo ligando no
  // meio da sessão. Uma operação por vez (trava de conta): só a ÚLTIMA operação
  // pode estar aberta, e só enquanto o bot está ligado e sem stop.
  const sessaoDesde = real?.session_started_at ?? null;
  const botAtivo = real?.enabled === true && real?.stop_reason == null;
  let operacoes = 0, vitorias = 0, perdas = 0, recuperacoes_gale = 0;
  let pico_sessao: number | null = baseSessao;
  let entradas_recentes: unknown[] = [];
  let operacao_atual: unknown = null;
  let proxima_operacao: unknown = null;           // contagem da pausa entre operações
  let giro_intervalo_medio: number | null = null; // mediana aposta->resultado (s) da sessão
  let historico: unknown[] = [];
  let serie_saldo: Array<{ ts: string | null; banca: number | null }> = [{ ts: sessaoDesde, banca: baseSessao }];
  if (sessaoDesde) {
    const { data: sessRaw } = await db
      .from('iautobet_signal_queue')
      .select('operation_id, roulette, stage, chip_value, gateway_result, robot_balance_before, gateway_submitted_at, gateway_provider_result_at, updated_at')
      .eq('user_id', userId)
      .gte('updated_at', sessaoDesde)
      .order('updated_at', { ascending: false })
      .limit(2000);
    const sess = (sessRaw ?? []).slice().reverse(); // mais antigo -> mais novo
    type Etapa = { etapa: string; gale: number; numero: unknown; resultado: 'green' | 'red' | null };
    type Op = { mesa: string; stages: Etapa[]; hasWin: boolean; winGale: number; firstTs: string; lastTs: string; balBefore: number | null; balAfter: number | null; lastChip: number | null; lastSubmitted: string | null };
    const ordem: string[] = [];
    const ops: Record<string, Op> = {};
    // Tempo do giro: mediana real do intervalo entre a aposta ser enviada e o
    // resultado do provedor sair, medido nas jogadas DESTA sessão. Estimativa
    // honesta (não é relógio da mesa), com flag giro_estimado.
    const deltas: number[] = [];
    sess.forEach((r) => {
      const oid = r.operation_id as string | null;
      if (!oid) return;
      const gr = (r.gateway_result ?? {}) as Record<string, unknown>;
      const resRaw = gr.result ?? null;
      const g = galeNum(r.stage);
      const numero = gr.crash ?? gr.number ?? gr.winning_number ?? null;
      const bal = gr.balance != null ? num(gr.balance) : null;
      const ts = r.updated_at as string;
      if (!ops[oid]) { ops[oid] = { mesa: mesaNome(r.roulette), stages: [], hasWin: false, winGale: 0, firstTs: ts, lastTs: ts, balBefore: num(r.robot_balance_before), balAfter: null, lastChip: null, lastSubmitted: null }; ordem.push(oid); }
      const o = ops[oid];
      o.stages.push({ etapa: etapaNome(r.stage), gale: g, numero, resultado: resRaw === 'win' ? 'green' : resRaw === 'loss' ? 'red' : null });
      if (resRaw === 'win') { o.hasWin = true; o.winGale = g; }
      if (ts >= o.lastTs) { o.lastTs = ts; if (bal != null) o.balAfter = bal; o.lastChip = num(r.chip_value); o.lastSubmitted = (r.gateway_submitted_at as string | null) ?? o.lastSubmitted; }
      if (ts < o.firstTs) { o.firstTs = ts; o.balBefore = num(r.robot_balance_before); }
      // intervalo real aposta -> resultado (descarta negativos e outliers)
      const sub = r.gateway_submitted_at as string | null;
      const prov = r.gateway_provider_result_at as string | null;
      if (sub && prov) { const dsec = (Date.parse(prov) - Date.parse(sub)) / 1000; if (dsec > 3 && dsec < 180) deltas.push(dsec); }
    });
    const mediana = (arr: number[]): number | null => {
      if (!arr.length) return null;
      const s = [...arr].sort((a, b) => a - b);
      const m = Math.floor(s.length / 2);
      return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
    };
    const giroIntervaloMedio = mediana(deltas);
    giro_intervalo_medio = giroIntervaloMedio != null ? Math.round(giroIntervaloMedio) : null;
    const lastOid = ordem.length ? ordem[ordem.length - 1] : null;
    let prevBanca = baseSessao;
    const fechadas: unknown[] = [];
    const pausas: number[] = [];           // intervalo resultado -> próxima entrada (s)
    let prevFechadaLastTs: string | null = null;
    let ultimaFechadaTs: string | null = null;
    for (const oid of ordem) {
      const o = ops[oid];
      const aberta = oid === lastOid && botAtivo && !o.hasWin; // só a última, com bot ativo e sem win ainda
      if (aberta) {
        const ult = o.stages[o.stages.length - 1];
        // Tempo do giro atual = quando a aposta foi enviada + mediana do intervalo.
        // É estimativa (giro_estimado=true): o feed não lê o relógio da mesa.
        const sub = o.lastSubmitted;
        const giroEm = sub && giroIntervaloMedio != null ? new Date(Date.parse(sub) + giroIntervaloMedio * 1000).toISOString() : null;
        const segRest = giroEm ? Math.max(0, Math.round((Date.parse(giroEm) - Date.now()) / 1000)) : null;
        operacao_atual = {
          operacao_id: oid, mesa: o.mesa,
          etapa: ult?.etapa ?? 'entrada', gale: ult?.gale ?? 0,
          ficha: o.lastChip, ts: o.firstTs,
          recuperacao_prejuizo: cfg?.management_mode === 'real_loss_recovery',
          submetido_em: sub,                 // quando a aposta deste giro foi enviada
          giro_em: giroEm,                   // estimativa de quando o resultado sai
          segundos_restantes: segRest,       // contagem regressiva (>= 0)
          giro_estimado: true,               // é estimativa, não relógio da mesa
          giro_intervalo_medio: giroIntervaloMedio != null ? Math.round(giroIntervaloMedio) : null,
        };
        continue;
      }
      const resultado: 'green' | 'red' = o.hasWin ? 'green' : 'red';
      const fim = o.stages[o.stages.length - 1];
      const balBefore = o.balBefore ?? prevBanca;
      const liquidoOp = o.balAfter != null && balBefore != null ? Math.round((o.balAfter - balBefore) * 100) / 100 : null;
      operacoes++;
      if (resultado === 'green') { vitorias++; if (o.winGale > 0) recuperacoes_gale++; } else perdas++;
      if (o.balAfter != null) { prevBanca = o.balAfter; if (pico_sessao == null || o.balAfter > pico_sessao) pico_sessao = o.balAfter; }
      fechadas.push({ operacao_id: oid, mesa: o.mesa, numero: fim?.numero ?? null, liquido: liquidoOp, resultado, etapa: fim?.etapa ?? 'entrada', ts: o.lastTs });
      if (o.balAfter != null) serie_saldo.push({ ts: o.lastTs, banca: o.balAfter });
      historico.push({ operacao_id: oid, mesa: o.mesa, etapas: o.stages.map((s) => ({ etapa: s.etapa, numero: s.numero, resultado: s.resultado })), resultado, liquido: liquidoOp, ts: o.lastTs });
      // pausa medida = tempo do resultado de uma operação até a entrada da próxima
      if (prevFechadaLastTs) { const gap = (Date.parse(o.firstTs) - Date.parse(prevFechadaLastTs)) / 1000; if (gap > 0 && gap < 600) pausas.push(gap); }
      prevFechadaLastTs = o.lastTs;
      ultimaFechadaTs = o.lastTs;
    }
    entradas_recentes = fechadas.slice(-5).reverse(); // últimas 5 encerradas, mais recente primeiro
    historico = historico.slice(-20).reverse();       // últimas 20, mais recente primeiro
    // Contagem da PAUSA entre operações: quando não há operação aberta e o bot
    // está ativo, estima quando a próxima operação começa (último resultado +
    // pausa medida). A pausa é medida de verdade, então se adapta ao ritmo real.
    const pausaMedia = mediana(pausas);
    if (operacao_atual == null && botAtivo && ultimaFechadaTs && pausaMedia != null) {
      const em = new Date(Date.parse(ultimaFechadaTs) + pausaMedia * 1000).toISOString();
      proxima_operacao = {
        desde: ultimaFechadaTs,                              // quando a pausa começou (último resultado)
        pausa_media: Math.round(pausaMedia),                 // pausa medida em segundos
        em,                                                  // estimativa de início da próxima operação
        segundos_restantes: Math.max(0, Math.round((Date.parse(em) - Date.now()) / 1000)),
        estimado: true,
      };
    }
  }

  // Ranking Top 3 da comunidade (mesma base da tela /light) — SÓ os números.
  // Seleciona apenas stats; NUNCA o padrão de entrada (reading_items/bet_items/
  // signature). Nome customizado vira rótulo opaco, igual à proteção do /light.
  const { data: rk } = await db
    .from('iautobet_community_ranking_cache')
    .select('name, roi_pct, win_rate_pct, total_operations, distinct_users, total_profit')
    .eq('mode', 'all')
    .gte('total_operations', 20)
    .gte('distinct_users', 2)
    .order('roi_pct', { ascending: false, nullsFirst: false })
    .limit(3);
  const ranking = (rk ?? []).map((r, i) => ({
    modelo: /^Modelo IA [0-9A-F]{6}$/.test(String(r.name ?? '')) ? r.name : `Estratégia da comunidade ${i + 1}`,
    retorno_risco: num(r.roi_pct),      // 48.41 = +48,41%
    acerto: num(r.win_rate_pct),        // % de acerto
    operacoes: num(r.total_operations),
    usuarios: num(r.distinct_users),
    // Mesmo total_profit que o ranking interno (/light) mostra como "Resultado
    // financeiro agregado". num() preserva null na ausência (nunca 0) e aceita negativo.
    resultado_financeiro_agregado: num(r.total_profit),
  }));

  const estado = {
    modo: 'simulado',
    banca: simBal,
    base: baseSessao,
    sessao: Math.round(((simBal ?? 0) - (baseSessao ?? 0)) * 100) / 100,
    sessao_desde: real?.session_started_at ?? null,
    // Contadores e dados da sessão atual (modo live) — sempre presentes.
    operacoes, vitorias, perdas, recuperacoes_gale,
    pico_sessao,
    entradas_recentes, // últimas 5 operações encerradas (mesa, numero, liquido, resultado, etapa, ts)
    operacao_atual,    // operação em andamento (null se não houver) — inclui giro_em/segundos_restantes
    proxima_operacao,  // contagem da pausa entre operações (null durante uma operação)
    giro_intervalo_medio, // mediana real aposta->resultado (s) da sessão; estimativa p/ a contagem
    ranking,           // Top 3 da comunidade: {modelo, retorno_risco, acerto, operacoes, usuarios, resultado_financeiro_agregado}
    // Gestão: 'real_loss_recovery' = recuperação por prejuízo real (quando uma
    // operação fecha no vermelho, as próximas buscam recuperar o prejuízo).
    gestao: cfg?.management_mode ?? null,
    recuperacao_prejuizo: cfg?.management_mode === 'real_loss_recovery',
    plano_gales: num(cfg?.gale_count),               // gales numa operação normal
    plano_gales_recuperacao: num(cfg?.recovery_gale_count), // gales no modo recuperação
    alvo_recuperacao: num(cfg?.recovery_target_profit),
    stop_win: num(cfg?.stop_win),
    stop_loss: num(cfg?.stop_loss),
    // Gatilho do Oppi: quando o bot para por limite. stop_motivo = 'stop_win'
    // quando bateu o Stop Win (hora de abrir o histórico + gráfico da sessão).
    bot_ligado: real?.enabled ?? null,
    parado: real?.stop_reason != null,
    stop_motivo: real?.stop_reason ?? null,
    stop_em: real?.stopped_at ?? null,
    stop_saldo: num(real?.stopped_balance),
  };

  // Catalogador: últimos ~30 giros REAIS de cada mesa (de roleta_resultados) —
  // os giros corridos da roleta, não só os giros do bot. É global (não depende
  // da conta). Principal = Roleta Brasileira em .mesa/.giros; as demais mesas
  // ativas vão em .mesas. Desliga com ?catalogador=0 se a tela não precisar.
  let catalogador: unknown = null;
  if (url.searchParams.get('catalogador') !== '0') {
    const { data: cat } = await db.rpc('oppi_resultados_catalogador', {
      p_principal: 'Roleta_Brasileira', p_por_mesa: 30, p_janela_min: 60,
    });
    catalogador = cat ?? null;
  }

  // historico + serie_saldo são pesados; só vão quando pedidos (?sessao=1),
  // usados na rotina de stop win e no startup da tela (pra nascer completa).
  const comResumo = url.searchParams.get('sessao') === '1' || url.searchParams.get('resumo') === '1';
  const resposta: Record<string, unknown> = { estado, events, cursor, catalogador };
  if (comResumo) resposta.sessao_resumo = { historico, serie_saldo, pico_sessao };
  return json(resposta, 200);
});
