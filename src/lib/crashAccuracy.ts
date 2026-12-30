import { backtestBoth } from './crashSuggest';
import type { CrashRange } from './crashBets';

type S = { pattern?: CrashRange[]; slots?: { autoCashOut: number }[]; gales?: number; stats_entries?: number; stats_wins?: number };
const fmt = (w: number, e: number) => (e ? { pct: Math.round((100 * w) / e), text: `${Math.round((100 * w) / e)}% · ${w}/${e}` } : { pct: null, text: '—' });

/** Assertividade sem gale e com os gales configurados, nas mesmas últimas 50 velas. */
export function crashAccuracy(s: S, velas: number[]) {
  const gales = Math.max(0, Number(s.gales ?? 0));
  const target = Number(s.slots?.[0]?.autoCashOut ?? 0);
  if (!velas.length || !s.pattern?.length || !target) {
    const d = fmt(s.stats_wins ?? 0, s.stats_entries ?? 0);
    return { gales, dry: d, gale: { pct: null, text: '—' } };
  }
  const r = backtestBoth(velas, s.pattern, target, gales);
  return { gales, dry: fmt(r.dry.wins, r.dry.entries), gale: fmt(r.gale.wins, r.gale.entries) };
}
