export type SimBet = {
  bet_id: string;
  roleta: string;
  status: 'accepted' | 'settled' | 'void';
  stake: number | string;
  payout: number | string | null;
  numero: number | null;
  round_id: string | null;
  balance_after: number | string | null;
  created_at: string;
  settled_at: string | null;
};

const dayFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
});
export const localDay = (date: Date) => dayFormat.format(date);

function cents(value: SimBet['stake'] | null) {
  if (value == null || value === '') throw new Error('missing_amount');
  const amount = Math.round(Number(value) * 100);
  if (!Number.isSafeInteger(amount)) throw new Error('invalid_amount');
  return amount;
}

// The simulator debits on acceptance. Stored payout is NET, not the amount credited.
export function buildHistory(bets: SimBet[]) {
  const daily = new Map<string, { bets: number; stake: number; payout: number; profit: number }>();
  const transactions: { id: string; bet_id: string; game: string; type: 'bet' | 'win' | 'refund'; amount: number; created_at: string }[] = [];
  const games = [];
  for (const bet of bets) {
    const stake = cents(bet.stake);
    const base = { bet_id: bet.bet_id, game: bet.roleta };
    if (stake <= 0) throw new Error('invalid_stake');
    transactions.push({ ...base, id: `${bet.bet_id}:bet`, type: 'bet', amount: -stake / 100, created_at: bet.created_at });
    if (bet.status === 'accepted') continue;
    if (!bet.settled_at) throw new Error('missing_settlement');
    if (bet.status === 'void') {
      transactions.push({ ...base, id: `${bet.bet_id}:refund`, type: 'refund', amount: stake / 100, created_at: bet.settled_at });
      continue;
    }
    if (bet.status !== 'settled') throw new Error('invalid_status');
    const profit = cents(bet.payout);
    const gross = stake + profit;
    if (gross < 0) throw new Error('invalid_return');
    if (gross > 0) transactions.push({ ...base, id: `${bet.bet_id}:win`, type: 'win', amount: gross / 100, created_at: bet.settled_at });
    games.push({
      ...base, round_id: bet.round_id, number: bet.numero, stake: stake / 100,
      payout: gross / 100, profit: profit / 100, result: profit > 0 ? 'win' : profit < 0 ? 'loss' : 'draw',
      balance_after: bet.balance_after == null ? null : cents(bet.balance_after) / 100,
      created_at: bet.created_at, settled_at: bet.settled_at,
    });
    const date = localDay(new Date(bet.settled_at));
    const day = daily.get(date) ?? { bets: 0, stake: 0, payout: 0, profit: 0 };
    day.bets++;
    day.stake += stake;
    day.payout += gross;
    day.profit += profit;
    daily.set(date, day);
  }
  return {
    transactions: transactions.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 100),
    game_history: games.sort((a, b) => Date.parse(b.settled_at) - Date.parse(a.settled_at)).slice(0, 100),
    daily_totals: [...daily].sort(([a], [b]) => b.localeCompare(a)).map(([date, day]) => ({
      date, bets: day.bets, stake: day.stake / 100, payout: day.payout / 100, profit: day.profit / 100,
    })),
  };
}
