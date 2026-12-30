import { AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export type SpaFooterVariant = 'default' | 'roleta' | 'landing';

interface SpaFooterProps {
  variant?: SpaFooterVariant;
  /** Modo compacto para páginas da Roleta e do painel administrativo. */
  compact?: boolean;
  className?: string;
}

const variantClasses: Record<SpaFooterVariant, { border: string; text: string; muted: string; badge: string; warning: string }> = {
  default: {
    border: 'border-primary/20',
    text: 'text-foreground',
    muted: 'text-muted-foreground',
    badge: 'bg-primary/10 text-primary border-primary/30',
    warning: 'text-warning',
  },
  roleta: {
    border: 'border-roleta-red/20',
    text: 'text-roleta-foreground',
    muted: 'text-roleta-muted',
    badge: 'bg-roleta-red/10 text-roleta-red border-roleta-red/30',
    warning: 'text-warning',
  },
  landing: {
    border: 'border-border/50',
    text: 'text-foreground',
    muted: 'text-muted-foreground',
    badge: 'bg-primary/10 text-primary border-primary/30',
    warning: 'text-warning',
  },
};

export function SpaFooter({ variant = 'default', compact = false, className }: SpaFooterProps) {
  const v = variantClasses[variant];

  return (
    <footer
      className={cn(
        'w-full border-t backdrop-blur-sm z-10',
        v.border,
        compact ? 'py-1.5 px-3' : 'py-3 px-4',
        className
      )}
    >
      <div
        className={cn(
          'mx-auto flex items-center justify-center gap-2 md:gap-4 flex-wrap',
          compact ? 'max-w-6xl text-[10px] leading-tight' : 'max-w-5xl text-xs'
        )}
      >
        <div
          className={cn(
            'flex items-center justify-center rounded-md border font-bold shrink-0',
            compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-xs',
            v.badge
          )}
          aria-label="Proibido para menores de 18 anos"
          title="Proibido para menores de 18 anos"
        >
          +18
        </div>

        <div className={cn('flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-2 text-center min-w-0 max-w-full break-words [overflow-wrap:anywhere] whitespace-normal', v.muted)}>
          <span className="font-semibold" aria-label="Aposta não é investimento">Aposta não é investimento.</span>
          <span className="hidden sm:inline text-muted-foreground/50">|</span>
           <span>A OperAI é um software independente e não opera jogos.</span>
          <span className="hidden sm:inline text-muted-foreground/50">|</span>
          <span className="flex justify-center gap-2"><Link className="underline underline-offset-2 hover:text-foreground" to="/termos">Termos</Link><Link className="underline underline-offset-2 hover:text-foreground" to="/privacidade">Privacidade</Link></span>
        </div>

        <div className={cn('flex items-center gap-1 shrink-0', v.warning)}>
          <AlertTriangle className={cn(compact ? 'w-3 h-3' : 'w-3.5 h-3.5')} />
          <span className="font-medium">Jogue com responsabilidade.</span>
        </div>
      </div>
    </footer>
  );
}

export default SpaFooter;
