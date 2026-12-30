import { cn } from '@/lib/utils';
import logoAsset from '@/assets/operai-logo.png.asset.json';
import symbolAsset from '@/assets/operai-symbol.png.asset.json';

export function AutoRoletaMark({ className }: { className?: string }) {
  return <img src={symbolAsset.url} alt="" className={cn('h-9 w-9 shrink-0 object-contain', className)} aria-hidden="true" />;
}

export function AutoRoletaLogo({ compact = false, className }: { compact?: boolean; className?: string }) {
  return compact
    ? <AutoRoletaMark className={className} />
    : <img src={logoAsset.url} alt="OperAI — Análise e Operação Inteligente" className={cn('block h-auto w-[192px] max-w-full object-contain', className)} />;
}