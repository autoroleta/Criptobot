export type OperationStatus = 'pending' | 'running' | 'won' | 'drawn' | 'lost' | 'canceled' | 'incomplete' | 'blocked';

export interface OperationEvent {
  id: string;
  operation_id?: string | null;
  created_at: string;
  kind: string;
  message: string;
  table_name?: string | null;
  strategy_id?: string | null;
  strategy_name?: string | null;
  stage?: string | null;
  bet_label?: string | null;
  bet_target_type?: 'outside' | 'exact_numbers' | 'mixed' | null;
  profit?: number | null;
  balance?: number | null;
  stake?: number | null;
  hit_number?: number | null;
  event_seq?: number | null;
  meta?: { zero_protection_stake?: number | null; bet_area?: string; bet_label?: string; audit_source?: string; financial?: boolean; balance_before?: number | null; balance_after?: number | null; balance_confirmed?: boolean; financial_inconsistency?: boolean; result_id?: string | null; [key: string]: unknown } | null;
}

export interface OperationAttempt {
  stage: string;
  number: number;
  result: 'won' | 'drawn' | 'lost' | 'pending';
  restart: number;
}

export interface AutomatoOperation {
  id: string;
  strategyId: string | null;
  strategyName: string;
  tableName: string;
  betLabel: string;
  betTargetType: 'outside' | 'exact_numbers' | 'mixed';
  startedAt: string;
  endedAt: string | null;
  status: OperationStatus;
  attempts: OperationAttempt[];
  restarts: number;
  profit: number;
  balanceBefore?: number | null;
  balance: number | null;
  coverage?: number;
  payout?: number;
  events: OperationEvent[];
  stale?: boolean;
  /** 1win result received but not financially recorded: waits for manual review. */
  review?: boolean;
  reviewReason?: string;
  /** Número da roleta que confirmou o gatilho (reading pattern) e disparou esta operação, quando registrado. */
  triggerNumber?: number | null;
}

export interface OperationScoreboard {
  operations: number;
  wins: number;
  hitRate: number;
  result: number;
}

export type OperationCancellationReason = 'table-timeout' | 'paused' | 'robot-unconfirmed' | 'robot-failed' | 'real-table-unmapped' | 'real-table-unverified' | 'feed-unverified' | 'insufficient-balance' | 'provider-chip-limit' | 'provider-rejected' | 'unknown';

const START_KINDS = new Set(['sinal', 'entrada_preparada', 'entrada', 'aguardando_resultado', 'green', 'draw', 'red']);
const RESULT_KINDS = new Set(['green', 'draw', 'red', 'blocked']);
const OUTSIDE_KINDS = new Set(['analise', 'estrategia_criada', 'substituida', 'sinal_ignorado', 'parado', 'erro', 'aviso', 'recusada']);
const FALLBACK_TERMINAL_KINDS = new Set(['loss_completo', 'estrategia_descartada', 'cancelada', 'recusada']);

const time = (value: string) => new Date(value).getTime();
const keyOf = (event: OperationEvent) => event.operation_id ?? `${event.strategy_id ?? 'real'}::${event.table_name ?? 'sem-mesa'}`;
const sameStrategyAndTable = (operation: AutomatoOperation, event: OperationEvent) => operation.strategyId === (event.strategy_id ?? null)
  && operation.tableName === (event.table_name?.split('_').join(' ') || 'Mesa não informada');
const stageNumber = (stage?: string | null) => {
  const match = /^gale(\d+)$/i.exec(stage ?? '');
  return match ? Number(match[1]) + 1 : 1;
};

export function operationCancellationReason(operation: Pick<AutomatoOperation, 'events'>): OperationCancellationReason {
  const canceled = [...operation.events].reverse().find((event) => event.kind === 'cancelada');
  const reason = String(canceled?.meta?.reason ?? canceled?.meta?.ack_status ?? '').toLowerCase();
  const message = canceled?.message.toLowerCase() ?? '';
  if (reason === 'insufficient_balance') return 'insufficient-balance';
  if (reason === 'provider_chip_limit' || reason === 'chipvalue acima do teto') return 'provider-chip-limit';
  if (reason === 'provider_rejected') return 'provider-rejected';
  if (reason === 'settled_attempts_no_next_stage') return 'paused';
  if (reason === 'real_table_unmapped' || message.includes('mesa sem integração real')) return 'real-table-unmapped';
  if (reason === 'real_table_handshake_unverified' || message.includes('mesa ainda não verificada')) return 'real-table-unverified';
  if (reason === 'roulette_feed_unverified' || message.includes('resultados da mesa indisponíveis')) return 'feed-unverified';
  if (reason === 'real_unconfirmed' || reason === 'confirmation_timeout' || message.includes('não foi confirmada pelo robô')) return 'robot-unconfirmed';
  if (reason === 'failed' || message.includes('robô informou falha')) return 'robot-failed';
  if (message.includes('estratégia foi pausada') || message.includes('modo pausado')) return 'paused';
  if (message.includes('mesa não enviou') || message.includes('sem resultado')) return 'table-timeout';
  return 'unknown';
}

function betLabelFrom(event: OperationEvent): string {
  const explicit = event.bet_label?.trim();
  if (explicit) return explicit;
  const patterns = [
    /Entrada efetuada em (.+?) com ficha/i,
    /Fazendo .+? em (.+?) com ficha/i,
    /Aposta (?:simulada )?confirmada[^:]*:\s*(.+?)\s+[—-]\s+R\$/i,
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(event.message);
    if (match?.[1]) return match[1].trim();
  }
  return '';
}

function createOperation(event: OperationEvent): AutomatoOperation {
  return {
    id: event.operation_id ?? event.id,
    strategyId: event.strategy_id ?? null,
    strategyName: event.strategy_name?.trim() || 'Estratégia ativa',
    tableName: event.table_name?.split('_').join(' ') || 'Mesa não informada',
    betLabel: betLabelFrom(event),
    betTargetType: event.bet_target_type === 'outside' || event.bet_target_type === 'mixed' ? event.bet_target_type : 'exact_numbers',
    startedAt: event.created_at,
    endedAt: null,
    status: event.kind === 'sinal' || event.kind === 'entrada_preparada' ? 'pending' : 'running',
    attempts: [],
    restarts: 0,
    profit: 0,
    balanceBefore: typeof event.meta?.balance_before === 'number' ? event.meta.balance_before : null,
    balance: event.balance ?? null,
    events: [],
    triggerNumber: event.kind === 'sinal' && typeof event.hit_number === 'number' ? event.hit_number : null,
  };
}

/** Observações da condição nunca são apostas nem resultados financeiros. */
export const isConditionObservation = (operation: Pick<AutomatoOperation, 'events'>) =>
  operation.events.some((event) => event.kind.startsWith('condicao_') || event.kind === 'entrada_bloqueada');

/** Todos os números da roleta que saíram nesta operação, na ordem (entrada, gale 1, gale 2...), com o resultado de cada rodada. */
export function allHitResults(operation: Pick<AutomatoOperation, 'events'>): { number: number; won: boolean }[] {
  return operation.events
    .filter((event): event is OperationEvent & { hit_number: number } => (event.kind === 'green' || event.kind === 'red' || event.kind === 'draw') && typeof event.hit_number === 'number')
    .map((event) => ({ number: event.hit_number, won: event.kind !== 'red' }));
}

/** Último número da roleta que efetivamente saiu nesta operação (entrada ou gale), com o resultado daquela rodada. */
export function lastHitResult(operation: Pick<AutomatoOperation, 'events'>): { number: number; won: boolean } | null {
  const results = allHitResults(operation);
  return results.length ? results[results.length - 1] : null;
}

/** Horário usado tanto na ordem visual quanto no filtro por período. */
export function operationUpdatedAt(operation: AutomatoOperation): string {
  return [operation.startedAt, operation.endedAt, ...operation.events.map((event) => event.created_at)]
    .filter((value): value is string => !!value && Number.isFinite(Date.parse(value)))
    .reduce((latest, value) => Date.parse(value) > Date.parse(latest) ? value : latest, operation.startedAt);
}

/** Ordem visual única: a atualização mais recente vem primeiro, sem fixar tipo ou status. */
export function sortOperationsNewestFirst(operations: AutomatoOperation[]): AutomatoOperation[] {
  return operations.map((operation) => ({ operation, latest: Date.parse(operationUpdatedAt(operation)) || 0 }))
    .sort((a, b) => b.latest - a.latest
      || Date.parse(b.operation.startedAt) - Date.parse(a.operation.startedAt))
    .map(({ operation }) => operation);
}

/** Combina a consulta dedicada com os eventos ao vivo, sem duplicar nem perder etapas. */
export function mergeConditionHistory(operations: AutomatoOperation[], events: OperationEvent[]): AutomatoOperation[] {
  const names = new Map(operations.filter((operation) => operation.strategyId)
    .map((operation) => [operation.strategyId, operation.strategyName]));
  const rows = new Map<string, OperationEvent>();
  for (const event of [...operations.filter(isConditionObservation).flatMap((operation) => operation.events), ...events]) {
    rows.set(event.id, { ...rows.get(event.id), ...event });
  }
  const observations = groupAutomatoOperations([...rows.values()].map((event) => ({
    ...event, strategy_name: event.strategy_name || names.get(event.strategy_id ?? null),
  }))).filter(isConditionObservation);
  return sortOperationsNewestFirst([...operations.filter((operation) => !isConditionObservation(operation)), ...observations]);
}

/** Agrupa eventos já gravados pelo motor sem alterar sua semântica. */
export function groupAutomatoOperations(source: OperationEvent[]): AutomatoOperation[] {
  const ordered = source
    .map((event, index) => ({ event, index }))
    .sort((a, b) => time(a.event.created_at) - time(b.event.created_at)
      || Number(a.event.event_seq ?? 0) - Number(b.event.event_seq ?? 0)
      || a.index - b.index)
    .map(({ event }) => event);
  const open = new Map<string, AutomatoOperation>();
  const observations = new Map<string, AutomatoOperation>();
  const operations: AutomatoOperation[] = [];

  ordered.forEach((event, index) => {
    if (event.kind.startsWith('condicao_') || event.kind === 'entrada_bloqueada') {
      // Never attach a waiting-condition event to a financial operation, even
      // when an older audit row reused its operation ID.
      const id = `condition:${event.operation_id ?? event.id}`;
      let observation = observations.get(id);
      if (!observation) {
        observation = { ...createOperation(event), id, status: 'running', balance: null, balanceBefore: null };
        observations.set(id, observation);
        operations.push(observation);
      }
      observation.events.push(event);
      const label = String(event.meta?.bet_label ?? '').trim();
      if (label) observation.betLabel = label;
      if (['condicao_resultado', 'condicao_progresso', 'condicao_cancelada', 'entrada_bloqueada'].includes(event.kind)) {
        // A completed cycle counts even while observation continues. Only the
        // final cycle or a satisfied condition ends the observation itself.
        const continuing = ['condicao_resultado', 'condicao_progresso'].includes(event.kind)
          && event.meta?.observation_finished === false;
        observation.status = continuing ? 'running' : 'canceled';
        observation.endedAt = continuing ? null : event.created_at;
      }
      return;
    }
    if (event.kind === 'recuperacao_parcial' || event.kind === 'recuperacao_atualizada' || event.kind === 'recuperacao_encerrada') {
      // Anotação da Recuperação por Prejuízo Real: não abre nem fecha operação,
      // nem soma ao profit (já contabilizado pelo green/red da própria operação).
      // Só anexa à operação (aberta ou já fechada) dona do operation_id.
      const target = event.operation_id ? [...operations].reverse().find((candidate) => candidate.id === event.operation_id) : undefined;
      target?.events.push(event);
      return;
    }
    const key = keyOf(event);
    let operation = open.get(key);
    // A aposta aceita pode ser liquidada depois de um desligamento manual.
    // O cancelamento encerra apenas as próximas tentativas, não o resultado
    // financeiro já comprovado da mesma operação.
    if (!operation && event.operation_id && (event.kind === 'green' || event.kind === 'red' || event.kind === 'draw') && event.meta?.financial === true) {
      operation = [...operations].reverse().find((candidate) => candidate.id === event.operation_id && candidate.status === 'canceled');
    }
    if (!operation && FALLBACK_TERMINAL_KINDS.has(event.kind)) {
      operation = [...operations].reverse().find((candidate) => sameStrategyAndTable(candidate, event)
        && (candidate.status === 'running' || (event.kind === 'estrategia_descartada' && candidate.status === 'lost')));
    }
    const begins = START_KINDS.has(event.kind);
    if (!operation && begins) {
      operation = createOperation(event);
      open.set(key, operation);
      operations.push(operation);
    }
    if (!operation) return;

    operation.events.push(event);
    const eventBetLabel = betLabelFrom(event);
    if (eventBetLabel) operation.betLabel = eventBetLabel;
    if (event.bet_target_type === 'outside' || event.bet_target_type === 'mixed') operation.betTargetType = event.bet_target_type;
    if (event.balance != null) operation.balance = Number(event.balance);
    if (typeof event.meta?.balance_before === 'number') operation.balanceBefore = event.meta.balance_before;
    if (typeof event.meta?.balance_after === 'number') operation.balance = event.meta.balance_after;
    if (event.kind === 'sinal' && typeof event.hit_number === 'number' && operation.triggerNumber == null) operation.triggerNumber = event.hit_number;

    if (event.kind === 'entrada' || event.kind === 'gale') {
      operation.status = 'running';
      const number = stageNumber(event.stage ?? (event.kind === 'entrada' ? 'entrada' : 'gale1'));
      if (!operation.attempts.some((attempt) => attempt.number === number && attempt.restart === operation.restarts)) {
        operation.attempts.push({ stage: event.stage ?? event.kind, number, result: 'pending', restart: operation.restarts });
      }
    }

    if (RESULT_KINDS.has(event.kind)) {
      const number = stageNumber(event.stage);
      let attempt = [...operation.attempts].reverse().find((item) => item.number === number && item.restart === operation?.restarts);
      if (!attempt) {
        attempt = { stage: event.stage ?? 'entrada', number, result: 'pending', restart: operation.restarts };
        operation.attempts.push(attempt);
      }
      attempt.result = event.kind === 'green' ? 'won' : event.kind === 'draw' ? 'drawn' : event.kind === 'red' ? 'lost' : 'pending';
      operation.profit += Number(event.profit ?? 0);
      if (event.kind === 'blocked') {
        operation.status = 'blocked';
        operation.endedAt = event.created_at;
        for (const [openKey, candidate] of open) if (candidate === operation) open.delete(openKey);
      } else if (event.kind === 'green' || event.kind === 'draw') {
        operation.status = event.kind === 'green' ? 'won' : 'drawn';
        operation.endedAt = event.created_at;
        open.delete(key);
      } else {
        const next = ordered.slice(index + 1).find((candidate) => keyOf(candidate) === key || (FALLBACK_TERMINAL_KINDS.has(candidate.kind) && sameStrategyAndTable(operation, candidate)));
        const continues = next && ['gale', 'ciclo', 'loss_completo', 'confirmada'].includes(next.kind);
        // Uma tentativa perdida não encerra a operação. Somente um evento
        // terminal loss_completo pode classificá-la como perda definitiva.
        if (!continues && isStrategicWinNegativePnl(event)) {
          // WIN estratégico encerra a operação (não há gale depois), mesmo com P&L negativo.
          operation.status = 'lost';
          operation.endedAt = event.created_at;
          for (const [openKey, candidate] of open) if (candidate === operation) open.delete(openKey);
        } else if (!continues) operation.status = 'running';
      }
    }

    if (event.kind === 'aviso' && (event.meta?.reason === 'review_required' || event.meta?.reason === 'round_reference_failed')) {
      // Review entries are archived automatically and never stay open as "review".
      operation.status = 'blocked';
      operation.review = false;
      operation.endedAt = event.created_at;
      for (const [openKey, candidate] of open) if (candidate === operation) open.delete(openKey);
    }

    if (event.kind === 'ciclo' && event.stage !== 'ciclos_esgotados') operation.restarts += 1;

    if (event.kind === 'loss_completo') {
      const next = ordered.slice(index + 1).find((candidate) => keyOf(candidate) === key || (candidate.kind === 'estrategia_descartada' && sameStrategyAndTable(operation, candidate)));
      const continues = next?.kind === 'ciclo' && next.stage !== 'ciclos_esgotados';
      if (!continues) {
        operation.status = 'lost';
        operation.endedAt = event.created_at;
        const recordedLosses = operation.events
          .filter((item) => item.kind === 'red')
          .reduce((sum, item) => sum + Number(item.profit ?? 0), 0);
        operation.profit = recordedLosses || Number(event.profit ?? 0);
        for (const [openKey, candidate] of open) if (candidate === operation) open.delete(openKey);
      }
    }

    if (event.kind === 'estrategia_descartada') {
      operation.status = 'lost';
      operation.endedAt = event.created_at;
      const recordedLosses = operation.events
        .filter((item) => item.kind === 'red')
        .reduce((sum, item) => sum + Number(item.profit ?? 0), 0);
      operation.profit = recordedLosses || Number(event.profit ?? 0) || operation.profit;
      for (const [openKey, candidate] of open) if (candidate === operation) open.delete(openKey);
    }

    if (event.kind === 'cancelada') {
      const realizedProfit = operation.events.filter((item) => item.kind === 'red' || item.kind === 'green' || item.kind === 'draw')
        .reduce((sum, item) => sum + Number(item.profit ?? 0), 0);
      operation.status = operation.attempts.some((attempt) => attempt.result !== 'pending') ? 'incomplete' : 'canceled';
      operation.endedAt = event.created_at;
      operation.profit = realizedProfit;
      if (operation.status === 'canceled') operation.balance = null;
      for (const [openKey, candidate] of open) if (candidate === operation) open.delete(openKey);
    }

    if (event.kind === 'recusada') {
      operation.status = 'canceled';
      operation.endedAt = event.created_at;
      operation.profit = 0;
      operation.balance = event.balance ?? null;
      for (const [openKey, candidate] of open) if (candidate === operation) open.delete(openKey);
    }
  });

  return operations.sort((a, b) => {
    if ((a.status === 'running' || a.status === 'pending') && b.status !== 'running' && b.status !== 'pending') return -1;
    if ((b.status === 'running' || b.status === 'pending') && a.status !== 'running' && a.status !== 'pending') return 1;
    return time(b.startedAt) - time(a.startedAt);
  });
}

/** Presentation only: an old Real timeline without a terminal event is not an active wager.
 * Do not fabricate a house result or mutate the original financial events. */
export function classifyStaleRealOperations(operations: AutomatoOperation[], now = Date.now()): AutomatoOperation[] {
  const newestStartedAt = Math.max(...operations.filter((operation) => !isConditionObservation(operation)).map((operation) => Date.parse(operation.startedAt)).filter(Number.isFinite));
  return operations.map((operation) => {
    if (isConditionObservation(operation) || (operation.status !== 'pending' && operation.status !== 'running')) return operation;
    const lastAt = Math.max(...operation.events.map((event) => Date.parse(event.created_at)));
    // Só uma operação Real pode estar ativa por conta. Se outra operação já
    // começou depois, a anterior não pode continuar aparecendo como ativa.
    const superseded = Date.parse(operation.startedAt) < newestStartedAt;
    if (!superseded && (!Number.isFinite(lastAt) || now - lastAt < 10 * 60_000)) return operation;
    const hasConfirmedResult = operation.events.some((event) =>
      ['green', 'red', 'draw'].includes(event.kind) && event.meta?.financial === true);
    return { ...operation, stale: true, status: hasConfirmedResult ? 'incomplete' as const : 'blocked' as const,
      endedAt: operation.events.at(-1)?.created_at ?? operation.startedAt };
  }).sort((a, b) => {
    const aActive = a.status === 'pending' || a.status === 'running';
    const bActive = b.status === 'pending' || b.status === 'running';
    return Number(bActive) - Number(aActive) || Date.parse(b.startedAt) - Date.parse(a.startedAt);
  });
}

export function operationScoreboard(operations: AutomatoOperation[], now = new Date()): OperationScoreboard {
  const today = operations.filter((operation) => {
    if (isConditionObservation(operation)) return false;
    const date = new Date(operation.startedAt);
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth() && date.getDate() === now.getDate();
  });
  const finished = today.filter((operation) => operation.status === 'won' || operation.status === 'drawn' || operation.status === 'lost');
  const financial = today.filter((operation) => operation.status !== 'running' && operation.status !== 'pending' && operation.status !== 'blocked' && operation.status !== 'canceled');
  const wins = finished.filter((operation) => operation.status === 'won').length;
  return {
    operations: finished.length,
    wins,
    hitRate: finished.length ? (wins / finished.length) * 100 : 0,
    result: financial.reduce((sum, operation) => sum + operation.profit, 0),
  };
}

export function latestRobotStatus(events: OperationEvent[], running: boolean): { text: string; error: boolean } {
  const latest = [...events]
    .sort((a, b) => time(b.created_at) - time(a.created_at) || Number(b.event_seq ?? 0) - Number(a.event_seq ?? 0))
    .find((event) => event.kind !== 'sinal_ignorado');
  if (!latest) return { text: running ? 'Analisando as mesas selecionadas…' : 'Robô parado', error: false };
  if (latest.kind === 'erro') return { text: 'O robô encontrou um problema. Veja os detalhes da última operação.', error: true };
  if (latest.kind === 'parado') return { text: 'Robô parado', error: false };
  const table = latest.table_name?.split('_').join(' ') || 'mesa';
  if (latest.kind === 'entrada_bloqueada') return { text: `Entrada não feita na ${table} pela Condição de Entrada${latest.meta?.reason ? `: ${String(latest.meta.reason)}` : ''}.`, error: false };
  if (latest.kind === 'sinal') return { text: `Estratégia confirmada na ${table}.`, error: false };
  if (latest.kind === 'entrada_preparada') return { text: `Preparando a entrada na ${table}…`, error: false };
  if (latest.kind === 'provider_queued') return { text: `Aposta aceita pela 1win na ${table}, na fila para uma rodada. Aguardando resultado…`, error: false };
  if (latest.kind === 'provider_accepted') return { text: `Aposta aceita pela 1win na ${table}. Aguardando resultado…`, error: false };
  if (latest.kind === 'provider_result') return { text: `Resultado recebido da 1win na ${table}. Conferindo saldo e registrando…`, error: false };
  if (latest.kind === 'provider_balance') return { text: `Saldo consultado na 1win. Registrando resultado da ${table}…`, error: false };
  if (latest.kind === 'confirmada') return { text: `Entrada aceita na ${table}. Aguardando resultado…`, error: false };
  if (latest.kind === 'entrada') return { text: `${latest.stage?.startsWith('gale') ? `Realizando entrada do Gale ${stageNumber(latest.stage) - 1}` : 'Realizando a entrada'} na ${table}…`, error: false };
  if (latest.kind === 'aguardando_resultado') return { text: `${latest.stage?.startsWith('gale') ? `Aguardando resultado do Gale ${stageNumber(latest.stage) - 1}` : 'Aguardando resultado'} na ${table}…`, error: false };
  if (latest.kind === 'gale') return { text: `Indo para o Gale ${stageNumber(latest.stage) - 1} na ${table}…`, error: false };
  if (latest.kind === 'green') return { text: `Green confirmado na ${table}. Operação encerrada.`, error: false };
  if (latest.kind === 'draw') return { text: `Empate confirmado na ${table}. Operação encerrada.`, error: false };
  if (latest.kind === 'red') return { text: `Loss confirmado na ${table}.`, error: false };
   if (latest.kind === 'blocked') return { text: latest.meta?.reason === 'result_unconfirmed' ? 'Resultado não confirmado pela 1win. Aposta bloqueada no histórico; o sistema continua monitorando.' : 'Aposta bloqueada para conferência.', error: true };
  if (latest.kind === 'recusada') return { text: 'A última entrada não foi aceita. O robô continua monitorando.', error: true };
  if (latest.kind === 'cancelada') {
    const reason = operationCancellationReason({ events: [latest] });
    if (reason === 'provider-chip-limit') return { text: '1win recusou a tentativa com a mensagem “chipValue acima do teto”. O motivo dessa resposta ainda não foi confirmado; o sistema Real foi desativado por segurança.', error: true };
    if (reason === 'provider-rejected') return { text: 'A 1win recusou a entrada. Nada foi apostado e o sistema continua rodando.', error: true };
    if (reason === 'insufficient-balance') return { text: 'Saldo insuficiente para a próxima tentativa. Nenhuma aposta foi enviada nesta etapa.', error: true };
    if (reason === 'real-table-unmapped') return { text: 'Mesa sem integração Real. Nenhuma entrada foi enviada.', error: true };
    if (reason === 'real-table-unverified') return { text: 'Mesa ainda não verificada para o modo Real. Nenhuma entrada foi enviada.', error: true };
    if (reason === 'feed-unverified') return { text: 'Resultados da mesa indisponíveis. Nenhuma entrada foi enviada.', error: true };
    if (reason === 'robot-unconfirmed') return { text: 'Entrada não confirmada. Verifique a conexão do robô.', error: true };
    if (reason === 'robot-failed') return { text: 'O robô informou falha na entrada.', error: true };
    if (reason === 'paused') return { text: 'Operação interrompida porque a estratégia ou o modo foi pausado.', error: false };
    if (reason === 'table-timeout') return { text: 'Operação cancelada porque a mesa parou de enviar resultados.', error: true };
    return { text: 'Operação cancelada antes da confirmação da entrada.', error: true };
  }
  return { text: running ? 'Analisando as mesas selecionadas…' : 'Robô parado', error: false };
}

export const isOutsideOperationEvent = (event: OperationEvent) => OUTSIDE_KINDS.has(event.kind);
/** "Aposta Direta 2/5" when any event of the operation belongs to a sequence. */
export function directSequenceLabel(operation: Pick<AutomatoOperation, 'events'>): string | null {
  for (const event of operation.events) {
    const round = Number(event.meta?.direct_round);
    if (Number.isFinite(round) && round > 0) {
      const total = Number(event.meta?.direct_total);
      return `Aposta Direta ${round}${Number.isFinite(total) && total > 0 ? `/${total}` : ''}`;
    }
  }
  return null;
}

/** Strategy hit (legs) but net P&L below zero — not a plain "Perdeu". */
export const isStrategicWinNegativePnl = (event: { kind: string; profit?: number | null; meta?: Record<string, unknown> | null }) =>
  event.meta?.strategic_result === 'win' && Number(event.profit ?? 0) < 0;

/** Plain reason for an operation waiting on manual review; never states a win or loss. */
export function reviewReasonText(diagnostic?: string | null): string {
  const base = 'A 1win enviou o resultado, mas o valor não pôde ser confirmado com segurança.';
  const why = diagnostic === 'null_payout_balance_mismatch'
    ? ' A 1win não informou o retorno e o saldo não corresponde a uma perda total.'
    : diagnostic === 'result_evidence_mismatch' || diagnostic === 'evidence_missing'
      ? ' Os dados recebidos não correspondem exatamente a esta aposta.'
      : diagnostic === 'financial_evidence_mismatch' || diagnostic === 'invalid_financial_evidence'
        ? ' Os valores recebidos não fecham com a aposta enviada.'
        : '';
  return `${base}${why} Nenhum valor foi estimado; aguardando revisão.`;
}
