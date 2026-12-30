// Pure rules shared by the schedule UI. The server re-validates everything.
export const SCHEDULE_TOLERANCE_MS = 7_000;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/;
export const DATETIME_RE = /^(\d{2})\/(\d{2})\/(\d{4}) ([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/;

export type TimeEntryBet = { key: string; label: string; numbers: number[] };
export type TimeEntryDraft = { time: string; repeat_daily: boolean; enabled?: boolean; date?: string | null; bet_items?: TimeEntryBet[] | null; table_name?: string | null };

/** Auto-inserts the "DD/MM/AAAA HH:MM:SS" separators as the user types plain digits (keeps pasted separators working too). */
export function maskScheduleDateTime(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 14);
  let out = '';
  for (let i = 0; i < digits.length; i++) {
    if (i === 2 || i === 4) out += '/';
    if (i === 8) out += ' ';
    if (i === 10 || i === 12) out += ':';
    out += digits[i];
  }
  return out;
}

/** Extracts every HH:MM or HH:MM:SS from pasted text or a file (one or many per line). */
export function parseTimeList(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\b([01]?\d|2[0-3])[:hH.]([0-5]\d)(?::([0-5]\d))?\b/g)) out.push(`${m[1].padStart(2, '0')}:${m[2]}:${m[3] ?? '00'}`);
  return out;
}
export type ScheduleLike = { scope: 'global' | 'strategy'; strategy_id: string | null; action: 'on' | 'off'; run_at: string; status?: string };

/** True when `now` is inside [due, due + 7s]. */
export function withinTolerance(due: Date, now: Date): boolean {
  const diff = now.getTime() - due.getTime();
  return diff >= 0 && diff <= SCHEDULE_TOLERANCE_MS;
}

/** Parses "DD/MM/AAAA HH:MM:SS" in Brasília time (UTC-3, no DST) into an ISO string. */
export function parseBrasiliaDateTime(value: string): string | null {
  const m = DATETIME_RE.exec(value.trim());
  if (!m) return null;
  const [, dd, mm, yyyy, hh, mi, ss] = m;
  const date = new Date(`${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}-03:00`);
  if (Number.isNaN(date.getTime())) return null;
  const local = new Date(date.getTime() - 3 * 3_600_000);
  if (local.getUTCDate() !== Number(dd) || local.getUTCMonth() + 1 !== Number(mm)) return null;
  return date.toISOString();
}

export function formatBrasilia(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }).replace(',', '');
}

export function normalizeTimeEntries(entries: TimeEntryDraft[]): TimeEntryDraft[] {
  const seen = new Set<string>();
  return entries.filter((e) => TIME_RE.test(e.time) && !seen.has(e.time) && seen.add(e.time)).sort((a, b) => a.time.localeCompare(b.time));
}

/** Client-side preview of the server conflict rules. */
export function scheduleConflicts(existing: ScheduleLike[], next: ScheduleLike): string[] {
  const pending = existing.filter((s) => (s.status ?? 'pending') === 'pending');
  const at = Date.parse(next.run_at);
  const sameTarget = pending.filter((s) => s.scope === next.scope && (s.strategy_id ?? null) === (next.strategy_id ?? null));
  const before = sameTarget.filter((s) => Date.parse(s.run_at) < at).sort((a, b) => Date.parse(b.run_at) - Date.parse(a.run_at))[0];
  const after = sameTarget.filter((s) => Date.parse(s.run_at) > at).sort((a, b) => Date.parse(a.run_at) - Date.parse(b.run_at))[0];
  const out: string[] = [];
  if (before?.action === next.action) out.push('sequence_before');
  if (after?.action === next.action) out.push('sequence_after');
  if (pending.some((s) => s.scope !== next.scope && s.action !== next.action && Math.abs(Date.parse(s.run_at) - at) <= SCHEDULE_TOLERANCE_MS)) out.push('priority');
  return out;
}
