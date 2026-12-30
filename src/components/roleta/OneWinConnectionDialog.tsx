import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { AutoRoletaRealConnection } from './AutoRoletaRealConnection';

export function OneWinConnectionDialog({ open, onOpenChange, userId, realEnabled, onConnectedChange }: { open: boolean; onOpenChange: (open: boolean) => void; userId: string; realEnabled: boolean; onConnectedChange: (connected: boolean) => void }) {
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-h-[94dvh] w-[96vw] max-w-[780px] overflow-y-auto rounded-3xl border-border/40 bg-background p-5 sm:w-[90vw] sm:p-8 md:p-10">
      <DialogTitle className="sr-only">Conexão</DialogTitle>
      <DialogDescription className="sr-only">Gerencie a conta utilizada pelo OperAI.</DialogDescription>
      {open && <AutoRoletaRealConnection variant="connection" userId={userId} enabled={realEnabled} onConnectedChange={onConnectedChange} />}
    </DialogContent>
  </Dialog>;
}
