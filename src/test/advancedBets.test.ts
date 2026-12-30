import { describe, it, expect } from 'vitest';
import { advancedNumbers, validateAdvancedLegs, advancedLegsPnl, raceToLegs, UI_TO_NATIVE, VALIDATED_BET_CODES, formatSelection } from '../../supabase/functions/_shared/advancedBets';
import { resolveBetService, isSupportTestAccount, SUPPORT_TEST_USER_ID as ID, SUPPORT_TEST_EMAIL as EM } from '../../supabase/functions/_shared/betService';
import { payoutForBetChoice, legsPnl, recoveryNetProfitFactor } from '../../supabase/functions/_shared/rouletteBets';

const env = (o: Record<string, string>) => (n: string) => o[n];
const both = { BETSVC_API_KEY: 'k', BETSVC_WS_URL: 'ws://187.77.240.224:7037/bet', BETSVC_NEXT_WS_URL: 'ws://187.77.240.224:17037/bet' };
const acc = { user_id: ID, username: EM };

describe('roteamento', () => {
  it('todas as contas usam a produção', () => {
    expect(resolveBetService(ID, acc, env(both)).betUrl.port).toBe('7037');
    expect(resolveBetService('11111111-1111-1111-1111-111111111111', null, env(both)).kind).toBe('prod');
  });
  it('produção nunca aponta para a porta isolada', () => {
    expect(() => resolveBetService(null, null, env({ ...both, BETSVC_WS_URL: 'ws://187.77.240.224:17037/bet' }))).toThrow();
  });
  it('isSupportTestAccount continua exigindo conta vinculada', () => { expect(isSupportTestAccount(ID, null)).toBe(false); });
});

describe('contrato nativo', () => {
  it('mapeia tipos da mesa', () => {
    expect(UI_TO_NATIVE).toMatchObject({ number: 'straight', line: 'sixline', firstFour: 'firstfour' });
  });
  it('exemplos validados têm geometria válida', () => {
    for (const k of Object.keys(VALIDATED_BET_CODES)) { const [kind, sel] = k.split(':'); expect(advancedNumbers(kind, sel)).not.toBeNull(); }
    expect(formatSelection([35, 34])).toBe('34_35');
  });
  it('recusa combinações inválidas', () => {
    for (const [k, s] of [['split', '3_4'], ['split', '35_34'], ['split', '0_4'], ['corner', '3_4_6_7'], ['street', '2_3_4'], ['sixline', '34_35_36_37_38_39'], ['trio', '0_1_3'], ['straight', '37'], ['split', '1_1']])
      expect(advancedNumbers(k, s)).toBeNull();
    expect(validateAdvancedLegs([{ kind: 'split', selection: '34_35', chips: 1 }], 6)).toBe('chip_above_limit');
    expect(validateAdvancedLegs([{ kind: 'sector', selection: '1', chips: 1 }], 1)).toBe('unknown_kind');
  });
  it('pagamentos dos novos tipos e regressão dos antigos', () => {
    expect(advancedLegsPnl([{ kind: 'corner', selection: '19_20_22_23', chips: 1 }], 1, 20)?.net).toBe(8);
    expect(advancedLegsPnl([{ kind: 'sixline', selection: '31_32_33_34_35_36', chips: 2 }], 0.5, 1)?.net).toBe(-1);
    expect(payoutForBetChoice('split:34_35')).toBe(18);
    expect(payoutForBetChoice('RED')).toBe(2); expect(payoutForBetChoice('DOZEN_1')).toBe(3); expect(payoutForBetChoice('NUMBER_7')).toBe(36);
    expect(legsPnl([{ choice: 'street:34_35_36', stake: 1 }], 35)?.net).toBe(11);
    expect(recoveryNetProfitFactor(['firstfour:0_1_2_3'])).toBe(8);
  });
});

describe('Race', () => {
  it('sobreposições somam fichas e custo total', () => {
    const { legs, totalChips } = raceToLegs([[35, 3, 26, 0, 32], [3, 26, 0]]);
    expect(legs.find(l => l.selection === '26')?.chips).toBe(2);
    expect(totalChips).toBe(8);
    expect(advancedLegsPnl(legs, 1, 26)?.net).toBe(72 - 8);
  });
});

import { canUseAdvancedKinds as canAdv } from '../../supabase/functions/_shared/betService';
describe('advanced Real authorization', () => {
  it('libera qualquer usuário com a própria conta vinculada', () => {
    const id = '00000000-0000-0000-0000-000000000000';
    expect(canAdv(id, { user_id: id, username: 'x@y.com' })).toBe(true);
    expect(canAdv(id, { user_id: ID, username: EM })).toBe(false);
    expect(canAdv(id, null)).toBe(false);
  });
});

describe('pernas da IA de R$ 35,50 (71 fichas de R$ 0,10)', () => {
  const sel = ['1_2_3_4_5_6', '16_17_18_19_20_21', '19_20_21_22_23_24', '28_29_30_31_32_33', '4_5_6_7_8_9'];
  const legs = sel.map((selection) => ({ kind: 'sixline', selection, chips: 71 }));
  it('passam na validação e mantêm o total', () => {
    expect(validateAdvancedLegs(legs, 0.1, 5)).toBeNull();
    expect(advancedLegsPnl(legs, 0.1, 37 - 37)?.totalStake).toBe(35.5);
    expect(validateAdvancedLegs([{ kind: 'split', selection: '34_35', chips: 71 }], 0.1)).toBeNull();
    expect(validateAdvancedLegs([{ kind: 'straight', selection: '7', chips: 120 }], 0.1)).toBeNull();
  });
  it('continua recusando fichas inválidas', () => {
    for (const chips of [0, -1, 1.5, 1001, NaN]) expect(validateAdvancedLegs([{ kind: 'sixline', selection: sel[0], chips }], 0.1)).toBe('invalid_chips');
  });
});
