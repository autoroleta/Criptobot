import { LockKeyhole, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { OneWinCreateAccount, CorretoraSignupButton } from './OneWinLoginModal';
import { useOnewinIdVerified } from '@/hooks/useOnewinIdVerified';

export function OneWinRequiredModal({ open, onOpenChange, onConnect }: { open: boolean; onOpenChange: (open: boolean) => void; onConnect: () => void }) {
  const idVerified = useOnewinIdVerified();
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="w-[92vw] max-w-md gap-0 rounded-2xl border-border/60 p-5 font-sans sm:p-7 max-h-[94dvh] overflow-y-auto">
      <DialogHeader className="space-y-2 text-left">
        <div className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10"><LockKeyhole className="h-5 w-5 text-primary" /></div>
        <DialogTitle className="font-sans text-xl font-bold tracking-tight sm:text-2xl">Conecte sua conta para continuar</DialogTitle>
        <DialogDescription className="font-sans text-sm leading-relaxed text-muted-foreground">Conecte sua conta na corretora para o OperAI sincronizar seu saldo e operar com segurança.</DialogDescription>
      </DialogHeader>

      {!idVerified ? <>
        <div className="mt-6"><OneWinCreateAccount /></div>
        <div className="my-4 flex items-center gap-3 font-sans text-xs uppercase tracking-wider text-muted-foreground"><span className="h-px flex-1 bg-border/60" />ou<span className="h-px flex-1 bg-border/60" /></div>
        <p className="font-sans text-sm font-medium">Já realizou o cadastro?</p>
      </> : <>
        <div className="mt-6 rounded-2xl border border-primary/25 bg-primary/5 p-4">
          <p className="flex items-center gap-1.5 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-primary" />Ainda não tem conta na corretora?</p>
          <p className="mt-1 text-sm text-muted-foreground">Crie em menos de 1 minuto, de graça, e já libere seu acesso ao OperAI.</p>
          <div className="mt-3"><CorretoraSignupButton /></div>
        </div>
        <div className="my-4 flex items-center gap-3 font-sans text-xs uppercase tracking-wider text-muted-foreground"><span className="h-px flex-1 bg-border/60" />ou<span className="h-px flex-1 bg-border/60" /></div>
        <p className="font-sans text-sm font-medium">Já tem conta na corretora?</p>
      </>}

      <Button variant="outline" className="mt-2 h-12 w-full border-primary/50 font-sans text-base font-semibold text-primary hover:bg-primary/10 hover:text-primary" onClick={onConnect}><LockKeyhole className="h-4 w-4" />Conectar minha conta</Button>
      <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5 text-success" />Conexão segura · sua senha não fica salva no OperAI</p>
    </DialogContent>
  </Dialog>;
}
