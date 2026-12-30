import { describe, expect, it } from 'vitest';
import { buildHistory, type SimBet } from '../../supabase/functions/operai-extension-balance/history';
import { canUseExtension } from '../../supabase/functions/_shared/extensionKey';
import { SIM_REAL_EMAIL, SIM_REAL_USER_ID } from '../../supabase/functions/_shared/betService';

describe('Acesso à extensão', () => {
  const roles = new Set<string>();
  function dbFor(email = '', unavailable = false) {
    return {
      auth: { admin: { getUserById: async () => ({ data: { user: { email } }, error: null }) } },
      from(table: string) {
        expect(table).toBe('user_roles');
        const filters: Record<string, string> = {};
        return {
          select() { return this; },
          eq(key: string, value: string) { filters[key] = value; return this; },
          async maybeSingle() {
            expect(filters.role).toBe('influencer');
            const data = roles.has(filters.user_id) ? { user_id: filters.user_id } : null;
            return { data, error: unavailable ? new Error('offline') : null };
          },
        };
      },
    } as unknown as Parameters<typeof canUseExtension>[0];
  }

  it('confere o dono da chave a cada consulta, inclusive depois de remover o papel', async () => {
    const db = dbFor();
    roles.add('a');
    expect(await canUseExtension(db, 'a')).toBe(true);
    expect(await canUseExtension(db, 'b')).toBe(false);
    roles.delete('a');
    expect(await canUseExtension(db, 'a')).toBe(false);
  });

  it('mantém o acesso original sem liberar outra conta pelo e-mail', async () => {
    expect(await canUseExtension(dbFor(SIM_REAL_EMAIL), SIM_REAL_USER_ID)).toBe(true);
    expect(await canUseExtension(dbFor(SIM_REAL_EMAIL), 'b')).toBe(false);
    expect(await canUseExtension(dbFor('outro@example.org'), SIM_REAL_USER_ID)).toBe(false);
  });

  it('não autoriza quando a verificação falha', async () => {
    await expect(canUseExtension(dbFor('', true), 'b')).rejects.toThrow('auth_unavailable');
  });
});

const bet: SimBet = {
  bet_id: 'a', roleta: 'Roleta', status: 'settled', stake: '10.20', payout: '2.35',
  numero: 0, round_id: 'r', balance_after: 102.35,
  created_at: '2026-01-02T02:59:00Z', settled_at: '2026-01-02T02:59:30Z',
};

describe('Histórico privado da extensão', () => {
  it('separa o crédito bruto do lucro e agrupa pelo dia da liquidação em Brasília', () => {
    const result = buildHistory([bet, { ...bet, bet_id: 'b', payout: -7.2, settled_at: '2026-01-02T03:01:00Z' }]);
    expect(result.transactions.map(t => t.amount)).toEqual([3, 12.55, -10.2, -10.2]);
    expect(result.game_history[0]).toMatchObject({ number: 0, result: 'loss', profit: -7.2, payout: 3 });
    expect(result.daily_totals).toEqual([
      { date: '2026-01-02', bets: 1, stake: 10.2, payout: 3, profit: -7.2 },
      { date: '2026-01-01', bets: 1, stake: 10.2, payout: 12.55, profit: 2.35 },
    ]);
  });

  it('estorna cancelamentos e não inventa resultado para apostas abertas', () => {
    const result = buildHistory([
      { ...bet, status: 'void', payout: null },
      { ...bet, bet_id: 'b', status: 'accepted', settled_at: null, payout: null },
    ]);
    expect(result.transactions.map(t => t.amount)).toEqual([10.2, -10.2, -10.2]);
    expect(result.game_history).toEqual([]);
    expect(result.daily_totals).toEqual([]);
  });

  it('contabiliza o dia inteiro mesmo quando a lista é limitada', () => {
    const result = buildHistory(Array.from({ length: 101 }, (_, i) => ({ ...bet, bet_id: String(i), payout: -10.2 })));
    expect(result.game_history).toHaveLength(100);
    expect(result.transactions).toHaveLength(100);
    expect(result.daily_totals[0]).toMatchObject({ bets: 101, profit: -1030.2, payout: 0 });
  });
});
