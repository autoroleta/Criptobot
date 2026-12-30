import { useState } from 'react';
import { FlaskConical, Minus, Plus, X } from 'lucide-react';
import NotFound from '@/pages/NotFound';
import { cn } from '@/lib/utils';
import { RaceTrack, raceSelSub, raceSelTitle } from '@/components/roleta/advanced/RaceTrack';
import { TableFormatSwitch } from '@/components/roleta/advanced/TableFormatSwitch';
import { OperaiChip } from '@/components/roleta/advanced/RouletteBoard';
import { RACE_MAX_K, SECTORS, buildRaceSelection, raceSelectionKey, raceStats, toggleRaceSelection, raceBetUiEnabled, raceNeighbors, sectorOf, type RaceMode, type RaceSectorId, type RaceSelection } from '@/lib/raceBetUi';

const MODES: { id: RaceMode; label: string }[] = [
  { id: 'single', label: 'Número' }, { id: 'neighbors', label: 'Vizinhos' }, { id: 'sector', label: 'Setores' },
];

export function raceExplanation(mode: RaceMode, k: number) {
  if (mode === 'sector') return 'Toque em um número ou em um setor para marcar o setor inteiro.';
  if (mode === 'single' || k === 0) return 'Apenas o número escolhido será selecionado.';
  return `Com ${k} ${k === 1 ? 'vizinho' : 'vizinhos'}, cada seleção inclui ${k * 2 + 1} números.`;
}

/** Internal visual preview of Race / Racetrack selection. Local state only — no backend, no strategy, no execution. */
export default function RaceBetPreview() {
  const [mode, setMode] = useState<RaceMode>('neighbors');
  const [k, setK] = useState(2);
  const [selections, setSelections] = useState<RaceSelection[]>([]);
  const [hoverCard, setHoverCard] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  if (!raceBetUiEnabled()) return <NotFound />;

  // Multi-selection: each click adds a selection with the k in use at that moment; an identical one (same centre + k) toggles off.
  const toggle = (next: RaceSelection) => { setSelections((cur) => toggleRaceSelection(cur, next)); setPinned(null); };
  const pick = (n: number) => toggle(buildRaceSelection(mode, n, k));
  const pickSector = (s: RaceSectorId) => toggle(buildRaceSelection('sector', SECTORS[s].numbers[0], 0, s));
  const remove = (key: string) => { setSelections((cur) => cur.filter((x) => raceSelectionKey(x) !== key)); if (pinned === key) setPinned(null); setHoverCard(null); };
  const previewFor = (n: number) => (mode === 'single' ? [n] : mode === 'sector' ? SECTORS[sectorOf(n)].numbers : raceNeighbors(n, k));
  const changeK = (v: number) => setK(Math.max(0, Math.min(RACE_MAX_K, v)));
  const stats = raceStats(selections);
  const any = selections.length > 0;
  const focusKey = hoverCard ?? pinned;

  const label = 'text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground';

  return (
    <main className="min-h-[100dvh] bg-background px-3 py-6 text-foreground sm:px-6 sm:py-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">Mesa Race</h1><TableFormatSwitch current="race" /></div>
          <p className="flex items-center gap-2 text-xs text-muted-foreground"><FlaskConical className="h-3.5 w-3.5 text-primary" />Prévia visual. Seleções não são salvas nem enviadas para apostas.</p>
        </header>

        <section className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl border border-border bg-card/60 px-4 py-3 shadow-sm">
          <div className="space-y-1">
            <p className={label}>Tipo de seleção</p>
            <div className="flex gap-1 rounded-full bg-muted/50 p-1" role="radiogroup" aria-label="Tipo de seleção">
              {MODES.map((m) => (
                <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} onClick={() => setMode(m.id)}
                  className={cn('rounded-full px-3.5 py-1 text-xs font-medium transition-all', mode === m.id ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground hover:text-foreground')}>{m.label}</button>
              ))}
            </div>
          </div>
          <div className={cn('space-y-1 transition-opacity', mode !== 'neighbors' && 'pointer-events-none opacity-40')}>
            <p className={label}>Vizinhos de cada lado</p>
            <div className="flex items-center gap-1 rounded-full bg-muted/50 p-1">
              <button type="button" aria-label="Menos vizinhos" onClick={() => changeK(k - 1)} disabled={k === 0} className="grid h-7 w-7 place-items-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-30"><Minus className="h-3.5 w-3.5" /></button>
              <span className="w-8 text-center font-mono text-sm font-bold tabular-nums" aria-live="polite" data-testid="race-k">{k}</span>
              <button type="button" aria-label="Mais vizinhos" onClick={() => changeK(k + 1)} disabled={k === RACE_MAX_K} className="grid h-7 w-7 place-items-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-30"><Plus className="h-3.5 w-3.5" /></button>
              <span className="pr-2 text-[10px] text-muted-foreground/70">máx. {RACE_MAX_K}</span>
            </div>
          </div>
          <p className="min-w-[180px] flex-1 text-xs text-muted-foreground">{raceExplanation(mode, k)}</p>
          <button type="button" onClick={() => { setSelections([]); setPinned(null); }} disabled={!any}
            className={cn('rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all disabled:cursor-default', any ? 'border-primary/60 bg-primary/10 text-foreground hover:bg-primary/20' : 'border-border/60 text-muted-foreground/50')}>Limpar todas</button>
        </section>

        <RaceTrack mode={mode} k={k} selections={selections} focusKey={focusKey} onPick={pick} onPickSector={pickSector} previewFor={previewFor} />

        <section className="race-summary space-y-3 rounded-2xl px-4 py-3" aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className={label}>Seleções</p>
            {any && <p className="text-xs text-muted-foreground" data-testid="race-stats"><span className="font-semibold text-foreground">{stats.selections}</span> {stats.selections === 1 ? 'seleção' : 'seleções'} · {stats.positions} posições · <span className="font-semibold text-foreground">{stats.unique}</span> números únicos</p>}
          </div>
          {!any
            ? <div className="flex items-center gap-3"><span className="opacity-30 grayscale"><OperaiChip size={30} /></span><p className="text-sm text-muted-foreground">Nenhum número confirmado.</p></div>
            : (
              <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {selections.map((sel) => {
                  const key = raceSelectionKey(sel);
                  return (
                    <li key={key} data-testid="race-card"
                      onMouseEnter={() => setHoverCard(key)} onMouseLeave={() => setHoverCard(null)}
                      onClick={() => setPinned((p) => (p === key ? null : key))}
                      className={cn('flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-card/70 p-3 transition-all animate-in fade-in duration-200', pinned === key && 'race-card-focus')}>
                      <OperaiChip size={28} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold">{raceSelTitle(sel)}</p>
                        <p className="text-[11px] text-muted-foreground">{raceSelSub(sel)}</p>
                        <p className="pt-1 font-mono text-xs tabular-nums text-foreground/85" data-testid="race-numbers">{sel.numbers.join(' · ')}</p>
                      </div>
                      <button type="button" onClick={(e) => { e.stopPropagation(); remove(key); }} className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] text-muted-foreground transition-colors hover:border-destructive/50 hover:text-foreground" aria-label={`Remover ${raceSelTitle(sel)}`}><X className="h-3 w-3" />Remover</button>
                    </li>
                  );
                })}
              </ul>
            )}
        </section>
      </div>
    </main>
  );
}
