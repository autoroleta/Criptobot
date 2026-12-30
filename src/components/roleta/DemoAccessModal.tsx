import { Lock, Play, Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export function DemoAccessModal({ open, onOpenChange, onUseReal, onOpenPlans }: { open: boolean; onOpenChange: (open: boolean) => void; onUseReal: () => void; onOpenPlans?: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="roleta-theme max-w-sm border-[#c9a227]/40 bg-card text-foreground">
        <DialogHeader className="items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#c9a227]/15">
            <Lock className="h-7 w-7 text-[#c9a227]" />
          </div>
          <DialogTitle className="font-display text-xl">Modo Demo exclusivo para assinantes</DialogTitle>
          <DialogDescription>
            O modo Demo é liberado a partir do plano Semestral. O modo Real continua liberado normalmente, com conta 1win conectada.
          </DialogDescription>
        </DialogHeader>
        <Button size="lg" className="h-auto w-full whitespace-normal py-3 text-center leading-snug" onClick={() => { onOpenChange(false); onUseReal(); }}>
          <Play className="shrink-0" />Usar o modo Real agora
        </Button>
        {onOpenPlans && (
          <Button
            variant="outline"
            className="h-auto w-full whitespace-normal border-[#c9a227]/50 py-3 text-center leading-snug text-[#c9a227] hover:bg-[#c9a227]/10"
            onClick={() => { onOpenChange(false); onOpenPlans(); }}
          >
            <Sparkles className="shrink-0" />Ver planos e liberar o Demo
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
