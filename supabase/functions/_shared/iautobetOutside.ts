import { normalizeBetChoice, numbersForBetChoice, OUTSIDE_BET_CODES } from './rouletteBets.ts';

// Códigos nativos derivados do mesmo mapa canônico usado na resolução.
const GROUPS = Object.entries(OUTSIDE_BET_CODES).flatMap(([choice, code]) => {
  const numbers = numbersForBetChoice(choice);
  return code && numbers ? [[code, numbers] as [string, number[]]] : [];
});
const HALVES = GROUPS.filter(([code]) => ['46', '47', '48', '49', '50', '51'].includes(code));
const DOZENS = GROUPS.filter(([code]) => ['43', '44', '45'].includes(code));
const COLUMNS = GROUPS.filter(([code]) => ['40', '41', '42'].includes(code));

const key = (ns: number[]) => [...new Set(ns)].sort((a, b) => a - b).join(',');

/**
 * Converte a lista de números de um sinal externo nos códigos nativos da mesa.
 * Retorna null quando os números não formam exatamente uma (ou duas) apostas
 * externas — nesse caso a aposta NUNCA deve ser enviada.
 */
// Rótulos gerados pelo app -> código nativo da aposta externa.
// A identificação começa pelo tipo que o usuário escolheu antes do sinal.
const LABEL_CODES: Array<[RegExp, string]> = [
  [/vermelh/i, '48'],
  [/pret/i, '49'],
  [/ímpar|impar/i, '50'],
  [/\bpar\b/i, '47'],
  [/baixo|1\s*-\s*18/i, '46'],
  [/alto|19\s*-\s*36/i, '51'],
  [/1[ªa]?\s*d[uú]zia/i, '43'],
  [/2[ªa]?\s*d[uú]zia/i, '44'],
  [/3[ªa]?\s*d[uú]zia/i, '45'],
  [/1[ªa]?\s*coluna/i, '40'],
  [/2[ªa]?\s*coluna/i, '41'],
  [/3[ªa]?\s*coluna/i, '42'],
];

function codesFromLabel(area: string, label: string): string[] | null {
  if (!label) return null;
  const halves = new Set(['46', '47', '48', '49', '50', '51']);
  const hits: string[] = [];
  for (const [re, code] of LABEL_CODES) {
    if (re.test(label) && !hits.includes(code)) hits.push(code);
  }
  if (hits.length === 0) return null;
  if (area === 'meia_mesa') return hits.every((c) => halves.has(c)) && hits.length === 1 ? hits : null;
  if (hits.some((c) => halves.has(c))) return null; // dúzia/coluna nunca usa meia mesa
  if (area === 'duzia_coluna_seca') return hits.length === 1 ? hits : null;
  if (area === 'duzia_coluna_dupla') return hits.length === 2 ? hits : null;
  return null;
}

export function outsideCodeForChoice(choice: string): string | null {
  const normalized = normalizeBetChoice(choice);
  return normalized ? OUTSIDE_BET_CODES[normalized] ?? null : null;
}

export function outsideCodesFor(area: string, numbers: number[], label = ''): string[] | null {
  const byLabel = codesFromLabel(area, label);
  if (byLabel) return byLabel;

  const target = key(numbers);
  const groups: Array<[string, number[]]> = [...DOZENS, ...COLUMNS, ...HALVES];

  if (area === 'meia_mesa') {
    const hit = HALVES.find(([, ns]) => key(ns) === target);
    return hit ? [hit[0]] : null;
  }

  for (const [code, ns] of groups) {
    if (key(ns) === target) return [code];
  }

  if (area === 'duzia_coluna_dupla' || numbers.length === 24) {
    const pairs: Array<[string, number[]]>[] = [DOZENS, COLUMNS];
    for (const set of pairs) {
      for (let i = 0; i < set.length; i++) {
        for (let jx = i + 1; jx < set.length; jx++) {
          if (key([...set[i][1], ...set[jx][1]]) === target) return [set[i][0], set[jx][0]];
        }
      }
    }
  }

  return null;
}
