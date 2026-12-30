// Aceite do Sistema Real: resumo exibido no aviso e ordem segura "registrar aceite → ligar".
import { formatBRL } from '@/lib/automatoFormat';

export const REAL_CONSENT_VERSION = 'real-consent-v1';
export const CONSENT_FAILED_MESSAGE = 'Não foi possível registrar seu aceite. O sistema Real não foi ativado. Tente novamente.';
export const CONSENT_CHANGED_MESSAGE = 'A configuração mudou desde que este aviso foi aberto. Confira os novos valores e aceite novamente. O sistema Real não foi ativado.';

export type RealConsentConfig = {
  management_mode?: string | null; stake?: number | null; gale_count?: number | null; gale_multiplier?: number | null;
  cycle_count?: number | null; cycle_multiplier?: number | null; cycle_scope?: string | null; recovery_target_profit?: number | null;
  zero_protection?: boolean | null; zero_stake?: number | null; zero_gale_multiplier?: number | null; zero_cycle_multiplier?: number | null;
  stop_win?: number | null; stop_loss?: number | null; stop_limit_unit?: string | null; direct_enabled?: boolean | null; direct_rounds?: number | null;
  direct_stop_wins?: number | null; direct_stop_losses?: number | null; direct_continue_on_strategic_win_negative_pnl?: boolean | null;
  masaniello?: { initial_bank?: number | null; total_operations?: number | null; target_wins?: number | null; min_stake?: number | null; max_stake?: number | null; payout_override?: number | null; gale_count?: number | null; cycle_count?: number | null; stop_win?: number | null; stop_loss?: number | null } | null;
  entry_conditions?: { scope?: string; strategy_id?: string | null; manual_steps?: { cycle: number; step: number; type?: string; value: number }[] }[] | null;
};
export type RealConsentBetItem = { key: string; label?: string; numbers?: number[]; chips?: number };
export type RealConsentStrategy = { id: string; name: string; table_names?: string[] | null; bet_items?: RealConsentBetItem[] | null };
export type RealConsentSnapshot = {
  config: RealConsentConfig;
  strategies?: { automatic_strategies_enabled?: boolean; strategies?: RealConsentStrategy[]; generators?: { id: string; table_name?: string | null }[] } | null;
  account?: { provider?: string | null; login_masked?: string | null } | null;
  balance?: { balance?: number | null; confirmed_at?: string | null } | null;
  hash?: string;
  consent_version?: string;
};
export type SummaryRow = { label: string; value: string };

const money = (v?: number | null) => formatBRL(Number(v ?? 0));
const mult = (v?: number | null) => `×${String(Number(v ?? 1)).replace('.', ',')}`;
const limit = (v?: number | null) => Number(v ?? 0) > 0 ? money(v) : 'Desligado';
const count = (v?: number | null) => Number(v ?? 0) > 0 ? String(Number(v)) : 'Sem limite';

export function consentConfigRows(c: RealConsentConfig): SummaryRow[] {
  const m = c.masaniello;
  if (m) {
    const rows: SummaryRow[] = [
      { label: 'Modo de gestão', value: 'Masaniello (sobrepõe as outras gestões)' },
      { label: 'Banca do plano', value: money(m.initial_bank) },
      { label: 'Total de entradas', value: String(Number(m.total_operations ?? 0)) },
      { label: 'Meta de acertos', value: String(Number(m.target_wins ?? 0)) },
      { label: 'Valor das entradas', value: 'Calculado pelo Masaniello' },
      { label: 'Quantidade de gales', value: Number(m.gale_count ?? 0) === 0 ? 'Nenhum' : String(m.gale_count) },
      { label: 'Quantidade de ciclos', value: Number(m.cycle_count ?? 0) === 0 ? 'Nenhum' : String(m.cycle_count) },
      { label: 'Stake mínima', value: money(m.min_stake) },
      { label: 'Stake máxima', value: Number(m.max_stake ?? 0) > 0 ? money(m.max_stake) : 'Sem limite' },
      { label: 'Payout', value: Number(m.payout_override ?? 0) > 0 ? `${String(Number(m.payout_override)).replace('.', ',')}x` : 'Automático' },
      { label: 'Stop Win', value: limit(m.stop_win) },
      { label: 'Stop Loss', value: limit(m.stop_loss) },
    ];
    return rows;
  }
  const recovery = c.management_mode === 'real_loss_recovery';
  const cycles = Number(c.cycle_count ?? 0);
  const rows: SummaryRow[] = [
    { label: 'Modo de gestão', value: recovery ? 'Recuperação por Prejuízo Real' : 'Multiplicador Fixo' },
    { label: 'Valor da entrada / ficha inicial', value: money(c.stake) },
    { label: 'Quantidade de gales', value: Number(c.gale_count ?? 0) === 0 ? 'Nenhum' : String(c.gale_count) },
  ];
  if (recovery) {
    rows.push({ label: 'Próximas fichas', value: 'Calculadas automaticamente pelo prejuízo real' });
    rows.push({ label: 'Meta de lucro por ciclo', value: money(c.recovery_target_profit) });
  } else if (Number(c.gale_count ?? 0) > 0) rows.push({ label: 'Multiplicador do gale', value: mult(c.gale_multiplier) });
  rows.push({ label: 'Quantidade de ciclos', value: cycles === 0 ? 'Nenhum' : String(cycles) });
  if (cycles > 0) {
    rows.push({ label: 'Escopo dos ciclos', value: c.cycle_scope === 'global' ? 'Global' : 'Por estratégia' });
    if (!recovery) rows.push({ label: 'Multiplicador do ciclo', value: mult(c.cycle_multiplier) });
  }
  rows.push({ label: 'Proteção no zero', value: c.zero_protection ? 'Ligada' : 'Desligada' });
  if (c.zero_protection) {
    rows.push({ label: 'Ficha no zero', value: c.zero_stake ? money(c.zero_stake) : `${money(Math.max(0.1, Math.round(Number(c.stake ?? 0) * 10) / 100))} (10% da entrada)` });
    rows.push({ label: 'Multiplicador gale zero', value: mult(c.zero_gale_multiplier) });
    if (cycles > 0) rows.push({ label: 'Multiplicador ciclo zero', value: mult(c.zero_cycle_multiplier) });
  }
  const pct = c.stop_limit_unit === 'percent';
  const lim = (v?: number | null) => pct ? (Number(v ?? 0) > 0 ? `${String(Number(v)).replace('.', ',')}% da banca ao ligar` : 'Desligado') : limit(v);
  rows.push({ label: 'Stop Win', value: lim(c.stop_win) }, { label: 'Stop Loss', value: lim(c.stop_loss) });
  rows.push({ label: 'Aposta Direta', value: c.direct_enabled ? 'Ligada' : 'Desligada' });
  if (c.direct_enabled) {
    rows.push({ label: 'Rodadas', value: count(c.direct_rounds) }, { label: 'Parar após wins', value: count(c.direct_stop_wins) }, { label: 'Parar após losses', value: count(c.direct_stop_losses) },
      { label: 'WIN estratégico com P&L negativo', value: c.direct_continue_on_strategic_win_negative_pnl ? 'Sequência continua' : 'Conta como LOSS direto' });
  }
  for (const e of c.entry_conditions ?? []) {
    const steps = [...(e.manual_steps ?? [])].sort((a, b) => a.cycle - b.cycle || a.step - b.step);
    const byCycle = new Map<number, string[]>();
    for (const s of steps) byCycle.set(s.cycle, [...(byCycle.get(s.cycle) ?? []), `${s.step === 0 ? 'Entrada' : `G${s.step}`} ${money(s.value)}`]);
    const scope = e.scope === 'global' ? 'Global' : 'Estratégia';
    if (!byCycle.size) rows.push({ label: `Progressão Manual (${scope})`, value: 'Sem valores' });
    for (const [cycle, parts] of byCycle) rows.push({ label: `Progressão Manual (${scope}) · Ciclo ${cycle}`, value: parts.join(' · ') });
  }
  return rows;
}

const isAutomaticStrategy = (x: RealConsentStrategy & { origin?: string | null }) =>
  x.origin ? x.origin === 'automatic' : /^Modelo IA\b/i.test(x.name ?? '');

/** Strategies that will actually operate; automatic models are hidden when automatic use is off. */
export function consentStrategyCards(s: RealConsentSnapshot): { name: string; tables: string[]; bets?: RealConsentBetItem[] }[] {
  const autoOff = s.strategies?.automatic_strategies_enabled === false;
  const list = (s.strategies?.strategies ?? []).filter((x) => !(autoOff && isAutomaticStrategy(x)));
  const cards: { name: string; tables: string[]; bets?: RealConsentBetItem[] }[] = list.map((x) => ({ name: x.name, tables: x.table_names ?? [], bets: x.bet_items ?? [] }));
  const gens = s.strategies?.generators ?? [];
  if (gens.length && !autoOff) cards.push({ name: 'Modelos automáticos', tables: [...new Set(gens.map((g) => g.table_name).filter(Boolean) as string[])] });
  return cards;
}

export function consentStrategyLines(s: RealConsentSnapshot): string[] {
  return consentStrategyCards(s).map((c) => `${c.name}${c.tables.length ? ` — ${c.tables.join(', ')}` : ''}`);
}

const SECRET_KEY = /pass|senha|token|cipher|secret|session_ref|jwt/i;
/** True when any key or value looks like a credential. */
export function snapshotHasSecrets(value: unknown): boolean {
  if (value == null || typeof value !== 'object') return false;
  return Object.entries(value as Record<string, unknown>).some(([k, v]) => SECRET_KEY.test(k) || snapshotHasSecrets(v));
}

export const canConfirmConsent = (accepted: boolean, busy: boolean, snapshot: RealConsentSnapshot | null) => accepted && !busy && Boolean(snapshot?.hash);

/** Records the consent first; only a confirmed record allows activation. */
export async function confirmConsentThenActivate(deps: {
  hash: string;
  record: (hash: string) => Promise<{ ok: boolean; changed?: boolean }>;
  activate: () => Promise<void>;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  let recorded: { ok: boolean; changed?: boolean };
  try { recorded = await deps.record(deps.hash); } catch { recorded = { ok: false }; }
  if (!recorded.ok) return { ok: false, message: recorded.changed ? CONSENT_CHANGED_MESSAGE : CONSENT_FAILED_MESSAGE };
  await deps.activate();
  return { ok: true };
}

const KIND_NAME: Record<string, string> = { split: 'Cavalo', street: 'Rua', corner: 'Canto', sixline: 'Linha', trio: 'Trio', firstfour: 'Primeiros quatro' };

/** Bet lines shown in the Real consent: type, numbers, chips per entry, chip value and total cost. */
export function consentBetSummary(items: RealConsentBetItem[] | null | undefined, chipValue?: number | null) {
  const list = Array.isArray(items) ? items : [];
  const lines = list.map((it) => {
    const adv = /^choice:(split|street|corner|sixline|trio|firstfour):([\d_]+)$/.exec(it.key);
    const num = /^number:(\d{1,2})$/.exec(it.key);
    const chips = typeof it.chips === 'number' && Number.isInteger(it.chips) && it.chips >= 1 ? it.chips : 1;
    const type = adv ? KIND_NAME[adv[1]] : num ? 'Número' : 'Aposta externa';
    const numbers = adv ? adv[2].split('_').join(' · ') : num ? num[1] : (it.label ?? it.key).replace(/ ×\d+$/, '');
    return { type, numbers, chips };
  });
  const chips = lines.reduce((a, l) => a + l.chips, 0);
  const value = Number(chipValue ?? 0);
  return { lines, chips, chipValue: value, total: Math.round(chips * value * 100) / 100 };
}
