import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';
import type { StrategyItem } from '@/hooks/useAutoStrategies';
import { BetTypeFilter, RouletteBoard, SelectedBetChip } from '@/components/roleta/advanced/RouletteBoard';
import { RaceTrack, raceSelSub, raceSelTitle } from '@/components/roleta/advanced/RaceTrack';
import type { UiBet, UiBetFilter } from '@/lib/advancedBetUi';
import { RACE_MAX_K, SECTORS, buildRaceSelection, raceNeighbors, raceSelectionKey, sectorOf, toggleRaceSelection, type RaceMode, type RaceSectorId, type RaceSelection } from '@/lib/raceBetUi';
import { combineSelections, itemToUiBet, itemsCost, splitSelections } from '@/lib/advancedStrategyItems';

const MODES: { id: RaceMode; label: string }[] = [{ id: 'single', label: 'Número' }, { id: 'neighbors', label: 'Vizinhos' }, { id: 'sector', label: 'Setores' }];

/**
 * Mesa avançada + Race inside the strategy wizard. Shown only when the server confirms
 * the account is authorized; the database re-checks on every save and the server on every bet.
 * Selecting here only edits the draft strategy — it never sends a bet or turns the bot on.
 */
/** Server-confirmed permission to use Mesa avançada/Race (the DB re-checks on save, the server on every bet). */
export function useAdvancedBetsAllowed(userId: string | null | undefined, mode?: 'demo' | 'real') {
  const [serverAllowed, setAllowed] = useState(false);
  useEffect(() => {
    let active = true;
    if (!userId) { setAllowed(false); return; }
    supabase.rpc('iautobet_can_use_advanced_bets', { _user_id: userId }).then(({ data }) => { if (active) setAllowed(data === true); });
    return () => { active = false; };
  }, [userId]);
  // Demo: open to every signed-in user. Real: only server-authorized accounts (DB re-checks on save).
  return mode === 'demo' ? Boolean(userId) : serverAllowed;
}

export function AdvancedBetPicker({ userId, items, onChange, chipValue, title = 'Mesa avançada e Race', showCost = true, mode: botMode, sequence = false }: {
  userId: string | null | undefined; mode?: 'demo' | 'real'; items: StrategyItem[]; onChange: (items: StrategyItem[]) => void; chipValue?: number; title?: string; showCost?: boolean; sequence?: boolean;
}) {
  const allowed = useAdvancedBetsAllowed(userId, botMode);
  const [format, setFormat] = useState<'mesa' | 'race'>('mesa');
  const [filter, setFilter] = useState<UiBetFilter>('all');
  const [mode, setMode] = useState<RaceMode>('neighbors');
  const [k, setK] = useState(2);

  if (!allowed) return null;

  // Items this picker cannot represent (e.g. protection zero) are kept untouched.
  const foreign = items.filter((i) => !itemToUiBet(i));
  const { board, race } = splitSelections(items.filter((i) => itemToUiBet(i)));
  const emit = (b: UiBet[], r: RaceSelection[]) => onChange([...foreign, ...combineSelections(b, r)]);
  // Sequência: cada clique acrescenta uma leitura (repetições permitidas), nunca desmarca a anterior.
  const append = (b: UiBet[], r: RaceSelection[]) => onChange([...items, ...combineSelections(b, r)].slice(0, 30));
  const toggleRace = (next: RaceSelection) => sequence ? append([], [next]) : emit(board, toggleRaceSelection(race, next));
  const onBoard = (b: UiBet[]) => {
    if (!sequence) return emit(b, race);
    const clicked = b.find((x) => !board.some((y) => y.id === x.id)) ?? board.find((y) => !b.some((x) => x.id === y.id));
    if (clicked) append([clicked], []);
  };
  const cost = itemsCost(items, chipValue ?? 0);

  return (
    <div className="space-y-4 rounded-[var(--radius-card)] border border-secondary/40 bg-surface p-4 sm:p-5" data-testid="advanced-bet-picker">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-semibold">{title}</p>
        <div className="flex gap-1 rounded-full bg-muted/50 p-1" role="radiogroup" aria-label="Formato da mesa">
          {(['mesa', 'race'] as const).map((f) => (
            <button key={f} type="button" role="radio" aria-checked={format === f} onClick={() => setFormat(f)}
              className={cn('rounded-full px-3.5 py-1 text-xs font-medium', format === f ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>{f === 'mesa' ? 'Mesa' : 'Race'}</button>
          ))}
        </div>
      </div>

      <div hidden={format !== 'mesa'} className="space-y-3">
        <BetTypeFilter value={filter} onChange={setFilter} />
        <RouletteBoard selected={board} onChange={onBoard} filter={filter} />
      </div>

      <div hidden={format !== 'race'} className="space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-1 rounded-full bg-muted/50 p-1" role="radiogroup" aria-label="Tipo de seleção">
            {MODES.map((m) => <button key={m.id} type="button" role="radio" aria-checked={mode === m.id} onClick={() => setMode(m.id)}
              className={cn('rounded-full px-3 py-1 text-xs font-medium', mode === m.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>{m.label}</button>)}
          </div>
          <div className={cn('flex items-center gap-1 rounded-full bg-muted/50 p-1', mode !== 'neighbors' && 'pointer-events-none opacity-40')}>
            <button type="button" aria-label="Menos vizinhos" disabled={k === 0} onClick={() => setK((v) => Math.max(0, v - 1))} className="grid h-7 w-7 place-items-center rounded-full disabled:opacity-30"><Minus className="h-3.5 w-3.5" /></button>
            <span className="w-8 text-center font-mono text-sm font-bold tabular-nums">{k}</span>
            <button type="button" aria-label="Mais vizinhos" disabled={k === RACE_MAX_K} onClick={() => setK((v) => Math.min(RACE_MAX_K, v + 1))} className="grid h-7 w-7 place-items-center rounded-full disabled:opacity-30"><Plus className="h-3.5 w-3.5" /></button>
          </div>
        </div>
        <RaceTrack mode={mode} k={k} selections={race} focusKey={null}
          onPick={(n) => toggleRace(buildRaceSelection(mode, n, k))}
          onPickSector={(s: RaceSectorId) => toggleRace(buildRaceSelection('sector', SECTORS[s].numbers[0], 0, s))}
          previewFor={(n) => (mode === 'single' ? [n] : mode === 'sector' ? SECTORS[sectorOf(n)].numbers : raceNeighbors(n, k))} />
      </div>

      {!sequence && (board.length > 0 || race.length > 0) && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {board.map((b) => <SelectedBetChip key={b.id} bet={b} onRemove={() => emit(board.filter((x) => x.id !== b.id), race)} />)}
            {race.map((s) => (
              <span key={raceSelectionKey(s)} className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs">
                <b>{raceSelTitle(s)}</b><span className="text-muted-foreground">{raceSelSub(s)}</span>
                <button type="button" aria-label={`Remover ${raceSelTitle(s)}`} onClick={() => emit(board, race.filter((x) => raceSelectionKey(x) !== raceSelectionKey(s)))}><X className="h-3 w-3" /></button>
              </span>
            ))}
          </div>
          {showCost && <p className="text-xs text-muted-foreground" data-testid="advanced-cost">
            <b className="text-foreground">{cost.chips}</b> fichas · {cost.unique} números únicos
            {chipValue ? <> · ficha R$ {chipValue.toFixed(2).replace('.', ',')} · total <b className="text-foreground">R$ {cost.total.toFixed(2).replace('.', ',')}</b> por entrada</> : null}
          </p>}
        </div>
      )}
    </div>
  );
}
