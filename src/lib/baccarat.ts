/**
 * Speed Baccarat 1 (Pragmatic) — preparação de interface apenas.
 * Desativado por padrão. Nenhum envio ao 1win existe aqui: o adaptador
 * de Baccarat ainda será definido no backend. Nunca usar o comando da roleta.
 */
export const BACCARAT_TABLE = {
  name: 'Speed Baccarat 1',
  provider: 'pragmatic',
  gameId: 'v_pragmatic:speedbaccarat1',
  tableId: 'pwnhicogrzeodk79',
} as const;

export type BaccaratSide = 'player' | 'banker' | 'tie';
export const BACCARAT_SIDES: { id: BaccaratSide; label: string }[] = [
  { id: 'player', label: 'Jogador' },
  { id: 'banker', label: 'Banca' },
  { id: 'tie', label: 'Empate' },
];

/** Ligado por padrão (só Demo); VITE_BACCARAT_ENABLED === 'false' esconde. */
export function isBaccaratEnabled(env: Record<string, unknown> = import.meta.env): boolean {
  return env.VITE_BACCARAT_ENABLED !== 'false';
}

/** Real fica bloqueado até existir o adaptador verificado no backend. */
export const BACCARAT_REAL_AVAILABLE = false;

export type BaccaratRound = { roundId: string; winner: BaccaratSide; live: boolean };

/**
 * Chave única por ordem: a mesma rodada nunca recebe duas ordens.
 * Resultados iguais em rodadas diferentes têm chaves diferentes.
 */
export function baccaratOrderKey(tableId: string, roundId: string, side: BaccaratSide) {
  return `${tableId}:${roundId}:${side}`;
}

/** Resultados históricos (live=false) nunca disparam entrada. */
export function canTriggerEntry(round: BaccaratRound, alreadyOrdered: Set<string>, side: BaccaratSide) {
  return round.live && !alreadyOrdered.has(baccaratOrderKey(BACCARAT_TABLE.tableId, round.roundId, side));
}
