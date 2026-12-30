import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { TutorialContent } from '@/components/roleta/TutorialContent';
import type { TutorialActions } from '@/components/roleta/tutorial/tutorialSteps';

export function TutorialModal({ open, onOpenChange, actions }: { open: boolean; onOpenChange: (open: boolean) => void; actions?: TutorialActions }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="roleta-theme flex h-[100dvh] w-full max-w-none flex-col gap-0 overflow-hidden border-0 bg-background p-0 text-foreground sm:h-[88dvh] sm:w-[94vw] sm:max-w-[1160px] sm:rounded-2xl sm:border sm:border-border/40 [&>button:last-child]:hidden">
        <DialogTitle className="sr-only">Tutorial OperAI</DialogTitle>
        <DialogDescription className="sr-only">Aprenda a configurar e utilizar o OperAI passo a passo.</DialogDescription>
        <TutorialContent onClose={() => onOpenChange(false)} actions={actions} />
      </DialogContent>
    </Dialog>
  );
}
