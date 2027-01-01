import { describe, it, expect } from "vitest";
import {
  toMult, realChance, matchPattern, avaliarPadroes, catalogStats,
  describeGatilho, maskedName, type CrashRound, type Pattern,
} from "./engine";

const R = (round_id: number, crash_percent: number): CrashRound => ({ round_id, crash_percent });

// histórico do mais novo ao mais antigo (como o /fast-trade/history)
const base: CrashRound[] = [R(10, 150), R(9, 120), R(8, 180), R(7, 600), R(6, 101)];

const rep = (o: Partial<Pattern> = {}): Pattern => ({
  id: "p1", code: "A7", asset: "btc", type: "repeticao",
  rep_n: 3, rep_dir: "abaixo", rep_x: 2, alvo: 2, protecoes: 2, ativo: true, ...o,
});
const aus = (o: Partial<Pattern> = {}): Pattern => ({
  id: "p2", code: "B2", asset: "todos", type: "ausencia",
  aus_x: 2, aus_n: 3, alvo: 2, protecoes: 2, ativo: true, ...o,
});

describe("conversões e chance", () => {
  it("crash_percent vira multiplicador", () => {
    expect(toMult(200)).toBe(2);
    expect(toMult(544)).toBeCloseTo(5.44);
  });
  it("chance real cai com o alvo e é limitada a 99%", () => {
    expect(realChance(2)).toBeCloseTo(0.475, 3);
    expect(realChance(5)).toBeCloseTo(0.19, 2);
    expect(realChance(1)).toBe(0.99); // não promete mais que isso
  });
});

describe("repetição", () => {
  it("bate quando as N mais recentes satisfazem a direção", () => {
    const m = matchPattern(base, rep()); // 3 seguidas abaixo de 2× → 1.50,1.20,1.80
    expect(m).not.toBeNull();
    expect(m!.referencia_mult).toBe(1.5);
    expect(m!.referencia_round_id).toBe(10);
    expect(m!.alvo).toBe(2);
    expect(m!.chance).toBeCloseTo(0.475, 3);
  });
  it("não bate quando uma das N não satisfaz", () => {
    const quebra = [R(10, 150), R(9, 250), R(8, 180)]; // 2.50× no meio
    expect(matchPattern(quebra, rep())).toBeNull();
  });
  it("direção acima", () => {
    const altos = [R(10, 300), R(9, 210), R(8, 500)];
    expect(matchPattern(altos, rep({ rep_dir: "acima", rep_x: 2 }))).not.toBeNull();
  });
  it("sem rodadas suficientes, não bate", () => {
    expect(matchPattern([R(10, 150)], rep())).toBeNull();
  });
});

describe("ausência", () => {
  it("bate quando não sai o alvo nas N rodadas", () => {
    const frias = [R(10, 150), R(9, 120), R(8, 199)]; // nenhuma ≥ 2× em 3
    const m = matchPattern(frias, aus());
    expect(m).not.toBeNull();
    expect(m!.code).toBe("B2");
  });
  it("não bate se o alvo saiu dentro da janela", () => {
    const comAlvo = [R(10, 150), R(9, 220), R(8, 120)]; // 2.20× dentro das 3
    expect(matchPattern(comAlvo, aus())).toBeNull();
  });
});

describe("avaliarPadroes + dedupe", () => {
  it("retorna o primeiro padrão que bate", () => {
    const m = avaliarPadroes(base, [aus({ aus_n: 3 }), rep()]);
    // aus com aus_n=3 sobre base: 150,120,180 nenhum ≥2× → bate primeiro
    expect(m!.pattern_id).toBe("p2");
  });
  it("não redispara na mesma rodada de referência", () => {
    const ja = { p1: 10 };
    const m = avaliarPadroes(base, [rep()], ja); // rep bateria com ref round 10, já disparado
    expect(m).toBeNull();
  });
  it("ignora padrão inativo", () => {
    expect(avaliarPadroes(base, [rep({ ativo: false })])).toBeNull();
  });
});

describe("estatística e rótulos", () => {
  it("calcula distribuição e streak abaixo de 2×", () => {
    const s = catalogStats(base); // 1.50,1.20,1.80,6.00,1.01
    expect(s.amostra).toBe(5);
    expect(s.pct2x).toBeCloseTo(0.2, 5); // só o 6.00×
    expect(s.streakAbaixo2x).toBe(3); // 1.50,1.20,1.80 antes do 6.00
  });
  it("nome mascarado e gatilho só-admin", () => {
    expect(maskedName("A7")).toBe("Modelo IA A7");
    expect(describeGatilho(rep())).toBe("3 rodadas seguidas abaixo de 2.00×");
    expect(describeGatilho(aus())).toBe("ausência de 2.00× por 3 rodadas");
  });
});
