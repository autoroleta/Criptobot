import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '@/hooks/useAutomato';
import { buildManagementPreview } from '@/lib/autoRoletaManagement';

describe('prévia da gestão', () => {
  it('reproduz tentativas, recomeços e unidades da aposta principal', () => {
    const preview = buildManagementPreview({ ...DEFAULT_CONFIG, stake: 10, gale_count: 1, gale_multiplier: 2, cycle_count: 1, cycle_multiplier: 3, zero_protection: false }, 2);
    expect(preview.rows.map((row) => row.mainStake)).toEqual([20, 40, 120, 240]);
    expect(preview.projectedExposure).toBe(420);
  });

  it('mantém a proteção zero separada com ficha padrão de 10%', () => {
    const preview = buildManagementPreview({ ...DEFAULT_CONFIG, stake: 25, gale_count: 1, gale_multiplier: 2, cycle_count: 0, zero_protection: true, zero_stake: null, zero_gale_multiplier: 2 }, 1);
    expect(preview.rows).toMatchObject([{ mainStake: 25, zeroStake: 2.5, totalStake: 27.5 }, { mainStake: 50, zeroStake: 5, totalStake: 55 }]);
    expect(preview.mainExposure).toBe(75);
    expect(preview.zeroExposure).toBe(7.5);
    expect(preview.projectedExposure).toBe(82.5);
  });

  it('mantém a mesma prévia matemática nos dois escopos de recomeço', () => {
    const strategy = buildManagementPreview({ ...DEFAULT_CONFIG, stake: 10, cycle_scope: 'strategy', gale_count: 1, cycle_count: 1 }, 1);
    const global = buildManagementPreview({ ...DEFAULT_CONFIG, stake: 10, cycle_scope: 'global', gale_count: 1, cycle_count: 1 }, 1);
    expect(global).toEqual(strategy);
  });

  it('calcula a série inicial e 50 recomeços com 50 gales, múltiplas fichas e zero', () => {
    const preview = buildManagementPreview({ ...DEFAULT_CONFIG, stake: 1, gale_count: 50, gale_multiplier: 1, cycle_count: 50, cycle_multiplier: 1, zero_protection: true, zero_stake: 0.5, zero_gale_multiplier: 1, zero_cycle_multiplier: 1 }, 3);
    expect(preview.rows).toHaveLength(51 * 51);
    expect(preview.rows.at(-1)).toMatchObject({ cycle: 51, attempt: 51, mainStake: 3, zeroStake: 0.5, totalStake: 3.5 });
    expect(preview.mainExposure).toBe(7803);
    expect(preview.zeroExposure).toBe(1300.5);
    expect(preview.projectedExposure).toBe(9103.5);
  });

  it('preserva os cálculos dos cinco primeiros recomeços ao aumentar para 50', () => {
    const config = { ...DEFAULT_CONFIG, stake: 1, gale_count: 1, gale_multiplier: 1.1, cycle_multiplier: 1.1, zero_protection: false };
    const previous = buildManagementPreview({ ...config, cycle_count: 5 });
    const expanded = buildManagementPreview({ ...config, cycle_count: 50 });
    expect(expanded.rows).toHaveLength(102);
    expect(expanded.rows.slice(0, previous.rows.length)).toEqual(previous.rows);
    expect(expanded.projectedExposure).toBeGreaterThan(previous.projectedExposure);
    expect(buildManagementPreview({ ...config, cycle_count: 50, cycle_scope: 'global' })).toEqual(expanded);
  });

  it('mantém a recuperação por prejuízo durante os 50 recomeços', () => {
    const config = { ...DEFAULT_CONFIG, management_mode: 'real_loss_recovery' as const, stake: 1, recovery_target_profit: 1, gale_count: 0, zero_protection: false };
    const previous = buildManagementPreview({ ...config, cycle_count: 5 }, 1, ['choice:vermelho']);
    const expanded = buildManagementPreview({ ...config, cycle_count: 50 }, 1, ['choice:vermelho']);
    expect(expanded.unavailable).toBe(false);
    expect(expanded.rows).toHaveLength(51);
    expect(expanded.rows.slice(0, previous.rows.length)).toEqual(previous.rows);
    expect(Number.isFinite(expanded.projectedExposure)).toBe(true);
    expect(expanded.rows.at(-1)?.cycle).toBe(51);
    expect(expanded.projectedExposure).toBeGreaterThan(previous.projectedExposure);
  });
});