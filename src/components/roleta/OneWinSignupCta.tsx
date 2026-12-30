import { Gift, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

const URL = 'https://lkwc.cc/711a707b';

export function OneWinSignupCta({ mini, onClick }: { mini?: boolean; onClick?: () => void }) {
  if (mini) return <a href={URL} target="_blank" rel="noopener noreferrer" onClick={onClick} aria-label="Criar conta na corretora" title="Criar conta na corretora" className="mx-auto mt-2 flex h-10 w-10 animate-pulse items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-[0_0_20px_hsl(var(--primary)/0.6)]"><Gift className="h-5 w-5" /></a>;
  return <a href={URL} target="_blank" rel="noopener noreferrer" onClick={onClick} className={cn('group relative mt-3 block overflow-hidden rounded-xl border border-primary/60 bg-gradient-to-br from-primary via-primary/90 to-success p-3 text-primary-foreground shadow-[0_0_28px_-4px_hsl(var(--primary)/0.75)] transition-transform hover:scale-[1.02]')}>
    <span className="absolute right-2 top-2 rounded-full bg-background/25 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider">Novo</span>
    <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider opacity-90"><Gift className="h-3.5 w-3.5" />Bônus liberado</span>
    <span className="mt-1 block text-sm font-black uppercase leading-tight">Criar conta na corretora</span>
    <span className="mt-0.5 block text-[11px] font-medium leading-snug opacity-90">Cadastre em 1 minuto e comece a operar hoje</span>
    <span className="mt-2 flex animate-pulse items-center justify-center gap-1 rounded-lg bg-background/90 py-1.5 text-xs font-black uppercase text-foreground">Quero minha conta<ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" /></span>
  </a>;
}
