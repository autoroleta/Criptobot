import { describe, expect, it } from 'vitest';
import { simulatePlay, simulateSet } from '../lib/roletaProfitSim';

describe('simulação financeira da roleta', () => {
  it('calcula 10 números pela quantidade real de fichas', () => {
    const result = simulatePlay({
      result: 'green',
      attempt: 1,
      betArea: 'numeros_exatos_vizinhos',
      chipCount: 10,
    }, 10);

    expect(result).toEqual({ cost: 100, gross: 360, profit: 260 });
  });

  it('calcula duas dúzias pelo custo das duas fichas e retorno de uma vencedora', () => {
    const result = simulatePlay({
      result: 'green',
      attempt: 1,
      betArea: 'duzia_coluna_dupla',
      chipCount: 30,
    }, 25);

    expect(result).toEqual({ cost: 50, gross: 75, profit: 25 });
  });

  it('calcula duas colunas identificadas pelo rótulo de uma IA', () => {
    const result = simulatePlay({
      result: 'green',
      attempt: 1,
      betArea: 'ia_neural',
      betLabel: '1ª Coluna + 2ª Coluna',
      chipCount: 30,
    }, 25);

    expect(result).toEqual({ cost: 50, gross: 75, profit: 25 });
  });

  it('não transforma uma coluna seca em várias fichas', () => {
    const result = simulatePlay({
      result: 'red',
      attempt: null,
      betArea: 'ia_neural',
      betLabel: '2ª Coluna',
      chipCount: 30,
    }, 25);

    expect(result).toEqual({ cost: 118.75, gross: 0, profit: -118.75 });
  });

  it('meia mesa da IA Neural usa progressão 1x, 2x, 4x', () => {
    const green2 = simulatePlay({
      result: 'green',
      attempt: 2,
      betArea: 'ia_neural',
      betLabel: 'Baixo (1-18)',
      chipCount: 10,
    }, 25);

    // custo: 25 + 50 = 75; retorno da ficha vencedora: 2 x 50 = 100
    expect(green2).toEqual({ cost: 75, gross: 100, profit: 25 });

    const red = simulatePlay({
      result: 'red',
      attempt: null,
      betArea: 'ia_neural',
      betLabel: 'Alto (19-36)',
      chipCount: 10,
    }, 25);

    // custo: 25 + 50 + 100 = 175
    expect(red).toEqual({ cost: 175, gross: 0, profit: -175 });
  });

  it('dúzia seca da IA Neural usa progressão 1x, 1,5x, 2,25x', () => {
    const green3 = simulatePlay({
      result: 'green',
      attempt: 3,
      betArea: 'ia_neural',
      betLabel: '3ª Duzia',
      chipCount: 12,
    }, 25);

    // custo: 25 + 37,5 + 56,25 = 118,75; retorno: 3 x 56,25 = 168,75
    expect(green3).toEqual({ cost: 118.75, gross: 168.75, profit: 50 });
  });

  it('IA de Ausência: green vale +300 em qualquer tentativa, red custa 2850', () => {
    for (const attempt of [1, 2, 3]) {
      const green = simulatePlay({
        result: 'green',
        attempt,
        betArea: 'ia_ausencia',
        betLabel: '10 atrasados + 1 vizinho',
        chipCount: 30,
      }, 25);

      // custo: 24 x 25 = 600; retorno da ficha vencedora: 36 x 25 = 900
      expect(green).toEqual({ cost: 600, gross: 900, profit: 300 });
    }

    const red = simulatePlay({
      result: 'red',
      attempt: null,
      betArea: 'ia_ausencia',
      betLabel: '10 atrasados + 1 vizinho',
      chipCount: 30,
    }, 25);

    // custo: 600 + 900 + 1350 = 2850
    expect(red).toEqual({ cost: 2850, gross: 0, profit: -2850 });
  });

  it('23 greens e 2 reds de ausência com ficha 25 fecham em +1200', () => {
    const green = { result: 'green' as const, attempt: 1, betArea: 'ia_ausencia', betLabel: '10 atrasados + 1 vizinho', chipCount: 30 };
    const red = { result: 'red' as const, attempt: null, betArea: 'ia_ausencia', betLabel: '10 atrasados + 1 vizinho', chipCount: 30 };
    const plays = [...Array(23).fill(green), red, red];
    const total = plays.reduce((sum, p) => sum + (simulatePlay(p, 25)?.profit ?? 0), 0);

    expect(total).toBe(1200);
  });

  it('rótulo "Predição Neural Pro" usa a quantidade real de fichas, não 24', () => {
    const red = simulatePlay({
      result: 'red',
      attempt: null,
      betArea: 'ia_ausencia',
      betLabel: 'Predição Neural Pro',
      chipCount: 10,
    }, 25);

    // 10 fichas fixas de 25 nas 3 tentativas
    expect(red).toEqual({ cost: 750, gross: 0, profit: -750 });

    const green = simulatePlay({
      result: 'green',
      attempt: 2,
      betArea: 'ia_ausencia',
      betLabel: 'Predição Neural Pro',
      chipCount: 10,
    }, 25);

    // custo: 250 + 250 = 500; retorno: 36 x 25 = 900
    expect(green).toEqual({ cost: 500, gross: 900, profit: 400 });
  });

  it('rótulo "Números 1, 7, 15 e 27" usa as 4 fichas gravadas', () => {
    const green = simulatePlay({
      result: 'green',
      attempt: 1,
      betArea: 'ia_ausencia',
      betLabel: 'Números 1, 7, 15 e 27',
      chipCount: 4,
    }, 25);

    // custo: 4 x 25 = 100; retorno: 36 x 25 = 900
    expect(green).toEqual({ cost: 100, gross: 900, profit: 800 });
  });

  it('BacBo paga 1:1 com progressão 1x, 2x, 4x', () => {
    const green1 = simulatePlay({
      result: 'green',
      attempt: 1,
      betArea: 'bacbo',
      betLabel: 'Banker',
      chipCount: null,
    }, 25);
    expect(green1).toEqual({ cost: 25, gross: 50, profit: 25 });

    const red = simulatePlay({
      result: 'red',
      attempt: null,
      betArea: 'bacbo',
      betLabel: 'Player',
      chipCount: null,
    }, 25);
    expect(red).toEqual({ cost: 175, gross: 0, profit: -175 });
  });
  it('dúzia/coluna seca: green rende +2 fichas em qualquer tentativa', () => {
    for (const attempt of [1, 2, 3]) {
      const g = simulatePlay({
        result: 'green',
        attempt,
        betArea: 'duzia_coluna_seca',
        betLabel: '2ª Coluna',
        chipCount: 30,
      }, 25);
      expect(g?.profit).toBe(50);
    }

    const red = simulatePlay({
      result: 'red',
      attempt: null,
      betArea: 'duzia_coluna_seca',
      betLabel: '2ª Coluna',
      chipCount: 30,
    }, 25);
    expect(red?.profit).toBeCloseTo(-118.75, 2);
  });

  it('176 greens e 27 reds na dúzia/coluna seca fecham em +R$5.593,75', () => {
    const plays = [
      ...Array.from({ length: 176 }, (_, i) => ({
        result: 'green' as const,
        attempt: (i % 3) + 1,
        betArea: 'duzia_coluna_seca',
        betLabel: '2ª Coluna',
        chipCount: 30,
      })),
      ...Array.from({ length: 27 }, () => ({
        result: 'red' as const,
        attempt: null,
        betArea: 'duzia_coluna_seca',
        betLabel: '2ª Coluna',
        chipCount: 30,
      })),
    ];
    const sum = simulateSet(plays, 25);
    expect(sum.simulated).toBe(203);
    expect(sum.profit).toBeCloseTo(5593.75, 2);
  });
});
