import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { OperaiChip } from '@/components/roleta/advanced/RouletteBoard';
import { RED_NUMBERS } from '@/lib/advancedBetUi';
import { RACE_ORDER, SECTORS, raceCoverage, raceIndex, raceSelectionKey, type RaceMode, type RaceSectorId, type RaceSelection } from '@/lib/raceBetUi';

// UI-only racetrack. Nothing here talks to the backend or the saved strategy.

const VB_W = 900, VB_H = 360;
const CX = VB_W / 2, CY = VB_H / 2;
const L = 282, R = 128, HALF = 36; // straight half-length, mid-line radius, track half-width
const P = 4 * L + 2 * Math.PI * R;
const SEG = P / RACE_ORDER.length;
const S0 = 4 * L + 1.5 * Math.PI * R - SEG / 2; // zero centred on the left curve

function at(s: number, off: number) {
  let t = ((s % P) + P) % P;
  if (t < 2 * L) return { x: CX - L + t, y: CY - R - off };
  t -= 2 * L;
  if (t < Math.PI * R) { const a = -Math.PI / 2 + t / R; return { x: CX + L + (R + off) * Math.cos(a), y: CY + (R + off) * Math.sin(a) }; }
  t -= Math.PI * R;
  if (t < 2 * L) return { x: CX + L - t, y: CY + R + off };
  t -= 2 * L;
  const a = Math.PI / 2 + t / R;
  return { x: CX - L + (R + off) * Math.cos(a), y: CY + (R + off) * Math.sin(a) };
}

type Pt = { x: number; y: number };
/** Vertical (phone) layout = the horizontal track rotated 90° clockwise; zero ends up on top. */
const rot = (p: Pt, v: boolean): Pt => (v ? { x: VB_H - p.y, y: p.x } : p);
const atV = (s: number, off: number, v: boolean) => rot(at(s, off), v);

function segment(i: number, v = false) {
  const a = S0 + i * SEG, b = a + SEG, steps = 6;
  const outer = Array.from({ length: steps + 1 }, (_, j) => atV(a + ((b - a) * j) / steps, HALF, v));
  const inner = Array.from({ length: steps + 1 }, (_, j) => atV(b - ((b - a) * j) / steps, -HALF, v));
  const d = [...outer, ...inner].map((p, j) => `${j ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ') + 'Z';
  return { d, label: atV(a + SEG / 2, 0, v), chip: atV(a + SEG / 2, -HALF - 19, v) };
}

function oval(off: number, v = false) {
  const r = R + off;
  if (v) return `M${CY - r},${CX - L} V${CX + L} A${r},${r} 0 0 0 ${CY + r},${CX + L} V${CX - L} A${r},${r} 0 0 0 ${CY - r},${CX - L}Z`;
  return `M${CX - L},${CY - r} H${CX + L} A${r},${r} 0 0 1 ${CX + L},${CY + r} H${CX - L} A${r},${r} 0 0 1 ${CX - L},${CY - r}Z`;
}

/** Wheel distance between two numbers (for the ripple animation). */
function wheelDist(a: number, b: number) {
  const d = Math.abs(raceIndex(a) - raceIndex(b));
  return Math.min(d, RACE_ORDER.length - d);
}

const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const SECTOR_CHIPS: RaceSectorId[] = ['voisins', 'orphelins', 'tiers'];

export function RaceTrack({ mode, k, selections, focusKey, onPick, onPickSector, previewFor }: {
  mode: RaceMode; k: number; selections: RaceSelection[]; focusKey: string | null;
  onPick: (n: number) => void; onPickSector: (s: RaceSectorId) => void; previewFor: (n: number) => number[];
}) {
  const [v, setV] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const on = () => setV(mq.matches);
    mq.addEventListener('change', on); return () => mq.removeEventListener('change', on);
  }, []);
  const W = v ? VB_H : VB_W, H = v ? VB_W : VB_H;
  const segs = useMemo(() => RACE_ORDER.map((n, i) => ({ n, ...segment(i, v) })), [v]);
  const [hover, setHover] = useState<number | null>(null);
  const lastPointer = useRef<string>('mouse');

  const focused = focusKey ? selections.find((s) => raceSelectionKey(s) === focusKey) ?? null : null;
  const shown = focused ? [focused] : selections;
  const cov = raceCoverage(shown);
  const centers = new Map<number, RaceSelection[]>();
  shown.forEach((s) => { if (s.mode !== 'sector') centers.set(s.center, [...(centers.get(s.center) ?? []), s]); });
  const hoverNums = hover != null ? previewFor(hover) : [];
  const preview = new Set(hoverNums);
  const showPreview = hover != null;
  const sectorsOn = new Set(selections.filter((s) => s.mode === 'sector').map((s) => s.sector));

  return (
    <div className="w-full overflow-x-auto pb-2">
      <div className={cn('race-shell relative mx-auto rounded-[999px] p-3 sm:p-4', v ? 'w-full max-w-[360px]' : 'min-w-[620px]')}>
        <div className="relative">
          <svg viewBox={`0 0 ${W} ${H}`} className="block w-full select-none touch-manipulation" role="group" aria-label="Pista da roleta"
            onPointerLeave={() => lastPointer.current === 'mouse' && setHover(null)}>
            <defs>
              <radialGradient id="race-felt" cx="50%" cy="40%" r="75%">
                <stop offset="0%" stopColor="hsl(158 40% 19%)" /><stop offset="60%" stopColor="hsl(var(--felt))" /><stop offset="100%" stopColor="hsl(var(--felt-deep))" />
              </radialGradient>
              <filter id="race-inset" x="-5%" y="-5%" width="110%" height="110%">
                <feGaussianBlur in="SourceAlpha" stdDeviation="6" result="b" /><feOffset dy="3" result="o" />
                <feComposite in="o" in2="SourceAlpha" operator="arithmetic" k2="-1" k3="1" result="s" />
                <feFlood floodColor="hsl(0 0% 0%)" floodOpacity="0.55" /><feComposite in2="s" operator="in" />
                <feComposite in2="SourceGraphic" operator="over" />
              </filter>
            </defs>
            <path d={oval(HALF + 9, v)} className="race-rail-outer" />
            <path d={oval(HALF + 2, v)} className="race-rail-inner" />
            <path d={oval(-HALF, v)} fill="url(#race-felt)" filter="url(#race-inset)" className="race-field" />
            <path d={oval(-HALF - 6, v)} className="race-field-line" />

            {segs.map(({ n, d, label }) => {
              const c = cov.get(n) ?? 0, isCenter = centers.has(n);
              const inPrev = showPreview && preview.has(n);
              const prevCenter = inPrev && n === hover && mode !== 'sector';
              const delay = hover != null && mode === 'neighbors' ? wheelDist(n, hover) * 25 : 0;
              const badge = atV(S0 + raceIndex(n) * SEG + SEG / 2, HALF - 9, v);
              return (
                <g key={n} className="race-seg cursor-pointer" data-n={n} data-cov={c} role="button" aria-label={`Número ${n}`} aria-pressed={c > 0}
                  onPointerDown={(e) => { lastPointer.current = e.pointerType; }}
                  onPointerEnter={(e) => { lastPointer.current = e.pointerType; if (e.pointerType === 'mouse') setHover(n); }}
                  onClick={() => onPick(n)}>
                  <path d={d} className={cn(n === 0 ? 'race-zero' : RED_NUMBERS.has(n) ? 'race-red' : 'race-black', 'race-cell', hover === n && 'race-cell-hover')} />
                  {c > 0 && <path d={d} className={cn(isCenter ? 'race-center' : 'race-neighbor', c > 1 && !isCenter && 'race-overlap', showPreview && 'race-dim')} />}
                  {inPrev && <path key={`p-${hover}-${k}-${mode}`} d={d} className={prevCenter ? 'race-prev-center' : 'race-prev'} style={{ animationDelay: `${delay}ms` }} />}
                  <text x={label.x} y={label.y + 6} textAnchor="middle" className={cn('race-num', (c > 0 || inPrev) && 'race-num-on')}>{n}</text>
                  {c > 1 && <g className="pointer-events-none"><circle cx={badge.x} cy={badge.y} r={6.5} className="race-overlap-dot" /><text x={badge.x} y={badge.y + 3} textAnchor="middle" className="race-overlap-txt">{c}</text></g>}
                </g>
              );
            })}
          </svg>

          {[...centers.entries()].map(([n, list]) => {
            const seg = segs.find((s) => s.n === n)!;
            return (
              <span key={n} className={cn('pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 transition-opacity duration-200', showPreview && hover !== n && 'opacity-60')}
                style={{ left: pct(seg.chip.x, W), top: pct(seg.chip.y, H) }} data-chip={n}>
                <span className="relative block">
                  <OperaiChip size={30} className="race-chip" />
                  <span className="race-k-badge absolute -right-2 -top-1.5 rounded-full px-1 font-mono text-[9px] font-bold leading-[14px]">{list.length > 1 ? `×${list.length}` : `+${list[0].k}`}</span>
                </span>
              </span>
            );
          })}
          {showPreview && mode !== 'sector' && !centers.has(hover!) && (() => {
            const seg = segs.find((s) => s.n === hover)!;
            return (
              <span className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2" style={{ left: pct(seg.chip.x, W), top: pct(seg.chip.y, H) }}>
                <span className="relative block"><OperaiChip size={30} ghost className="race-chip" />
                  {mode === 'neighbors' && k > 0 && <span className="race-k-badge absolute -right-2 -top-1.5 rounded-full px-1 font-mono text-[9px] font-bold leading-[14px]">+{k}</span>}</span>
              </span>
            );
          })()}

          <div className="absolute flex flex-col items-center justify-center gap-2.5 text-center"
            style={v
              ? { left: pct(CY - R + HALF + 10, W), right: pct(CY - R + HALF + 10, W), top: pct(CX - L - 40, H), bottom: pct(CX - L - 40, H) }
              : { left: pct(CX - L, VB_W), right: pct(CX - L, VB_W), top: pct(CY - R + HALF + 10, VB_H), bottom: pct(CY - R + HALF + 10, VB_H) }}>
            <CenterPanel mode={mode} k={k} hover={hover} hoverNums={hoverNums} selections={selections} focused={focused} />
            <div className={cn('flex justify-center gap-1.5', v ? 'flex-col' : 'flex-wrap')} role="group" aria-label="Setores">
              {SECTOR_CHIPS.map((s) => (
                <button key={s} type="button" onClick={() => onPickSector(s)} aria-pressed={sectorsOn.has(s)}
                  className={cn('race-sector-chip rounded-full py-1', v ? 'px-2' : 'px-3', ' text-[10px] font-semibold uppercase tracking-[0.1em] transition-colors', sectorsOn.has(s) && 'race-sector-chip-on')}>
                  {SECTORS[s].label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Nums({ nums, center }: { nums: number[]; center?: number | null }) {
  return (
    <p className="max-w-[420px] font-mono text-sm font-semibold tabular-nums tracking-wide" data-testid="race-panel-numbers">
      {nums.map((n, i) => (
        <span key={n}>{i > 0 && <span className="text-muted-foreground/60"> · </span>}<span className={cn(n === center && 'text-primary')}>{n}</span></span>
      ))}
    </p>
  );
}

export const raceSelTitle = (s: RaceSelection) => (s.mode === 'sector' ? SECTORS[s.sector!].label : `Race ${s.center}`);
export const raceSelSub = (s: RaceSelection) => (s.mode === 'sector' ? `${s.numbers.length} números` : s.k === 0 ? 'sem vizinhos' : `${s.k} ${s.k === 1 ? 'vizinho' : 'vizinhos'}`);

function CenterPanel({ mode, k, hover, hoverNums, selections, focused }: { mode: RaceMode; k: number; hover: number | null; hoverNums: number[]; selections: RaceSelection[]; focused: RaceSelection | null }) {
  const eyebrow = 'text-[10px] font-semibold uppercase tracking-[0.18em]';
  if (hover != null) {
    if (mode === 'sector') {
      const s = Object.values(SECTORS).find((x) => x.numbers === hoverNums);
      return <div className="race-panel space-y-1 rounded-2xl px-6 py-3"><p className={cn(eyebrow, 'text-primary')}>Prévia da seleção</p><p className="text-lg font-semibold">{s?.label}</p><p className="text-xs text-muted-foreground">{hoverNums.length} números</p></div>;
    }
    return (
      <div className="race-panel space-y-1.5 rounded-2xl px-6 py-3 animate-in fade-in duration-150">
        <p className={cn(eyebrow, 'text-primary')}>Prévia da seleção</p>
        <p className="race-panel-big font-mono text-[40px] font-bold tabular-nums leading-none">{hover}</p>
        <p className="text-[11px] text-muted-foreground">{mode === 'single' || k === 0 ? 'Somente este número' : `${k} ${k === 1 ? 'vizinho' : 'vizinhos'} de cada lado`}</p>
        <Nums nums={hoverNums} center={hover} />
      </div>
    );
  }
  const show = focused ?? selections[selections.length - 1];
  if (show) {
    return (
      <div className="race-panel space-y-1.5 rounded-2xl px-6 py-3">
        <p className={cn(eyebrow, 'text-primary')} data-testid="race-panel-count">{focused ? 'Seleção em foco' : `${selections.length} ${selections.length === 1 ? 'seleção ativa' : 'seleções ativas'}`}</p>
        <p className="text-sm"><span className="font-semibold">{raceSelTitle(show)}</span> <span className="text-muted-foreground">· {raceSelSub(show)}</span>{!focused && selections.length > 1 && <span className="text-muted-foreground"> · última</span>}</p>
        <Nums nums={show.numbers} center={show.mode === 'sector' ? null : show.center} />
      </div>
    );
  }
  return (
    <div className="space-y-1">
      <p className="text-lg font-semibold">Escolha um número</p>
      <p className="text-xs text-muted-foreground">Passe o mouse pela pista para visualizar os vizinhos. Clique para adicionar.</p>
    </div>
  );
}
