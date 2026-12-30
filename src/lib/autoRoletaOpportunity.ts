import type { AutoMode } from '@/hooks/useAutoStrategies';

export type OpportunityPhase = 'listening' | 'confirming' | 'opportunity' | 'operating' | 'target_reached' | 'paused_limit' | 'error';

export type OpportunityConfig = { enabled: boolean; takeProfit: number };

export type OpportunityState = {
  phase: OpportunityPhase;
  analysisStartBalance: number;
  analysisBalance: number;
  previousLow: number | null;
  candidateLow: number;
  operationStartBalance: number | null;
  operationCurrentBalance: number | null;
  lastClosedStartBalance: number | null;
  lastClosedBalance: number | null;
  windowOpenedAt: string | null;
  windowClosedAt: string | null;
};

export type OpportunityWindow = {
  id: string;
  openedAt: string;
  closedAt: string | null;
  startingBalance: number;
  endingBalance: number | null;
  targetProfit: number;
  closeReason: string | null;
};

export type OpportunitySnapshot = {
  mode: AutoMode;
  config: OpportunityConfig;
  state: OpportunityState | null;
  windows: OpportunityWindow[];
  points: OpportunityPoint[];
};

export type OpportunityPoint = { id: string; createdAt: string; balance: number; profit: number };

export type LowDetectionState = { previousLow: number | null; candidateLow: number; lastBalance: number; descending: boolean };

export function advanceLowDetection(state: LowDetectionState, balance: number) {
  if (balance < state.lastBalance) return { state: { ...state, candidateLow: Math.min(state.candidateLow, balance), lastBalance: balance, descending: true }, higherLowConfirmed: false };
  if (balance > state.lastBalance && state.descending) {
    const confirmed = state.candidateLow;
    return { state: { previousLow: confirmed, candidateLow: balance, lastBalance: balance, descending: false }, higherLowConfirmed: state.previousLow != null && confirmed > state.previousLow };
  }
  return { state: { ...state, candidateLow: state.descending ? state.candidateLow : balance, lastBalance: balance }, higherLowConfirmed: false };
}

export const opportunityPhaseLabel = (phase?: OpportunityPhase | null) => {
  if (phase === 'confirming') return 'Fundo em confirmação';
  if (phase === 'opportunity') return 'Oportunidade confirmada';
  if (phase === 'operating') return 'Operando';
  if (phase === 'target_reached') return 'Meta da janela atingida';
  if (phase === 'paused_limit') return 'Pausado por limite';
  if (phase === 'error') return 'Erro na análise';
  return 'Analisando oportunidade';
};

export function hasHigherConfirmedLow(state: OpportunityState | null) {
  return Boolean(state?.previousLow != null && state.candidateLow > state.previousLow);
}