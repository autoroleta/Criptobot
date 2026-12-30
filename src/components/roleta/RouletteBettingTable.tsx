import { MoveHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const ROWS = [
  Array.from({ length: 12 }, (_, index) => 3 + index * 3),
  Array.from({ length: 12 }, (_, index) => 2 + index * 3),
  Array.from({ length: 12 }, (_, index) => 1 + index * 3),
];

export type TableArea =
  | { type: 'number'; number: number }
  | { type: 'choice'; betType: 'duzia' | 'coluna' | 'paridade' | 'metade' | 'zero' | 'cor'; choice: string };

interface Props {
  selectedKeys: Set<string>;
  onSelect: (area: TableArea) => void;
  selectionMode?: 'all' | 'outside' | 'exact_numbers' | 'mixed';
}

function AreaButton({ children, active, className, onClick, label }: {
  children: React.ReactNode;
  active?: boolean;
  className?: string;
  onClick: () => void;
  label: string;
}) {
  return (
    <Button
      type="button"
      variant="outline"
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'h-11 min-w-0 rounded-sm border-border bg-card px-1 text-[10px] font-bold uppercase hover:border-secondary hover:bg-secondary/10 sm:text-xs',
        className,
        // Applied last so a selected option always turns green, even on red/black numbers.
        active && 'relative z-10 scale-[1.04] border-2 border-success bg-success text-success-foreground ring-2 ring-success/50 ring-offset-1 ring-offset-background shadow-[0_0_16px_hsl(var(--success)/0.55)] hover:border-success hover:bg-success',
      )}
    >
      {children}
    </Button>
  );
}

export function RouletteBettingTable({ selectedKeys, onSelect, selectionMode = 'all' }: Props) {
  const exactEnabled = selectionMode !== 'outside';
  const outsideEnabled = selectionMode !== 'exact_numbers';
  return (
    <div className="w-full max-w-full">
      <p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground sm:hidden">
        <MoveHorizontal className="h-4 w-4 shrink-0 text-primary" />Arraste a mesa para os lados
      </p>
      <div className="w-full max-w-full touch-pan-x overflow-x-auto overscroll-x-contain pb-3 [-webkit-overflow-scrolling:touch]" tabIndex={0} aria-label="Mesa de roleta com rolagem horizontal">
       <div className="min-w-[680px] rounded-md border border-primary/25 bg-background p-2 shadow-[0_0_24px_hsl(var(--primary)/0.08)] sm:min-w-[720px]">
        <div className="grid grid-cols-[54px_1fr_62px] gap-1">
          <AreaButton
            label="Zero"
            active={selectedKeys.has('choice:zero') || selectedKeys.has('number:0')}
            onClick={() => exactEnabled && onSelect({ type: 'choice', betType: 'zero', choice: 'zero' })}
            className={cn('row-span-3 h-full border-primary/40 bg-primary/15 text-primary', !exactEnabled && 'cursor-not-allowed opacity-35')}
          >
            0
          </AreaButton>

          <div className="row-span-3 grid grid-rows-3 gap-1">
            {ROWS.map((row, rowIndex) => (
              <div key={rowIndex} className="grid grid-cols-12 gap-1">
                {row.map((number) => (
                  <AreaButton
                    key={number}
                    label={`Número ${number}`}
                    active={selectedKeys.has(`number:${number}`)}
                    onClick={() => exactEnabled && onSelect({ type: 'number', number })}
                    className={cn(
                      'h-12 text-sm text-foreground sm:text-base',
                      RED.has(number) ? 'border-destructive/60 bg-destructive/70' : 'bg-muted/80',
                      !exactEnabled && 'cursor-not-allowed opacity-35',
                    )}
                  >
                    {number}
                  </AreaButton>
                ))}
              </div>
            ))}
          </div>

          {[3, 2, 1].map((column) => (
            <AreaButton
              key={column}
              label={`${column}ª coluna`}
              active={selectedKeys.has(`choice:coluna_${column}`)}
              onClick={() => outsideEnabled && onSelect({ type: 'choice', betType: 'coluna', choice: `coluna_${column}` })}
              className={cn('h-12 text-secondary', !outsideEnabled && 'cursor-not-allowed opacity-35')}
            >
              2:1
            </AreaButton>
          ))}
        </div>

        <div className="ml-[58px] mr-[66px] mt-1 grid grid-cols-3 gap-1">
          {[1, 2, 3].map((dozen) => (
            <AreaButton
              key={dozen}
              label={`${dozen}ª dúzia`}
              active={selectedKeys.has(`choice:${dozen}a_duzia`)}
              onClick={() => outsideEnabled && onSelect({ type: 'choice', betType: 'duzia', choice: `${dozen}a_duzia` })}
              className={!outsideEnabled ? 'cursor-not-allowed opacity-35' : undefined}
            >
              {dozen}ª dúzia
            </AreaButton>
          ))}
        </div>

        <div className="ml-[58px] mr-[66px] mt-1 grid grid-cols-6 gap-1">
          <AreaButton label="Baixo de 1 a 18" className={!outsideEnabled ? 'cursor-not-allowed opacity-35' : undefined} active={selectedKeys.has('choice:baixo')} onClick={() => outsideEnabled && onSelect({ type: 'choice', betType: 'metade', choice: 'baixo' })}>1–18</AreaButton>
          <AreaButton label="Números pares" className={!outsideEnabled ? 'cursor-not-allowed opacity-35' : undefined} active={selectedKeys.has('choice:par')} onClick={() => outsideEnabled && onSelect({ type: 'choice', betType: 'paridade', choice: 'par' })}>Par</AreaButton>
          <AreaButton label="Números vermelhos" className={!outsideEnabled ? 'cursor-not-allowed opacity-35' : undefined} active={selectedKeys.has('choice:vermelho')} onClick={() => outsideEnabled && onSelect({ type: 'choice', betType: 'cor', choice: 'vermelho' })}><span className="h-4 w-4 rotate-45 rounded-sm bg-destructive" /></AreaButton>
          <AreaButton label="Números pretos" className={!outsideEnabled ? 'cursor-not-allowed opacity-35' : undefined} active={selectedKeys.has('choice:preto')} onClick={() => outsideEnabled && onSelect({ type: 'choice', betType: 'cor', choice: 'preto' })}><span className="h-4 w-4 rotate-45 rounded-sm bg-foreground" /></AreaButton>
          <AreaButton label="Números ímpares" className={!outsideEnabled ? 'cursor-not-allowed opacity-35' : undefined} active={selectedKeys.has('choice:impar')} onClick={() => outsideEnabled && onSelect({ type: 'choice', betType: 'paridade', choice: 'impar' })}>Ímpar</AreaButton>
          <AreaButton label="Alto de 19 a 36" className={!outsideEnabled ? 'cursor-not-allowed opacity-35' : undefined} active={selectedKeys.has('choice:alto')} onClick={() => outsideEnabled && onSelect({ type: 'choice', betType: 'metade', choice: 'alto' })}>19–36</AreaButton>
        </div>
       </div>
      </div>
    </div>
  );
}