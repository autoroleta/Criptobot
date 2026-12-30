import { createContext, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

export type TableFormat = 'mesa' | 'race';
/** When provided (combined preview), the switch changes format in place instead of navigating. */
export const TableFormatContext = createContext<((f: TableFormat) => void) | null>(null);

/** Preview-only switch between the advanced table and the race track. */
export function TableFormatSwitch({ current }: { current: TableFormat }) {
  const nav = useNavigate();
  const inPlace = useContext(TableFormatContext);
  const opts = [{ id: 'mesa', label: 'Mesa', to: '/preview/mesa-avancada' }, { id: 'race', label: 'Race', to: '/preview/mesa-race' }] as const;
  return (
    <div className="inline-flex gap-1 rounded-full border border-border bg-muted/50 p-1" role="radiogroup" aria-label="Formato da mesa">
      {opts.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={current === o.id} onClick={() => current !== o.id && (inPlace ? inPlace(o.id) : nav(o.to))}
          className={cn('rounded-full px-4 py-1 text-xs font-semibold transition-all', current === o.id ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground hover:text-foreground')}>{o.label}</button>
      ))}
    </div>
  );
}
