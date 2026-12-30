// Condição de Entrada (SE pode entrar) e Gerenciamento de Valores (COM QUANTO entrar).
// Base only: not yet applied by the betting engine.
export type StakeMode = 'default' | 'masaniello' | 'manual';
export type AccuracyAction = 'activate' | 'deactivate';
export type AccuracyOperator = 'above' | 'below';

export interface EntryConditionConfig {
  enabled: boolean;
  after_green: boolean;
  after_red: boolean;
  after_x_greens_enabled: boolean;
  after_x_greens: number;
  after_x_losses_enabled: boolean;
  after_x_losses: number;
  accuracy_filter_enabled: boolean;
  accuracy_action: AccuracyAction;
  accuracy_operator: AccuracyOperator;
  accuracy_threshold: number;
  stake_management_mode: StakeMode;
}

export const DEFAULT_ENTRY_CONDITION: EntryConditionConfig = {
  enabled: false,
  after_green: false,
  after_red: false,
  after_x_greens_enabled: false,
  after_x_greens: 2,
  after_x_losses_enabled: false,
  after_x_losses: 2,
  accuracy_filter_enabled: false,
  accuracy_action: 'activate',
  accuracy_operator: 'above',
  accuracy_threshold: 70,
  stake_management_mode: 'default',
};

export type ConfigSource = 'strategy' | 'global' | 'current';

export function hasEntryRules(c: EntryConditionConfig | null | undefined) {
  return Boolean(c?.enabled && (c.after_green || c.after_red || c.after_x_greens_enabled || c.after_x_losses_enabled || c.accuracy_filter_enabled));
}

export function validateEntryCondition(c: EntryConditionConfig): string[] {
  const errors: string[] = [];
  const int = (v: number) => Number.isInteger(v) && v >= 1 && v <= 50;
  if (c.after_green && c.after_red) errors.push('Escolha apenas uma opção: depois de Green ou depois de Red.');
  if (c.after_x_greens_enabled && c.after_x_losses_enabled) errors.push('Escolha apenas uma opção: entrar após Greens ou após Reds.');
  if ((c.after_green && c.after_x_losses_enabled) || (c.after_red && c.after_x_greens_enabled)) errors.push('Regras de Green e Red conflitam entre si.');
  if (c.after_x_greens_enabled && !int(c.after_x_greens)) errors.push('Quantidade de Greens deve ser entre 1 e 50.');
  if (c.after_x_losses_enabled && !int(c.after_x_losses)) errors.push('Quantidade de Reds deve ser entre 1 e 50.');
  if (c.accuracy_filter_enabled && !(Number.isFinite(c.accuracy_threshold) && c.accuracy_threshold >= 0 && c.accuracy_threshold <= 100)) errors.push('Percentual deve ser entre 0 e 100.');
  if (!['default', 'masaniello', 'manual'].includes(c.stake_management_mode)) errors.push('Modo de gerenciamento inválido.');
  return errors;
}

/** Individual > Global > comportamento atual. */
export function resolveEntryCondition(global: EntryConditionConfig | null | undefined, strategy: EntryConditionConfig | null | undefined): { source: ConfigSource; config: EntryConditionConfig | null } {
  if (hasEntryRules(strategy)) return { source: 'strategy', config: strategy! };
  if (hasEntryRules(global)) return { source: 'global', config: global! };
  return { source: 'current', config: null };
}

/** Individual Manual/Masaniello > Individual gestão própria > Global Manual/Masaniello > gestão global atual. Only the stake is overridden. */
export function resolveStakeManagement(global: EntryConditionConfig | null | undefined, strategy: EntryConditionConfig | null | undefined, strategyHasOwnManagement: boolean): { source: ConfigSource; mode: StakeMode } {
  if (strategy?.enabled && strategy.stake_management_mode !== 'default') return { source: 'strategy', mode: strategy.stake_management_mode };
  if (strategyHasOwnManagement) return { source: 'strategy', mode: 'default' };
  if (global?.enabled && global.stake_management_mode !== 'default') return { source: 'global', mode: global.stake_management_mode };
  return { source: 'current', mode: 'default' };
}

export interface EntryContext { lastResult: 'green' | 'red' | null; consecutiveGreens: number; consecutiveLosses: number; accuracy: number | null }

/** Pure evaluation for future use by the engine; null config means current behavior (allowed). */
export function canEnter(config: EntryConditionConfig | null, ctx: EntryContext): boolean {
  if (!config) return true;
  if (config.after_green && ctx.lastResult !== 'green') return false;
  if (config.after_red && ctx.lastResult !== 'red') return false;
  if (config.after_x_greens_enabled && ctx.consecutiveGreens < config.after_x_greens) return false;
  if (config.after_x_losses_enabled && ctx.consecutiveLosses < config.after_x_losses) return false;
  if (config.accuracy_filter_enabled) {
    if (ctx.accuracy == null) return true;
    const hit = config.accuracy_operator === 'above' ? ctx.accuracy >= config.accuracy_threshold : ctx.accuracy <= config.accuracy_threshold;
    return config.accuracy_action === 'activate' ? hit : !hit;
  }
  return true;
}

export function rowToConfig(row: Partial<EntryConditionConfig> | null | undefined): EntryConditionConfig | null {
  if (!row) return null;
  return { ...DEFAULT_ENTRY_CONDITION, ...row, accuracy_threshold: Number(row.accuracy_threshold ?? 70) } as EntryConditionConfig;
}

export type Outcome = 'green' | 'loss';
export interface EntryState {
  /** Consolidated operation outcomes, oldest first (green / loss completo). */
  outcomes: { result: Outcome; at: string }[];
  /** Outcomes at or before this instant were already used to release an entry. */
  consumedThrough?: string | null;
  /** True while a gale or cycle of the current operation is running. */
  inOperation?: boolean;
}
export interface EntryDecision { allowed: boolean; reason: string; source: 'strategy' | 'global' | 'default'; rule?: string; consumes?: boolean }

/** Mirrors the DB gate `iautobet_evaluate_entry_condition`. Acima = >=, Abaixo = <=. */
export function evaluateEntryConditions(global: EntryConditionConfig | null | undefined, strategy: EntryConditionConfig | null | undefined, state: EntryState): EntryDecision {
  const { source, config: c } = resolveEntryCondition(global, strategy);
  const src = source === 'current' ? 'default' : source;
  if (!c || state.inOperation) return { allowed: true, reason: 'Entrada liberada', source: src };
  const last = state.outcomes.at(-1)?.result ?? null;
  const fresh = state.outcomes.filter((o) => !state.consumedThrough || o.at > state.consumedThrough);
  let streak = 0; const kind = fresh.at(-1)?.result;
  for (let i = fresh.length - 1; i >= 0 && fresh[i].result === kind; i--) streak++;
  const block = (rule: string, reason: string): EntryDecision => ({ allowed: false, reason, source: src, rule });
  if (c.after_green && last !== 'green') return block('after_green', 'Aguardando Green anterior');
  if (c.after_red && last !== 'loss') return block('after_red', 'Aguardando Loss anterior');
  if (c.after_x_greens_enabled) { const n = kind === 'green' ? streak : 0; if (n < c.after_x_greens) return block('after_x_greens', `Aguardando ${n}/${c.after_x_greens} Greens`); }
  if (c.after_x_losses_enabled) { const n = kind === 'loss' ? streak : 0; if (n < c.after_x_losses) return block('after_x_losses', `Aguardando ${n}/${c.after_x_losses} Losses`); }
  if (c.accuracy_filter_enabled) {
    const recent = state.outcomes.slice(-50);
    if (recent.length) {
      const acc = Math.round((1000 * recent.filter((o) => o.result === 'green').length) / recent.length) / 10;
      if (!canEnter({ ...c, after_green: false, after_red: false, after_x_greens_enabled: false, after_x_losses_enabled: false }, { lastResult: null, consecutiveGreens: 0, consecutiveLosses: 0, accuracy: acc }))
        return block('accuracy', `Assertividade atual: ${acc}% | limite: ${c.accuracy_threshold}%`);
    }
  }
  return { allowed: true, reason: 'Entrada liberada', source: src, consumes: c.after_x_greens_enabled || c.after_x_losses_enabled };
}

// ---------- Progressão Manual (only the base chip per step) ----------
export type StepType = 'base' | 'gale';
export interface ManualStep { cycle: number; step: number; type: StepType; value: number | null }

/** Grid for cycles × (1 + gales); keeps any previously saved value (also from steps outside the grid). */
export function buildManualGrid(cycles: number, gales: number, saved: ManualStep[]): ManualStep[] {
  const c = Math.max(1, Math.floor(cycles || 1)); const g = Math.max(0, Math.floor(gales || 0));
  const map = new Map(saved.map((s) => [`${s.cycle}:${s.step}`, s.value]));
  const out: ManualStep[] = [];
  for (let cy = 1; cy <= c; cy++) for (let st = 0; st <= g; st++) out.push({ cycle: cy, step: st, type: st === 0 ? 'base' : 'gale', value: map.get(`${cy}:${st}`) ?? null });
  return out;
}

/** Merges edited grid into the saved list without dropping values outside the current grid. */
export function mergeManualSteps(saved: ManualStep[], grid: ManualStep[]): ManualStep[] {
  const map = new Map(saved.map((s) => [`${s.cycle}:${s.step}`, s]));
  for (const s of grid) if (s.value != null) map.set(`${s.cycle}:${s.step}`, s);
  return [...map.values()].sort((a, b) => a.cycle - b.cycle || a.step - b.step);
}

export const MANUAL_MISSING_MESSAGE = 'Configure o valor da entrada para todas as etapas antes de ativar a Progressão Manual.';
export function missingManualSteps(grid: ManualStep[]) { return grid.filter((s) => !(typeof s.value === 'number' && Number.isFinite(s.value) && s.value > 0)); }

/** Total chips of one entry, keeping per-item quantities (Race repeats, splits, corners…). */
export function entryChips(items: { chips?: number | null }[]) {
  return items.reduce((sum, i) => sum + Math.max(1, Math.round(Number(i.chips) || 1)), 0);
}

/** Worst case: every step of every cycle is played. Returns null when a value is missing. */
export function manualMaxCost(grid: ManualStep[], chipsPerEntry: number): number | null {
  if (missingManualSteps(grid).length) return null;
  return Math.round(grid.reduce((sum, s) => sum + (s.value as number) * chipsPerEntry, 0) * 100) / 100;
}

/** Manual chip for (0-based cycle level, gale). null = block, never fallback. */
export function manualStageChip(steps: ManualStep[], cycleLevel: number, gale: number): number | null {
  return steps.find((s) => s.cycle === cycleLevel + 1 && s.step === gale)?.value ?? null;
}
