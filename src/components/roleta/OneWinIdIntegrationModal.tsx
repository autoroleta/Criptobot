import { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, Gift, Loader2, UserRound } from 'lucide-react';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { openPopup, OneWinLoginModal, CorretoraSignupButton } from './OneWinLoginModal';
import { SEEN_KEY } from './ConnectBonusDialog';
import idGuide from '@/assets/como-encontrar-id-1win.png.asset.json';
import { markOnewinIdVerified } from '@/hooks/useOnewinIdVerified';

type Step = 'form' | 'success' | 'notFound';

export function OneWinIdIntegrationModal({ open, onOpenChange, onIntegrated, national, prefillId }: { open: boolean; onOpenChange: (open: boolean) => void; onIntegrated: () => void; national?: boolean; prefillId?: string }) {
  const [id, setId] = useState('');
  // Pré-preenche o ID (ex.: lead vindo do funil com ?ref=) ao abrir, sem sobrescrever o que o usuário já digitou.
  useEffect(() => { if (open && prefillId) setId((prev) => prev || prefillId.replace(/\D/g, '').slice(0, 12)); }, [open, prefillId]);
  const [step, setStep] = useState<Step>('form');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bonusNew, setBonusNew] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const clean = id.replace(/\D/g, '');

  const onLoginSuccess = async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (auth.user) markOnewinIdVerified(auth.user.id);
    close(false);
    onIntegrated();
  };

  const submit = async () => {
    if (clean.length < 5) { setError('Digite o ID com apenas números.'); return; }
    setBusy(true); setError(null);
    const { data, error: err } = await supabase.functions.invoke('operai-1win-verify-id', { body: { onewinId: clean } });
    setBusy(false);
    if (err) {
      const code = err instanceof FunctionsHttpError ? (await err.context.json().catch(() => ({})))?.error : null;
      setError(code === 'id_linked_elsewhere' ? 'Este ID já está integrado a outra conta do OperAI.' : code === 'invalid_id' ? 'ID inválido. Use apenas números.' : 'Não conseguimos verificar agora. Tente de novo em instantes.');
      return;
    }
    if (data?.found) {
      const { data: auth } = await supabase.auth.getUser();
      if (auth.user) {
        markOnewinIdVerified(auth.user.id);
        // A mensagem de 30 dias aparece só uma vez: esta tela já mostra, então o aviso geral não repete.
        const { data: trial } = await supabase.from('operai_trials').select('connect_bonus_at').eq('user_id', auth.user.id).maybeSingle();
        if (trial?.connect_bonus_at) localStorage.setItem(SEEN_KEY(auth.user.id), trial.connect_bonus_at);
      }
      setBonusNew(!!data.bonusGranted);
      setStep('success');
    } else setStep('notFound');
  };
  const close = (next: boolean) => { onOpenChange(next); if (!next) { setStep('form'); setError(null); } };

  return <Dialog open={open} onOpenChange={close}>
    <DialogContent className="max-h-[94dvh] w-[92vw] max-w-md overflow-y-auto rounded-2xl p-6 font-sans">
      {step === 'form' && <>
        <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/15"><UserRound className="h-5 w-5 text-primary" /></div>
        <DialogTitle className="font-sans text-xl font-bold">Integre sua conta da corretora</DialogTitle>
        <DialogDescription className="font-sans text-sm text-muted-foreground">Para integrar o OperAI à sua conta, informe seu <b className="text-foreground">ID da corretora</b>. Ao integrar, você ganha <b className="text-primary">acesso</b> ao OperAI.</DialogDescription>
        <div className="rounded-lg bg-muted/40 p-3 text-sm">
          <details><summary className="cursor-pointer font-semibold text-primary">Onde achar meu ID na corretora?</summary><img src={idGuide.url} alt="Onde encontrar o ID no seu perfil da corretora" loading="lazy" className="mt-2 w-full rounded-lg border border-border/60" /></details>
        </div>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
          <Input autoFocus inputMode="numeric" placeholder="Ex.: 310559197" value={id} onChange={(e) => setId(e.target.value.replace(/\D/g, '').slice(0, 12))} className="h-12 text-center text-lg tracking-wider" />
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="h-12 w-full text-base font-bold" disabled={busy || clean.length < 5}>{busy ? <><Loader2 className="h-4 w-4 animate-spin" />Verificando...</> : 'Integrar conta'}</Button>
        </form>
        <div className="rounded-xl border border-primary/25 bg-primary/5 p-3">
          <p className="text-sm font-medium text-foreground">Ainda não tem conta na corretora?</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Crie em menos de 1 minuto, de graça, e já libere seu acesso.</p>
          <div className="mt-2.5"><CorretoraSignupButton size="md" /></div>
        </div>
      </>}
      {step === 'success' && <div className="space-y-4 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success"><Gift className="h-7 w-7" /></div>
        <DialogTitle className="font-sans text-2xl font-extrabold">Parabéns! Conta integrada</DialogTitle>
        <DialogDescription className="font-sans text-sm text-muted-foreground">Seu ID foi confirmado e o OperAI está liberado.</DialogDescription>
        <Button className="h-12 w-full text-base font-bold" onClick={() => { close(false); onIntegrated(); }}><CheckCircle2 className="h-4 w-4" />Começar a usar</Button>
      </div>}
      {step === 'notFound' && national && <div className="space-y-4 text-center">
        <DialogTitle className="font-sans text-xl font-bold">Falta criar sua conta na corretora</DialogTitle>
        <DialogDescription className="font-sans text-sm text-muted-foreground">Não encontramos esse ID na base da corretora. O OperAI só consegue se conectar a contas criadas pelo link oficial abaixo — leva menos de 1 minuto.</DialogDescription>
        <div className="space-y-2 text-left">
          <div className="flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-sm text-muted-foreground"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span><b className="text-foreground">Pode ter mais de uma conta:</b> a corretora permite mais de uma conta por pessoa. Basta usar um e-mail e telefone diferentes dos da sua outra conta.</span></div>
          <div className="flex items-start gap-2 rounded-lg bg-muted/40 p-3 text-sm text-muted-foreground"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" /><span><b className="text-foreground">Seu dinheiro continua seu:</b> depósitos e saques funcionam normalmente, como em qualquer conta.</span></div>
        </div>
        <CorretoraSignupButton />
        <Button variant="ghost" className="h-11 w-full" onClick={() => { setStep('form'); setId(''); }}>Já criei, digitar o novo ID</Button>
      </div>}
      {step === 'notFound' && !national && <div className="space-y-4 text-center">
        <DialogTitle className="font-sans text-xl font-bold">Conta não encontrada</DialogTitle>
        <DialogDescription className="font-sans text-sm text-muted-foreground">Não conseguimos confirmar esse ID. Se você já tem conta na corretora, entre com o e-mail e a senha dela para integrar agora.</DialogDescription>
        <Button className="h-12 w-full text-base font-bold" onClick={() => setLoginOpen(true)}>Entrar com e-mail e senha da corretora</Button>
        <CorretoraSignupButton />
        <Button variant="ghost" className="h-11 w-full" onClick={() => { setStep('form'); setId(''); }}>Tentar outro ID</Button>
      </div>}
      <OneWinLoginModal open={loginOpen} onOpenChange={setLoginOpen} onSuccess={() => void onLoginSuccess()} />
    </DialogContent>
  </Dialog>;
}
