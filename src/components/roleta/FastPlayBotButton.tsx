import { TrendingUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { FASTPLAY_BOT_LABEL, FASTPLAY_BOT_PATH } from '@/lib/fastplayBot';

// Botão de acesso ao FastPlay_Bot (tela de automação do CripTrade, dentro do OperAI).
// Visual dourado/âmbar para destacar do tema do OperAI. Navegação interna.
export function FastPlayBotButton({ className, fullWidth = false }: { className?: string; fullWidth?: boolean }) {
  const navigate = useNavigate();
  return (
    <Button
      type="button"
      size="sm"
      onClick={() => navigate(FASTPLAY_BOT_PATH)}
      aria-label={`Abrir ${FASTPLAY_BOT_LABEL}`}
      className={cn(
        'h-8 gap-1.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-3 text-xs font-bold text-white shadow-sm hover:from-amber-400 hover:to-orange-400 hover:text-white',
        fullWidth && 'h-10 w-full text-sm',
        className,
      )}
    >
      <TrendingUp className="h-4 w-4 shrink-0" aria-hidden />
      <span className={cn(fullWidth ? 'inline' : 'hidden sm:inline')}>{FASTPLAY_BOT_LABEL}</span>
    </Button>
  );
}
