// Padronização de telefones compartilhada pelas edge functions.
// Mesma lógica de src/lib/phone.ts (mantidas em paralelo de propósito).

export function normalizePhone(raw: string | null | undefined): string {
  let p = String(raw || '').replace(/\D/g, '');
  if (!p) return '';
  if (p.startsWith('55') && p.length > 11) p = p.slice(2);
  while (p.length > 11 && p.startsWith('0')) p = p.slice(1);
  if (p.length === 11 && p.startsWith('0')) p = p.slice(1);
  if (p.length === 10 && /^[6-9]/.test(p.slice(2, 3))) p = `${p.slice(0, 2)}9${p.slice(2)}`;
  return p.slice(0, 11);
}

export function phoneVariants(raw: string | null | undefined): string[] {
  const n = normalizePhone(raw);
  if (!n) return [];
  const set = new Set<string>([n, `55${n}`]);
  if (n.length === 11) {
    const w = `${n.slice(0, 2)}${n.slice(3)}`;
    set.add(w);
    set.add(`55${w}`);
  }
  return [...set];
}

/**
 * Padroniza considerando o DDI. +55 mantém exatamente o comportamento antigo.
 * Para os demais países o número fica completo com DDI, sem cortes.
 */
export function normalizePhoneIntl(raw: string | null | undefined, dial = '55'): string {
  const d = String(dial || '55').replace(/\D/g, '') || '55';
  if (d === '55') return normalizePhone(raw);
  let p = String(raw || '').replace(/\D/g, '');
  if (!p) return '';
  if (p.startsWith('00')) p = p.slice(2);
  if (p.startsWith(d) && p.length > d.length) p = p.slice(d.length);
  while (p.length > 1 && p.startsWith('0')) p = p.slice(1);
  return `${d}${p}`.slice(0, 15);
}

/** Variações de busca para qualquer telefone (BR ou internacional). */
export function anyPhoneVariants(raw: string | null | undefined): string[] {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return [];
  const set = new Set<string>([digits, ...phoneVariants(digits)]);
  return [...set].filter(Boolean);
}

export const isSyntheticEmail = (e: string | null | undefined) =>
  !!e && e.toLowerCase().endsWith('@roleta.app');
