import { useEffect, useState } from 'react';
import { Sparkles, TrendingUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FASTPLAY_BOT_LABEL, FASTPLAY_BOT_PATH } from '@/lib/fastplayBot';

// Popup de novidade: apresenta o FastPlay_Bot (automação do CripTrade) uma vez
// por navegador. Fechou ou abriu, não aparece de novo.
const SEEN_KEY = 'fastplaybot_promo_v1';

export function FastPlayBotPopup() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let seen = false;
    try { seen = localStorage.getItem(SEEN_KEY) === '1'; } catch { seen = false; }
    if (!seen) setOpen(true);
  }, []);

  const close = () => {
    try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* ignore */ }
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) close(); }}>
      <DialogContent className="roleta-theme w-[calc(100%-24px)] max-w-md border-amber-500/40 bg-background text-foreground">
        <DialogHeader>
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-md">
            <TrendingUp className="h-6 w-6" aria-hidden />
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-amber-500">
            <Sparkles className="h-3.5 w-3.5" aria-hidden /> Novidade
          </span>
          <DialogTitle className="font-display text-xl">Opere no mercado financeiro rápido com o OperAI</DialogTitle>
          <DialogDescription>
            Chegou o <strong className="text-foreground">{FASTPLAY_BOT_LABEL}</strong>: a automação do CripTrade com a mesma inteligência do OperAI. Opere rápido, acompanhe os resultados e gerencie sua banca em um só lugar.
          </DialogDescription>
        </DialogHeader>
        <div className="mt-2 flex flex-col gap-2">
          <Button
            className="h-11 w-full gap-2 bg-gradient-to-r from-amber-500 to-orange-500 text-sm font-bold text-white hover:from-amber-400 hover:to-orange-400 hover:text-white"
            onClick={() => { close(); navigate(FASTPLAY_BOT_PATH); }}
          >
            <TrendingUp className="h-4 w-4" aria-hidden /> Abrir {FASTPLAY_BOT_LABEL}
          </Button>
          <Button variant="ghost" className="w-full" onClick={close}>Agora não</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
