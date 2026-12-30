import { RED_NUMBERS } from '@/lib/advancedBetUi';

/** Cores reais da roleta para um número: 0 verde, vermelhos e pretos conforme a mesa. */
export function rouletteNumberColors(n: number): { bg: string; border: string; fg: string } {
  if (n === 0) return { bg: 'linear-gradient(145deg,#12a24a,#0a7d37)', border: 'rgba(120,255,180,0.55)', fg: '#eafff2' };
  if (RED_NUMBERS.has(n)) return { bg: 'linear-gradient(145deg,#e0283c,#b3172a)', border: 'rgba(255,150,150,0.5)', fg: '#fff' };
  return { bg: 'linear-gradient(145deg,#2a3038,#12161c)', border: 'rgba(255,255,255,0.28)', fg: '#eef3f0' };
}

/** Número de roleta renderizado como ficha/bolinha, respeitando a cor real da mesa.
 *  Inline-styled de propósito para funcionar na vitrine (print/creative) e em qualquer card. */
export function RouletteNumber({ n, size = 24, highlight = false }: { n: number; size?: number; highlight?: boolean }) {
  const c = rouletteNumberColors(n);
  return (
    <span
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: size, height: size, borderRadius: '50%', flexShrink: 0, lineHeight: 1,
        background: c.bg, color: c.fg, border: `1px solid ${c.border}`,
        fontFamily: 'ui-monospace, monospace', fontSize: Math.round(size * 0.46), fontWeight: 800,
        boxShadow: highlight
          ? `0 0 0 2px rgba(0,230,118,0.55), 0 0 12px rgba(0,230,118,0.5), inset 0 1px 1px rgba(255,255,255,0.18)`
          : `0 1px 3px rgba(0,0,0,0.45), inset 0 1px 1px rgba(255,255,255,0.18)`,
      }}
    >
      {n}
    </span>
  );
}
