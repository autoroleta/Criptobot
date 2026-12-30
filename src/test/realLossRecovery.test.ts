import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, type AutomatoConfig } from '@/hooks/useAutomato';
import { buildManagementPreview, buildRecoveryPreview } from '@/lib/autoRoletaManagement';
import { legsPnl, nextRecoveryChip, recoveryNetProfitFactor, OUTSIDE_BET_CODES, normalizeBetChoice } from '@/lib/rouletteBets';
import { outsideCodeForChoice } from '../../supabase/functions/_shared/iautobetOutside';

const MIXED = ['DOZEN_1', 'DOZEN_2', 'COLUMN_1', 'COLUMN_2'];
const recovery = (over: Partial<AutomatoConfig> = {}): AutomatoConfig => ({
  ...DEFAULT_CONFIG, management_mode: 'real_loss_recovery', recovery_target_profit: 1, stake: 0.5, ...over,
});
const chip = (cumulativePnl: number, factor = 2, zeroCost = 0) =>
  nextRecoveryChip({ cumulativePnl, targetProfit: 1, factor, baseStake: 0.5, zeroCost });

describe('Recuperação por Prejuízo Real', () => {
  it('padrão continua multiplicador fixo', () => {
    expect(DEFAULT_CONFIG.management_mode ?? 'fixed_multiplier').toBe('fixed_multiplier');
  });

  it('fixed_multiplier sem regressão: 0,50 x4, entrada + 3 gales x3 = 80', () => {
    const p = buildManagementPreview({ ...DEFAULT_CONFIG, stake: 0.5, gale_count: 3, gale_multiplier: 3, cycle_count: 0 }, 4, MIXED);
    expect(p.rows.map((r) => r.totalStake)).toEqual([2, 6, 18, 54]);
    expect(p.projectedExposure).toBe(80);
  });

  it('fixed_multiplier com ciclos mantém progressão anterior', () => {
    const p = buildManagementPreview({ ...DEFAULT_CONFIG, stake: 10, gale_count: 1, gale_multiplier: 2, cycle_count: 1, cycle_multiplier: 3 }, 2);
    expect(p.rows.map((r) => r.mainStake)).toEqual([20, 40, 120, 240]);
  });

  it('fator de 2 dúzias + 2 colunas é 2 (genérico, sem regra fixa)', () => {
    expect(recoveryNetProfitFactor(MIXED)).toBe(2);
  });

  it('loss parcial -0,50 => próxima ficha 0,75', () => { expect(chip(-0.5)).toBe(0.75); });
  it('depois loss -3,00 => acumulado -3,50 => próxima 2,25', () => { expect(chip(-0.5 - 3)).toBe(2.25); });
  it('green +4,50 => ciclo +1 e ficha volta à base', () => {
    const cumulative = -3.5 + 4.5;
    expect(cumulative).toBe(1);
    expect(chip(cumulative)).toBe(0.5);
  });

  it('retorno parcial Real: P&L vem dos ganhos reais da combinação', () => {
    // 4 fichas de 0,50; número 3 acerta só 1ª dúzia + 3ª? não: 3 = DOZEN_1 + COLUMN_3 → só uma perna paga.
    expect(legsPnl(MIXED.map((choice) => ({ choice, stake: 0.5 })), 3)).toEqual({ grossReturn: 1.5, totalStake: 2, net: -0.5 });
    expect(legsPnl(MIXED.map((choice) => ({ choice, stake: 0.5 })), 1)?.net).toBe(1);
  });

  it('draw (net 0) não exige recuperação', () => { expect(chip(0)).toBe(0.5); });

  it('chance simples: fator 1', () => {
    expect(recoveryNetProfitFactor(['RED'])).toBe(1);
    expect(chip(-0.5, 1)).toBe(1.5);
  });

  it('número exato: fator 35', () => {
    expect(recoveryNetProfitFactor(['NUMBER_17'])).toBe(35);
    expect(chip(-3.5, 35)).toBe(0.13);
  });

  it('proteção zero: custo do zero é somado e ZERO não entra no fator', () => {
    expect(recoveryNetProfitFactor(['DOZEN_1', 'ZERO'], true)).toBe(2);
    expect(chip(-1, 1, 0.1)).toBe(2.1);
  });

  it('tipo desconhecido é fail-safe (sem ficha)', () => {
    expect(recoveryNetProfitFactor(['FOO'])).toBeNull();
    expect(nextRecoveryChip({ cumulativePnl: -1, targetProfit: 1, factor: null, baseStake: 0.5 })).toBeNull();
    expect(buildRecoveryPreview(recovery(), ['FOO']).unavailable).toBe(true);
  });

  it('arredonda sempre para cima no centavo', () => {
    expect(chip(-1.001, 1)).toBe(2.01);
    expect(chip(-0.51)).toBe(0.76);
  });

  it('prévia pior caso ignora gale/cycle multiplier no modo recuperação', () => {
    const a = buildRecoveryPreview(recovery({ gale_count: 3, gale_multiplier: 2, cycle_count: 0 }), MIXED);
    const b = buildRecoveryPreview(recovery({ gale_count: 3, gale_multiplier: 9, cycle_count: 0 }), MIXED);
    expect(a.rows.map((r) => r.chip)).toEqual(b.rows.map((r) => r.chip));
    expect(a.rows.map((r) => r.chip)).toEqual([0.5, 1.5, 4.5, 13.5]);
  });

  it('ciclos carregam o prejuízo para o ciclo seguinte; escopo global e strategy usam a mesma regra', () => {
    const s = buildRecoveryPreview(recovery({ gale_count: 0, cycle_count: 1, cycle_scope: 'strategy' }), MIXED);
    const g = buildRecoveryPreview(recovery({ gale_count: 0, cycle_count: 1, cycle_scope: 'global' }), MIXED);
    expect(s.rows.map((r) => r.chip)).toEqual([0.5, 1.5]);
    expect(g).toEqual(s);
  });

  it('reload/restart: ficha é função pura do P&L persistido', () => {
    expect(chip(-3.5)).toBe(chip(-3.5));
  });

  it('encoder 1win mantém códigos das apostas externas', () => {
    expect(OUTSIDE_BET_CODES.DOZEN_1).toBe('43');
    expect(OUTSIDE_BET_CODES.COLUMN_2).toBe('41');
    expect(outsideCodeForChoice('RED')).toBe('48');
    expect(normalizeBetChoice('number:17')).toBe('NUMBER_17');
  });

  it('impede envio quando não há ficha válida (limite/insuficiente)', () => {
    expect(nextRecoveryChip({ cumulativePnl: -1, targetProfit: 1, factor: 0, baseStake: 0.5 })).toBeNull();
  });
});

describe('Recuperação Parcelada (dividir o prejuízo em N vitórias)', () => {
  it('padrão (1 parcela) é idêntico à recuperação integral de sempre', () => {
    expect(nextRecoveryChip({ cumulativePnl: -13, targetProfit: 1, factor: 2, baseStake: 0.5, remainingInstallments: 1 }))
      .toBe(nextRecoveryChip({ cumulativePnl: -13, targetProfit: 1, factor: 2, baseStake: 0.5 }));
  });

  it('4 parcelas: ficha exige só 1/4 do prejuízo + meta, não o prejuízo inteiro', () => {
    // -13 / 4 = 3.25 + meta 1 = 4.25 necessário; fator 2 => ficha 2.13 (bem menor que os 7.00 da recuperação integral)
    expect(nextRecoveryChip({ cumulativePnl: -13, targetProfit: 1, factor: 2, baseStake: 0.5, remainingInstallments: 4 })).toBe(2.13);
    expect(nextRecoveryChip({ cumulativePnl: -13, targetProfit: 1, factor: 2, baseStake: 0.5, remainingInstallments: 1 })).toBe(7);
  });

  it('última parcela (remaining=1) absorve o resíduo inteiro, igual ao modo integral', () => {
    expect(nextRecoveryChip({ cumulativePnl: -9.75, targetProfit: 1, factor: 2, baseStake: 0.5, remainingInstallments: 1 })).toBe(5.38);
  });

  it('mais parcelas sempre pede uma ficha menor ou igual para o mesmo prejuízo', () => {
    const c1 = nextRecoveryChip({ cumulativePnl: -20, targetProfit: 1, factor: 2, baseStake: 0.5, remainingInstallments: 1 })!;
    const c2 = nextRecoveryChip({ cumulativePnl: -20, targetProfit: 1, factor: 2, baseStake: 0.5, remainingInstallments: 2 })!;
    const c5 = nextRecoveryChip({ cumulativePnl: -20, targetProfit: 1, factor: 2, baseStake: 0.5, remainingInstallments: 5 })!;
    expect(c1).toBeGreaterThan(c2);
    expect(c2).toBeGreaterThan(c5);
  });

  it('prévia de pior caso usa o número de parcelas configurado em toda a progressão', () => {
    const integral = buildRecoveryPreview(recovery({ gale_count: 3, cycle_count: 0, recovery_installments: 1 }), MIXED);
    const parcelado = buildRecoveryPreview(recovery({ gale_count: 3, cycle_count: 0, recovery_installments: 4 }), MIXED);
    expect(parcelado.rows.map((r) => r.chip)).not.toEqual(integral.rows.map((r) => r.chip));
    // A 1ª tentativa ainda não tem prejuízo acumulado (ficha = base nos dois modos); a partir da 2ª, parcelado pede menos.
    parcelado.rows.slice(1).forEach((row, i) => expect(row.chip!).toBeLessThan(integral.rows[i + 1].chip!));
  });

  it('0 ou número inválido de parcelas cai no comportamento padrão (1)', () => {
    expect(nextRecoveryChip({ cumulativePnl: -13, targetProfit: 1, factor: 2, baseStake: 0.5, remainingInstallments: 0 }))
      .toBe(nextRecoveryChip({ cumulativePnl: -13, targetProfit: 1, factor: 2, baseStake: 0.5, remainingInstallments: 1 }));
  });
});
