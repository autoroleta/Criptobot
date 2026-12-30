import { useEffect, useState } from 'react';
import { Clock, MessageCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

// Número de atendimento para assinatura.
export const OPERAI_SUPPORT_WHATSAPP = '5534984469066';

export function TrialExpiredModal() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener('operai-trial-expired', show);
    return () => window.removeEventListener('operai-trial-expired', show);
  }, []);
  const subscribe = () => {
    const text = encodeURIComponent('Olá! Meu acesso ao OperAI expirou e quero assinar.');
    window.open(`https://wa.me/${OPERAI_SUPPORT_WHATSAPP}?text=${text}`, '_blank', 'noopener,noreferrer');
  };
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="roleta-theme max-w-sm border-primary/40 bg-card text-foreground">
        <DialogHeader className="items-center text-center">
          <Clock className="h-10 w-10 text-warning" />
          <DialogTitle className="font-display text-xl">Seu acesso expirou</DialogTitle>
          <DialogDescription>
            Suas 24 horas de teste do OperAI acabaram. Assine para voltar a usar o Modo Demo e o Modo Real.
          </DialogDescription>
        </DialogHeader>
        <Button size="lg" className="w-full" onClick={subscribe}><MessageCircle />Assinar pelo WhatsApp</Button>
        <Button variant="ghost" className="w-full" onClick={() => setOpen(false)}>Agora não</Button>
      </DialogContent>
    </Dialog>
  );
}
