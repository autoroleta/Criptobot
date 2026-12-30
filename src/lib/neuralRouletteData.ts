// Each pair excludes one of the three dozens/columns. Zero loses for every pair.
export const PAIRS = ['2ª + 3ª dúzias', '1ª + 3ª dúzias', '1ª + 2ª dúzias', '2ª + 3ª colunas', '1ª + 3ª colunas', '1ª + 2ª colunas'] as const;
export const pairHits = (n: number, p: number) => n >= 1 && n <= 36 && (p < 3 ? Math.floor((n - 1) / 12) !== p : (n - 1) % 3 !== p - 3);
export const WINDOW = 8;
export { MIN_NEURAL_ROUNDS as MIN_ROUNDS, hasNeuralSample } from '../../supabase/functions/_shared/neuralSample';
export const MAX_ROUNDS = 10000;
export const NEURAL_TABLES = ['Auto_Roulette_Prag', 'Speed_Auto_Roulette_Prag', 'Speed_Roulette_1', 'Mega_Roulette', 'Roleta_Brasileira', 'Immersive_Roulette_Deluxe', 'Speed_Roulette_2', 'Roulette_Azure'] as const;
export type NeuralRound = { round_id: string; occurred_at: string; numero: number };
export type Example = { x: number[]; y: number; at: number };
export function prepareRounds(rows: NeuralRound[]) {
  const seen = new Set<string>();
  const rounds = rows.filter(r => r.round_id && Number.isInteger(r.numero) && r.numero >= 0 && r.numero <= 36 && Number.isFinite(Date.parse(r.occurred_at)))
    .sort((a, b) => Date.parse(a.occurred_at) - Date.parse(b.occurred_at) || a.round_id.localeCompare(b.round_id))
    .filter(r => !seen.has(r.round_id) && !!seen.add(r.round_id));
  const examples: Example[] = [];
  let tail: number[] = [];
  // Tied timestamps have no trustworthy internal order; don't learn across them or feed gaps.
  rounds.forEach((r, i) => {
    const at = Date.parse(r.occurred_at);
    if (i && at - Date.parse(rounds[i - 1].occurred_at) > 180_000) tail = [];
    if ((i && Date.parse(rounds[i - 1].occurred_at) === at) || (rounds[i + 1] && Date.parse(rounds[i + 1].occurred_at) === at)) { tail = []; return; }
    if (tail.length === WINDOW) examples.push({ x: tail.slice(), y: r.numero, at });
    tail = [...tail.slice(1 - WINDOW), r.numero];
  });
  return { examples, tail, rounds: rounds.length, lastAt: rounds.at(-1)?.occurred_at };
}
export type Score = { opportunities: number; bets: number; wins: number };
export const blankScore = (): Score => ({ opportunities: 0, bets: 0, wins: 0 });
export function tally(score: Score, pair: number, outcome: number) {
  score.opportunities++;
  if (pair < 0) return;
  score.bets++;
  if (pairHits(outcome, pair)) score.wins++;
}
export const netUnits = (s: Score) => 3 * s.wins - 2 * s.bets; // 1 unit per leg; net win +1, loss −2
export function lower95({ wins, bets }: Score) {
  if (!bets) return 0;
  const p = wins / bets, z = 1.96, z2 = z * z;
  return (p + z2 / (2 * bets) - z * Math.sqrt((p * (1 - p) + z2 / (4 * bets)) / bets)) / (1 + z2 / bets);
}
