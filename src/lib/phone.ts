// Padroniza numeros de telefone brasileiros para evitar cadastros duplicados.
// Ex.: "+55 (85) 99963-6863", "5585999636863", "8599636863" -> "85999636863"
export function normalizePhone(raw: string | null | undefined): string {
  let p = (raw || '').replace(/\D/g, '');
  if (!p) return '';

  // remove DDI 55
  if (p.startsWith('55') && p.length > 11) p = p.slice(2);

  // remove zeros de operadora/DDD (ex: 085...)
  while (p.length > 11 && p.startsWith('0')) p = p.slice(1);
  if (p.length === 11 && p.startsWith('0')) p = p.slice(1);

  // celular antigo sem o nono digito: 10 digitos e primeiro digito do numero >= 6
  if (p.length === 10 && /^[6-9]/.test(p.slice(2, 3))) {
    p = `${p.slice(0, 2)}9${p.slice(2)}`;
  }

  return p.slice(0, 11);
}

// Todas as variacoes possiveis do mesmo numero (para buscas em dados antigos)
export function phoneVariants(raw: string | null | undefined): string[] {
  const n = normalizePhone(raw);
  if (!n) return [];
  const set = new Set<string>([n, `55${n}`]);
  if (n.length === 11) {
    const without9 = `${n.slice(0, 2)}${n.slice(3)}`;
    set.add(without9);
    set.add(`55${without9}`);
  }
  return [...set];
}

// ===== Suporte internacional =====
// Brasil continua exatamente como antes. Outros países guardam o número
// completo com DDI, sem cortes e sem inventar o nono dígito.

export interface CountryDial {
  dial: string;
  code: string;
  label: string;
  min: number; // dígitos locais (sem DDI)
  max: number;
}

export const COUNTRY_DIALS: CountryDial[] = [
  { dial: '55', code: 'BR', label: 'Brasil (+55)', min: 10, max: 11 },
  { dial: '351', code: 'PT', label: 'Portugal (+351)', min: 9, max: 9 },
  { dial: '1', code: 'US', label: 'EUA / Canadá (+1)', min: 10, max: 10 },
  { dial: '34', code: 'ES', label: 'Espanha (+34)', min: 9, max: 9 },
  { dial: '44', code: 'GB', label: 'Reino Unido (+44)', min: 9, max: 11 },
  
  { dial: '54', code: 'AR', label: 'Argentina (+54)', min: 10, max: 11 },
  { dial: '56', code: 'CL', label: 'Chile (+56)', min: 8, max: 9 },
  { dial: '52', code: 'MX', label: 'México (+52)', min: 10, max: 10 },
  { dial: '244', code: 'AO', label: 'Angola (+244)', min: 9, max: 9 },
  { dial: '258', code: 'MZ', label: 'Moçambique (+258)', min: 9, max: 9 },
  { dial: '39', code: 'IT', label: 'Itália (+39)', min: 9, max: 11 },
  { dial: '33', code: 'FR', label: 'França (+33)', min: 9, max: 9 },
  { dial: '49', code: 'DE', label: 'Alemanha (+49)', min: 9, max: 11 },
  { dial: '353', code: 'IE', label: 'Irlanda (+353)', min: 9, max: 9 },
  { dial: '41', code: 'CH', label: 'Suíça (+41)', min: 9, max: 9 },
].filter((c) => !!c.label);

export const findDial = (dial: string) => COUNTRY_DIALS.find((c) => c.dial === dial);

/** Código de país sugerido a partir do mercado/locale da sessão. */
export function dialForMarket(market?: string | null): string {
  const m = (market || '').toUpperCase();
  const hit = COUNTRY_DIALS.find((c) => c.code === m);
  return hit?.dial || '55';
}

/**
 * Padroniza o telefone considerando o país escolhido.
 * +55 devolve exatamente o mesmo resultado de normalizePhone (contas antigas intactas).
 */
export function normalizePhoneIntl(raw: string | null | undefined, dial = '55'): string {
  const d = (dial || '55').replace(/\D/g, '') || '55';
  if (d === '55') return normalizePhone(raw);

  let p = (raw || '').replace(/\D/g, '');
  if (!p) return '';
  if (p.startsWith('00')) p = p.slice(2);
  if (p.startsWith(d) && p.length > d.length) p = p.slice(d.length);
  while (p.length > 1 && p.startsWith('0')) p = p.slice(1);
  return `${d}${p}`.slice(0, 15);
}

/** Valida o número local de acordo com o país escolhido. */
export function isValidPhoneIntl(raw: string | null | undefined, dial = '55'): boolean {
  const d = (dial || '55').replace(/\D/g, '') || '55';
  const full = normalizePhoneIntl(raw, d);
  if (d === '55') return full.length >= 10 && full.length <= 11;
  const local = full.slice(d.length);
  const meta = findDial(d);
  const min = meta?.min ?? 6;
  const max = meta?.max ?? 13;
  return local.length >= min && local.length <= max;
}

/**
 * Padroniza um número que já pode vir com DDI. Brasil e números curtos seguem
 * a regra brasileira; números internacionais já normalizados são preservados.
 */
export function normalizeAccountPhone(raw: string | null | undefined): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length <= 11 || digits.startsWith('55') || digits.startsWith('0')) {
    return normalizePhone(digits);
  }
  return digits.slice(0, 15);
}

export function phoneVariantsIntl(raw: string | null | undefined, dial = '55'): string[] {
  const d = (dial || '55').replace(/\D/g, '') || '55';
  if (d === '55') return phoneVariants(raw);
  const full = normalizePhoneIntl(raw, d);
  if (!full) return [];
  return [...new Set([full, full.slice(d.length)])];
}

export function formatPhoneBR(raw: string | null | undefined): string {
  const p = normalizePhone(raw);
  if (p.length === 11) return `(${p.slice(0, 2)}) ${p.slice(2, 7)}-${p.slice(7)}`;
  if (p.length === 10) return `(${p.slice(0, 2)}) ${p.slice(2, 6)}-${p.slice(6)}`;
  return p;
}
