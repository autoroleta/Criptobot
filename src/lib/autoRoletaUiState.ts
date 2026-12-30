import type { AutoMode, AutoStrategy } from '@/hooks/useAutoStrategies';
import type { AutoStrategyGenerator } from '@/hooks/useAutoStrategyGenerators';
import type { AutomatoOperation } from '@/lib/automatoOperations';
import type { OpportunityPhase } from '@/lib/autoRoletaOpportunity';

export type UiTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export type UiState = {
  id: string;
  label: string;
  detail: string;
  tone: UiTone;
};

export function deriveRobotConnection(): UiState & { online: boolean; lastSeenAt: string | null } {
  return { id: 'disabled', label: 'Sem integração', detail: 'A conexão financeira está desativada.', tone: 'neutral', online: false, lastSeenAt: null };
}

export function deriveGeneratorState(generators: AutoStrategyGenerator[]): UiState & { tableNames: string[] } {
  const enabled = generators.filter((generator) => generator.enabled);
  if (!enabled.length) return { id: 'paused', label: 'Criação pausada', detail: 'O gerador não está criando novos modelos.', tone: 'neutral', tableNames: [] };
  const tableNames = [...new Set(enabled.map((generator) => generator.tableName))];
  const hasError = enabled.some((generator) => generator.status === 'error');
  if (hasError) return { id: 'error', label: 'Gerador com erro', detail: 'Uma ou mais mesas precisam de atenção.', tone: 'danger', tableNames };
  const available = enabled.filter((generator) => generator.status !== 'unavailable');
  if (!available.length) return { id: 'waiting-table', label: 'Aguardando mesa disponível', detail: 'A geração começa automaticamente quando uma mesa Real estiver confirmada.', tone: 'warning', tableNames };
  const availableNames = [...new Set(available.map((generator) => generator.tableName))];
  if (available.every((generator) => generator.mode === 'demo' && generator.status === 'waiting'
    && generator.statusMessage === 'Rede GRU: aguardando treino atualizado para os tipos escolhidos')) {
    return { id: 'waiting-neural-training', label: 'Aguardando treino da rede neural', detail: 'A criação de novos padrões aguarda um treino atualizado para os tipos de entrada escolhidos.', tone: 'info', tableNames: availableNames };
  }
  if (available.length !== enabled.length) return { id: 'creating', label: 'Criando modelos', detail: `${availableNames.length} ${availableNames.length === 1 ? 'mesa disponível' : 'mesas disponíveis'} no gerador.`, tone: 'info', tableNames: availableNames };
  return { id: 'creating', label: 'Criando modelos', detail: `${tableNames.length} ${tableNames.length === 1 ? 'mesa selecionada' : 'mesas selecionadas'} no gerador.`, tone: 'info', tableNames };
}

export function deriveStrategyState(strategy: AutoStrategy, botEnabled: boolean, openOperation?: AutomatoOperation | null): UiState {
  if (openOperation?.strategyId === strategy.id && ['running', 'pending'].includes(openOperation.status)) {
    return { id: 'executing', label: 'Em execução', detail: 'Esta estratégia participa da operação atual.', tone: 'warning' };
  }
  if (!strategy.ready) {
    return strategy.origin === 'automatic'
      ? { id: 'paused', label: 'Pausada', detail: 'A análise deste modelo está pausada.', tone: 'neutral' }
      : { id: 'paused', label: 'Pausada', detail: 'Não será usada pelo Bot.', tone: 'neutral' };
  }
  if (!botEnabled) return { id: 'ready', label: 'Disponível', detail: 'Será analisada quando o sistema for ligado.', tone: 'info' };
  if (!strategy.active) return { id: 'ready', label: 'Reserva', detail: 'Em espera: entra em uso quando ficar entre as melhores ou quando a mesa estiver liberada.', tone: 'info' };
  return { id: 'ready', label: 'Em análise', detail: 'Sendo analisada para a próxima operação.', tone: 'success' };
}

export function deriveBotState(input: {
  mode: AutoMode;
  enabled: boolean;
  readyCount: number;
  activeCount?: number;
  monitoringCount?: number;
  openOperation?: AutomatoOperation | null;
  realAccess: boolean;
  connection: ReturnType<typeof deriveRobotConnection>;
  error?: string | null;
  limitPaused?: boolean;
  limitReason?: 'stop_win' | 'stop_loss' | 'insufficient_balance' | 'safety_error' | null;
  opportunityEnabled?: boolean;
  opportunityPhase?: OpportunityPhase | null;
  /** Persisted per-mode switch; null/undefined = not loaded (no claim made). */
  automaticStrategiesEnabled?: boolean | null;
  /** Ready, non-retired automatic strategies of this mode, counted regardless of the switch. */
  automaticReadyCount?: number;
}): UiState {
  if (input.error) {
    return { id: 'error', label: 'Não foi possível atualizar', detail: input.error, tone: 'danger' };
  }
  if (input.limitPaused) {
    if (input.limitReason === 'stop_win') return { id: 'stop-win-reached', label: 'Meta de ganho atingida!', detail: 'Parabéns! O Bot encerrou esta sessão com a meta de ganho alcançada.', tone: 'success' };
    if (input.limitReason === 'insufficient_balance') return { id: 'safety-stop-insufficient-balance', label: 'Sistema desativado por segurança', detail: 'O saldo confirmado ficou abaixo do valor necessário para a próxima entrada. Adicione saldo ou reduza a ficha antes de ligar novamente.', tone: 'warning' };
    if (input.limitReason === 'safety_error') return { id: 'safety-stop-error', label: 'Sistema desativado por segurança', detail: 'Uma falha impediu a operação segura. Confira o aviso e a conexão antes de ligar novamente.', tone: 'danger' };
    return { id: 'limit-paused', label: 'Pausado por limite', detail: 'O saldo ficou abaixo do limite de perda desta sessão.', tone: 'warning' };
  }
  if (!input.enabled) return { id: 'off', label: 'Desligado', detail: 'Nenhuma nova operação será iniciada.', tone: 'neutral' };
  if (input.openOperation) return { id: 'active', label: 'Operação ativa', detail: 'Há uma operação em acompanhamento.', tone: 'warning' };
  if (input.automaticStrategiesEnabled === false && input.readyCount === 0 && (input.automaticReadyCount ?? 0) > 0) {
    return { id: 'no-active-strategies', label: 'Ligado, mas pausado', detail: `A opção "Usar estratégias automáticas" está desligada ${input.mode === 'real' ? 'no Real' : 'no Demo'}, então nenhuma estratégia está em uso. Ligue a opção na aba Estratégias para elas voltarem a analisar.`, tone: 'warning' };
  }
  if (input.readyCount > 0 && (input.activeCount ?? 0) > 0 && input.monitoringCount === 0) return { id: 'no-monitored-tables', label: 'Mesa indisponível no momento', detail: 'As roletas escolhidas nas suas estratégias não estão recebendo resultados agora. Escolha outra roleta na estratégia ou aguarde.', tone: 'warning' };
  if (input.mode === 'real') return input.readyCount === 0
    ? { id: 'waiting-strategy', label: 'Aguardando estratégia', detail: 'Os modelos selecionados analisam os resultados para criar uma estratégia.', tone: 'warning' }
    : { id: 'waiting-pattern', label: 'Analisando estratégias', detail: 'As estratégias acompanham as mesas verificadas; uma entrada só ocorre após a confirmação do padrão.', tone: 'info' };
  if (input.readyCount === 0) return { id: 'waiting-strategy', label: 'Aguardando estratégia', detail: 'Selecione ao menos uma estratégia pronta.', tone: 'warning' };
  if (input.opportunityEnabled) {
    if (input.opportunityPhase === 'operating') return { id: 'active', label: 'Operando', detail: 'A janela operacional está aberta.', tone: 'success' };
    if (input.opportunityPhase === 'opportunity') return { id: 'opportunity', label: 'Oportunidade confirmada', detail: 'A próxima estratégia confirmada poderá abrir a janela operacional.', tone: 'success' };
    if (input.opportunityPhase === 'confirming') return { id: 'confirming-low', label: 'Fundo em confirmação', detail: 'Aguardando uma subida para confirmar a mínima atual.', tone: 'warning' };
    if (input.opportunityPhase === 'error') return { id: 'error', label: 'Erro na análise', detail: 'A análise por oportunidade precisa de atenção.', tone: 'danger' };
    return { id: 'listening-opportunity', label: 'Analisando oportunidade', detail: 'As estratégias são simuladas; novas entradas aguardam um fundo ascendente.', tone: 'info' };
  }
  return { id: 'waiting-pattern', label: 'Analisando estratégias', detail: 'O sistema acompanha as mesas e fará a entrada quando confirmar um padrão.', tone: 'info' };
}