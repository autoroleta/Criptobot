import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import operaiSymbol from '@/assets/operai-symbol.png.asset.json';
import {
  COLS, FILTERS, cellOf, OUTSIDE_BETS, RED_NUMBERS, ROWS, TYPE_NAME, ZERO_MARKERS, betAnchor, detectBet, learningMarkers, numberAt, toggleBet, tooltipNumbers,
  type UiBet, type UiBetFilter,
} from '@/lib/advancedBetUi';

// UI-only preview. Nothing here talks to the backend or the saved strategy.
const UNITS = COLS + 1;
/** Top edge (in rows) of the area a bet covers, so the tooltip sits above it and never hides it. */
const tooltipTopRow = (bet: UiBet) => {
  const rows = bet.numbers.filter((n) => n > 0).map((n) => cellOf(n).row);
  return rows.length ? Math.min(...rows) : 0;
}; // zero column + 12 number columns

export function OperaiChip({ size = 28, ghost, className }: { size?: number; ghost?: boolean; className?: string }) {
  return (
    <span className={cn('operai-chip relative inline-flex shrink-0 items-center justify-center rounded-full', ghost && 'operai-chip-ghost', className)} style={{ width: size, height: size }}>
      <span className="operai-chip-inner absolute flex items-center justify-center rounded-full" style={{ inset: size * 0.16 }}>
        <img src={operaiSymbol.url} alt="" draggable={false} className="operai-chip-logo object-contain" style={{ width: size * 0.5, height: size * 0.5 }}
          onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      </span>
    </span>
  );
}

export function BetTooltip({ bet, x, y }: { bet: UiBet; x: number; y: number }) {
  return (
    <div role="tooltip" className="roulette-tooltip pointer-events-none absolute z-40 -translate-x-1/2 -translate-y-[calc(100%+6px)] whitespace-nowrap rounded-md px-2.5 py-1.5 text-popover-foreground" style={{ left: x, top: y }}>
      <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-primary">{TYPE_NAME[bet.type]}</p>
      <p className="font-mono text-xs font-semibold tabular-nums">{tooltipNumbers(bet)}</p>
    </div>
  );
}

function NumberCell({ n, hovered, selected }: { n: number; hovered: boolean; selected: boolean }) {
  return (
    <div className="roulette-cell relative flex items-center justify-center">
      {hovered && <span className="roulette-hover absolute inset-0" />}
      <span className={cn('roulette-num relative text-sm', RED_NUMBERS.has(n) ? 'roulette-num-red' : 'roulette-num-black')}>{n}</span>
    </div>
  );
}

function ZeroCell({ hovered, selected }: { hovered: boolean; selected: boolean }) {
  return (
    <div className="relative flex items-center justify-center">
      <span className="roulette-zero-shape absolute inset-0" />
      {hovered && <span className="roulette-zero-shape roulette-hover absolute inset-0" />}
      <span className="roulette-num roulette-num-zero relative ml-3 text-base">0</span>
    </div>
  );
}

export function SelectedBetChip({ bet, onRemove }: { bet: UiBet; onRemove: () => void }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/30 py-0.5 pl-0.5 pr-1 text-[11px] font-medium text-foreground/80">
      <OperaiChip size={16} />
      {bet.label}
      <button type="button" onClick={onRemove} className="rounded-full p-0.5 text-muted-foreground/70 hover:bg-muted hover:text-foreground" aria-label={`Remover ${bet.label}`}><X className="h-3 w-3" /></button>
    </span>
  );
}

export function BetTypeFilter({ value, onChange }: { value: UiBetFilter; onChange: (v: UiBetFilter) => void }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-full border border-border bg-muted/40 p-1" role="radiogroup" aria-label="Filtrar tipos">
      {FILTERS.map((f) => (
        <button key={f.id} type="button" role="radio" aria-checked={value === f.id} onClick={() => onChange(f.id)}
          className={cn('rounded-full px-3 py-1 text-xs transition-colors', value === f.id ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground')}>{f.label}</button>
      ))}
    </div>
  );
}

// Outside bet area (dozen / column / 1–18 / par / cor / ...). Kept at module scope so its component type is
// stable across renders; if it were defined inside RouletteBoard, every re-render would remount it and a tap
// in progress could be dropped (see outsideProps in RouletteBoard).
function OutsideBtn({ bet, selected, onChange, outsideAllowed, onHoverClear, className, children }: {
  bet: UiBet; selected: UiBet[]; onChange: (next: UiBet[]) => void; outsideAllowed: boolean; onHoverClear: () => void; className?: string; children?: React.ReactNode;
}) {
  const on = selected.some((b) => b.id === bet.id);
  return (
    <button type="button" disabled={!outsideAllowed} onClick={() => onChange(toggleBet(selected, bet))} onMouseEnter={onHoverClear} aria-pressed={on} aria-label={bet.label}
      className={cn('roulette-cell group relative flex min-h-10 items-center justify-center text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground/90 transition disabled:opacity-35', className)}>
      <span className={cn('absolute inset-0 opacity-0 transition-opacity group-hover:opacity-100 group-disabled:opacity-0', 'roulette-hover')} />
      <span className="relative">{children ?? bet.label}</span>
      {on && <OperaiChip size={28} className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" />}
    </button>
  );
}

export function RouletteBoard({ selected, onChange, filter = 'all', showAreas = false }: { selected: UiBet[]; onChange: (next: UiBet[]) => void; filter?: UiBetFilter; showAreas?: boolean }) {
  const gridRef = useRef<HTMLDivElement>(null);
  const [vertical, setVertical] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const on = () => setVertical(mq.matches);
    mq.addEventListener('change', on); return () => mq.removeEventListener('change', on);
  }, []);
  /** Board coords → CSS position (percent) for either orientation. */
  const pos = (x: number, y: number) => vertical
    ? { left: `${((ROWS - y) / ROWS) * 100}%`, top: `${(x / UNITS) * 100}%` }
    : { left: `${(x / UNITS) * 100}%`, top: `${(y / ROWS) * 100}%` };
  const [hover, setHover] = useState<{ bet: UiBet; x: number; y: number; touch?: boolean } | null>(null);
  const tapTimer = useRef<number>();
  const markers = useMemo(() => {
    const inner = learningMarkers().map((m) => ({ ...m, x: 1 + m.x * COLS, y: m.y * ROWS }));
    const all = [...inner, ...ZERO_MARKERS];
    return all.filter((m) => filter === 'all' || m.type === filter || (filter === 'zero' && ZERO_MARKERS.includes(m)));
  }, [filter]);
  const selectedNums = useMemo(() => new Set(selected.filter((b) => betAnchor(b)).flatMap((b) => b.numbers)), [selected]);
  const hoverNums = new Set(hover?.bet.numbers ?? []);

  // Chips: stable anchors, small offset when several share one spot.
  const chips = useMemo(() => {
    const seen = new Map<string, number>();
    return selected.flatMap((b) => {
      const a = betAnchor(b); if (!a) return [];
      const key = `${a.x}:${a.y}`; const i = seen.get(key) ?? 0; seen.set(key, i + 1);
      return [{ bet: b, x: a.x, y: a.y, i }];
    });
  }, [selected]);

  const locate = (e: ReactPointerEvent) => {
    const el = gridRef.current; if (!el) return null;
    const rect = el.getBoundingClientRect();
    const px = e.clientX - rect.left, py = e.clientY - rect.top;
    // Board space: X in [0, UNITS) along the numbers, Y in [0, ROWS) across them.
    const X = vertical ? (py / rect.height) * UNITS : (px / rect.width) * UNITS;
    const Y = vertical ? ROWS - (px / rect.width) * ROWS : (py / rect.height) * ROWS;
    const u = Math.min(UNITS - 1, Math.max(0, Math.floor(X)));
    const Yc = Math.min(ROWS - 1e-6, Math.max(0, Y));
    const row = Math.min(ROWS - 1, Math.floor(Yc));
    const col = u - 1;
    const fx = X - u;
    const fy = col === -1 ? Yc / ROWS : Yc - row;
    const bet = detectBet(col, row, fx, fy, filter, e.pointerType === 'touch' ? 0.3 : 0.22);
    return bet ? { bet, x: px, y: py, touch: e.pointerType !== 'mouse' } : null;
  };

  const pending = useRef<string | null>(null);
  const onPointerMove = (e: ReactPointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const hit = locate(e);
    setHover((cur) => {
      if (!hit || !cur || hit.bet.id === cur.bet.id) { pending.current = null; return hit ? { ...hit, bet: cur && hit.bet.id === cur.bet.id ? cur.bet : hit.bet } : null; }
      if (pending.current === hit.bet.id) { pending.current = null; return hit; }
      pending.current = hit.bet.id; return cur; // wait for confirmation → no jitter on borders
    });
  };
  const onPointerUp = (e: ReactPointerEvent) => {
    const hit = locate(e); if (!hit) return;
    onChange(toggleBet(selected, hit.bet));
    if (e.pointerType !== 'mouse') {
      setHover(hit);
      window.clearTimeout(tapTimer.current);
      tapTimer.current = window.setTimeout(() => setHover(null), 1600);
    }
  };

  const outsideAllowed = filter === 'all' || filter === 'outside';
  const outside = (id: string) => OUTSIDE_BETS.find((b) => b.id.startsWith(id))!;
  // OutsideBtn is a module-level component (not defined here) so its type stays stable across renders.
  // Defining it inline remounted every outside button on each re-render (live roulette data re-renders the
  // tree constantly), which dropped taps whose pointerup landed on a freshly mounted element — the chip
  // never got inserted. A stable type lets React update in place, so outside-bet clicks always register.
  const outsideProps = { selected, onChange, outsideAllowed, onHoverClear: () => setHover(null) };

  const hoverAnchor = hover ? betAnchor(hover.bet) : null;
  const gw = gridRef.current?.clientWidth ?? 0, gh = gridRef.current?.clientHeight ?? 0;
  const tipX = !hover ? 0 : vertical ? (hoverAnchor ? ((ROWS - hoverAnchor.y) / ROWS) * gw : hover.x) : (hoverAnchor ? (hoverAnchor.x / UNITS) * gw : hover.x);
  const tipY = !hover ? 0 : vertical ? (hoverAnchor ? (hoverAnchor.x / UNITS) * gh : hover.y) - 14 : (tooltipTopRow(hover.bet) / ROWS) * gh;
  const overlays = (
    <>
              {showAreas && markers.map((m, i) => (
                <span key={i} className={cn('pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/50 bg-primary/25',
                  m.type === 'corner' || m.type === 'trio' || m.type === 'firstFour' ? 'h-2.5 w-2.5' : m.type === 'split' ? 'h-2 w-2' : 'h-1.5 w-4')}
                  style={pos(m.x, m.y)} />
              ))}
              {chips.map(({ bet, x, y, i }) => (
                <span key={bet.id} className="pointer-events-none absolute z-20" style={{ ...pos(x, y), transform: `translate(-50%, calc(-50% - ${i * 4}px))` }}>
                  <OperaiChip size={29} />
                </span>
              ))}
              {hover && hoverAnchor && !selected.some((b) => b.id === hover.bet.id) && (
                <span className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2" style={pos(hoverAnchor.x, hoverAnchor.y)}>
                  <OperaiChip size={hover.touch ? 34 : 29} ghost />
                </span>
              )}
              {hover && <BetTooltip bet={hover.bet} x={tipX} y={tipY} />}
    </>
  );
  const gridHandlers = { onPointerMove, onPointerLeave: () => setHover((h) => (h?.touch ? h : null)), onPointerUp };

  if (vertical) {
    return (
      <div className="w-full pb-2">
        <div className="roulette-felt rounded-2xl p-2">
          <div className="flex gap-1">
            <div className="flex flex-1 flex-col">
              <div ref={gridRef} className="relative grid cursor-pointer touch-manipulation select-none grid-cols-3" style={{ gridTemplateRows: `repeat(${UNITS}, minmax(0, 1fr))`, height: UNITS * 38 }} {...gridHandlers}>
                <div style={{ gridColumn: '1 / 4', gridRow: 1 }} className="roulette-cell relative flex items-center justify-center">
                  {hoverNums.has(0) && <span className="roulette-hover absolute inset-0" />}
                  <span className="roulette-num roulette-num-zero relative text-base">0</span>
                </div>
                {Array.from({ length: ROWS }).flatMap((_, r) => Array.from({ length: COLS }).map((__, c) => {
                  const n = numberAt(c, r);
                  return <div key={n} style={{ gridRow: c + 2, gridColumn: ROWS - r }} className="grid"><NumberCell n={n} hovered={hoverNums.has(n)} selected={selectedNums.has(n)} /></div>;
                }))}
                {overlays}
              </div>
              <div className="grid grid-cols-3">
                {['column-1', 'column-2', 'column-3'].map((id) => <OutsideBtn {...outsideProps} key={id} bet={outside(id)}>2:1</OutsideBtn>)}
              </div>
            </div>
            <div className="flex w-9 flex-col" style={{ paddingTop: 38 }}>
              <div className="grid grid-rows-3" style={{ height: COLS * 38 }}>
                {['dozen-1', 'dozen-2', 'dozen-3'].map((id, i) => <OutsideBtn {...outsideProps} key={id} bet={outside(id)} className="tracking-normal"><span className="block -rotate-90 whitespace-nowrap">{['1ª 12', '2ª 12', '3ª 12'][i]}</span></OutsideBtn>)}
              </div>
            </div>
            <div className="flex w-9 flex-col" style={{ paddingTop: 38 }}>
              <div className="grid grid-rows-6" style={{ height: COLS * 38 }}>
                <OutsideBtn {...outsideProps} bet={outside('low')} className="tracking-normal"><span className="block -rotate-90 whitespace-nowrap">1–18</span></OutsideBtn>
                <OutsideBtn {...outsideProps} bet={outside('even')} className="tracking-normal"><span className="block -rotate-90">Par</span></OutsideBtn>
                <OutsideBtn {...outsideProps} bet={outside('red')}><span className="roulette-num-red block h-6 w-4 rounded-sm" aria-hidden /></OutsideBtn>
                <OutsideBtn {...outsideProps} bet={outside('black')}><span className="roulette-num-black block h-6 w-4 rounded-sm" aria-hidden /></OutsideBtn>
                <OutsideBtn {...outsideProps} bet={outside('odd')} className="tracking-normal"><span className="block -rotate-90">Ímpar</span></OutsideBtn>
                <OutsideBtn {...outsideProps} bet={outside('high')} className="tracking-normal"><span className="block -rotate-90 whitespace-nowrap">19–36</span></OutsideBtn>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto pb-2">
      <div className="roulette-felt min-w-[680px] rounded-2xl p-4">
        <div className="flex">
          <div className="relative flex-1">
            <div ref={gridRef} className="relative grid h-44 cursor-pointer touch-manipulation select-none grid-rows-3" style={{ gridTemplateColumns: `repeat(${UNITS}, minmax(0, 1fr))` }}
              {...gridHandlers}>
              <div style={{ gridRow: '1 / 4', gridColumn: 1 }} className="grid"><ZeroCell hovered={hoverNums.has(0)} selected={selectedNums.has(0)} /></div>
              {Array.from({ length: ROWS }).flatMap((_, r) => Array.from({ length: COLS }).map((__, c) => {
                const n = numberAt(c, r);
                return <NumberCellAt key={n} n={n} r={r} c={c} hovered={hoverNums.has(n)} selected={selectedNums.has(n)} />;
              }))}
              {overlays}
            </div>
          </div>
          <div className="grid w-16 grid-rows-3">
            {['column-3', 'column-2', 'column-1'].map((id) => <OutsideBtn {...outsideProps} key={id} bet={outside(id)}>2:1</OutsideBtn>)}
          </div>
        </div>
        <div className="mr-16 grid grid-cols-3" style={{ marginLeft: `${100 / UNITS}%` }}>
          {['dozen-1', 'dozen-2', 'dozen-3'].map((id, i) => <OutsideBtn {...outsideProps} key={id} bet={outside(id)}>{['1ª 12', '2ª 12', '3ª 12'][i]}</OutsideBtn>)}
        </div>
        <div className="mr-16 grid grid-cols-6" style={{ marginLeft: `${100 / UNITS}%` }}>
          <OutsideBtn {...outsideProps} bet={outside('low')}>1–18</OutsideBtn>
          <OutsideBtn {...outsideProps} bet={outside('even')}>Par</OutsideBtn>
          <OutsideBtn {...outsideProps} bet={outside('red')}><span className="roulette-num-red block h-5 w-8 rotate-45 rounded-sm" aria-hidden /></OutsideBtn>
          <OutsideBtn {...outsideProps} bet={outside('black')}><span className="roulette-num-black block h-5 w-8 rotate-45 rounded-sm" aria-hidden /></OutsideBtn>
          <OutsideBtn {...outsideProps} bet={outside('odd')}>Ímpar</OutsideBtn>
          <OutsideBtn {...outsideProps} bet={outside('high')}>19–36</OutsideBtn>
        </div>
      </div>
    </div>
  );
}

function NumberCellAt({ n, r, c, hovered, selected }: { n: number; r: number; c: number; hovered: boolean; selected: boolean }) {
  return <div style={{ gridRow: r + 1, gridColumn: c + 2 }} className="grid"><NumberCell n={n} hovered={hovered} selected={selected} /></div>;
}
