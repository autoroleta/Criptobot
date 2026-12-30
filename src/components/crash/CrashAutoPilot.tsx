import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { CRASH_GAMES, CRASH_GAME_LABELS } from '@/lib/crashBets';
import { cn } from '@/lib/utils';

/** Configuração do usuário no Crash: limites (Gestão) + filtros das estratégias automáticas (Estratégias). */
export type AutoPilot = {
  user_id: string; enabled: boolean; stop_win: number | null; stop_loss: number | null; max_gales: number; max_strategies: number; target_cashout?: number | null; min_accuracy: number; min_profit: number | null; accuracy_filter_enabled: boolean;
  min_last_crash: Record<string, number | null>; loss_pause_enabled: boolean; loss_pause_count: number; loss_pause_minutes: number;
  hours_enabled: boolean; hours_start: string; hours_end: string; games: string[]; session_profit: number; loss_streak: number; paused_until: string | null; stopped_reason: string | null;
};
export const AUTOPILOT_DEFAULT: Omit<AutoPilot, 'user_id'> = {
  enabled: false, stop_win: null, stop_loss: null, max_gales: 2, max_strategies: 3, min_accuracy: 60, min_profit: null, accuracy_filter_enabled: false, min_last_crash: {},
  loss_pause_enabled: false, loss_pause_count: 3, loss_pause_minutes: 10, hours_enabled: false, hours_start: '09:00', hours_end: '22:00', games: [...CRASH_GAMES],
  session_profit: 0, loss_streak: 0, paused_until: null, stopped_reason: null,
};

const num = (s: string) => { const n = Number(s.replace(',', '.')); return s.trim() && Number.isFinite(n) ? n : null; };
const int = (s: string, lo: number, hi: number, d: number) => { const n = Math.trunc(Number(s)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };

function Block({ title, sub, toggle, children }: { title: string; sub: string; toggle?: React.ReactNode; children: React.ReactNode }) {
  return <section className="space-y-3 border-t border-border pt-4">
    <div className="flex items-start gap-3"><div className="min-w-0 flex-1"><h4 className="text-sm font-semibold">{title}</h4><p className="text-xs text-muted-foreground">{sub}</p></div>{toggle}</div>
    {children}
  </section>;
}

/** Filtros das estratégias automáticas — aparecem em Estratégias quando a opção está ligada. */
export function CrashAutoFilters({ ap, onSave }: { ap: AutoPilot | null; onSave: (p: Partial<AutoPilot>) => Promise<boolean> }) {
  const base = { ...AUTOPILOT_DEFAULT, ...(ap ?? {}) };
  const [f, setF] = useState<Record<string, string>>({});
  const [minOn, setMinOn] = useState<Record<string, boolean>>({});
  const [lossOn, setLossOn] = useState(false);
  const [hoursOn, setHoursOn] = useState(false);
  const [accOn, setAccOn] = useState(false);
  const [games, setGames] = useState<string[]>([...CRASH_GAMES]);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const loadedKey = ap?.user_id ?? 'none';
  useEffect(() => {
    setF({
      min_accuracy: String(base.min_accuracy), min_profit: base.min_profit == null ? '' : String(base.min_profit),
      loss_pause_count: String(base.loss_pause_count), loss_pause_minutes: String(base.loss_pause_minutes),
      hours_start: base.hours_start.slice(0, 5), hours_end: base.hours_end.slice(0, 5),
      ...Object.fromEntries(CRASH_GAMES.map((g) => [`min_${g}`, base.min_last_crash?.[g] != null ? String(base.min_last_crash[g]) : '1.20'])),
    });
    setMinOn(Object.fromEntries(CRASH_GAMES.map((g) => [g, base.min_last_crash?.[g] != null])));
    setLossOn(base.loss_pause_enabled); setHoursOn(base.hours_enabled); setAccOn(base.accuracy_filter_enabled);
    setGames(base.games?.length ? base.games : [...CRASH_GAMES]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadedKey]);
  const dirty = () => setSaved(false);
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => { dirty(); setF((s) => ({ ...s, [k]: e.target.value })); };
  const save = async () => {
    const min_last_crash: Record<string, number> = {};
    for (const g of CRASH_GAMES) { const v = num(f[`min_${g}`] ?? ''); if (minOn[g] && v != null && v >= 1) min_last_crash[g] = v; }
    setSaving(true);
    const ok = await onSave({
      min_accuracy: int(f.min_accuracy, 0, 100, 60), accuracy_filter_enabled: accOn, min_profit: num(f.min_profit ?? ''), games,
      min_last_crash, loss_pause_enabled: lossOn, loss_pause_count: int(f.loss_pause_count, 1, 50, 3), loss_pause_minutes: int(f.loss_pause_minutes, 1, 1440, 10),
      hours_enabled: hoursOn, hours_start: f.hours_start || '09:00', hours_end: f.hours_end || '22:00',
    });
    setSaving(false); setSaved(ok);
  };
  const w = 'h-10 font-mono';
  return <div className="space-y-4 pt-2">
    <Block title="Jogos" sub="Em quais jogos as estratégias automáticas podem operar.">
      <div className="flex flex-wrap gap-1.5">{CRASH_GAMES.map((g) => { const sel = games.includes(g); return <button key={g} type="button" aria-pressed={sel}
        onClick={() => { const next = sel ? games.filter((x) => x !== g) : [...games, g]; if (next.length) { dirty(); setGames(next); } }}
        className={cn('rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors', sel ? 'border-primary bg-primary/15 text-primary' : 'border-border text-muted-foreground hover:bg-muted')}>
        {sel ? '✓ ' : ''}{CRASH_GAME_LABELS[g]}</button>; })}</div>
    </Block>

    <Block title="Critério de seleção" sub="Quando várias estratégias passam nos filtros, ativa a de maior lucro nas últimas 50 velas.">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1 rounded-xl border border-border bg-card/60 p-3"><span className="text-sm font-medium">Resultado mínimo (R$) nas últimas 50 velas</span>
          <Input className={w} inputMode="decimal" placeholder="Qualquer resultado positivo" value={f.min_profit ?? ''} onChange={set('min_profit')} />
          <span className="block text-[11px] text-muted-foreground">O sistema só ativa estratégias no verde.</span></label>
        <div className={cn('space-y-1 rounded-xl border border-border bg-card/60 p-3', !accOn && 'opacity-60')}>
          <div className="flex items-center gap-2"><Switch checked={accOn} onCheckedChange={(v) => { dirty(); setAccOn(v); }} aria-label="Assertividade mínima" /><span className="text-sm font-medium">Assertividade mínima (%)</span></div>
          <Input className={w} disabled={!accOn} inputMode="numeric" value={f.min_accuracy ?? ''} onChange={set('min_accuracy')} />
          <span className="block text-[11px] text-muted-foreground">Filtro secundário, aplicado depois do filtro de resultado.</span>
        </div>
      </div>
    </Block>

    <Block title="Multiplicador mínimo por jogo" sub="Não entra se a última vela fechou abaixo desse valor.">
      <div className="grid gap-3 sm:grid-cols-2">{CRASH_GAMES.map((g) => <div key={g} className={cn('flex items-center gap-3 rounded-xl border p-3', minOn[g] ? 'border-primary/50 bg-primary/5' : 'border-border bg-muted/30')}>
        <Switch checked={!!minOn[g]} onCheckedChange={(v) => { dirty(); setMinOn((s) => ({ ...s, [g]: v })); }} aria-label={`Multiplicador mínimo ${CRASH_GAME_LABELS[g]}`} />
        <span className="flex-1 text-sm font-semibold">{CRASH_GAME_LABELS[g]}</span>
        {minOn[g] && <><Input className="h-9 w-24 font-mono" inputMode="decimal" value={f[`min_${g}`] ?? ''} onChange={set(`min_${g}`)} /><span className="text-sm">x</span></>}
      </div>)}</div>
    </Block>

    <Block title="Pausa por losses consecutivos" sub="Pausa novas entradas por um tempo depois de uma sequência ruim."
      toggle={<Switch checked={lossOn} onCheckedChange={(v) => { dirty(); setLossOn(v); }} aria-label="Pausa por losses" />}>
      {lossOn && <div className="flex flex-wrap items-center gap-2 text-sm">Após <Input className="h-9 w-20 font-mono" inputMode="numeric" value={f.loss_pause_count ?? ''} onChange={set('loss_pause_count')} /> losses, pausar <Input className="h-9 w-20 font-mono" inputMode="numeric" value={f.loss_pause_minutes ?? ''} onChange={set('loss_pause_minutes')} /> minutos</div>}
    </Block>

    <Block title="Filtro de horário" sub="Só faz novas entradas dentro desse horário (Brasília)."
      toggle={<Switch checked={hoursOn} onCheckedChange={(v) => { dirty(); setHoursOn(v); }} aria-label="Filtro de horário" />}>
      {hoursOn && <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1"><span className="text-xs text-muted-foreground">Início</span><Input type="time" className="h-9" value={f.hours_start ?? ''} onChange={set('hours_start')} /></label>
        <label className="space-y-1"><span className="text-xs text-muted-foreground">Fim</span><Input type="time" className="h-9" value={f.hours_end ?? ''} onChange={set('hours_end')} /></label>
      </div>}
    </Block>

    <div className="flex items-center gap-3 border-t border-border pt-4">
      <Button disabled={saving} onClick={save}>{saving ? 'Salvando…' : 'Salvar filtros'}</Button>
      {saved && <span className="flex items-center gap-1 text-sm font-medium text-success"><Check className="h-4 w-4" />Filtros salvos</span>}
    </div>
  </div>;
}
