import { useEffect, useRef, useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { changePendingPhone, NETWORK_MESSAGE, sendWhatsappOtp, verifyWhatsappOtp } from '@/lib/whatsappOtp';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { normalizeBrPhoneDigits } from './AutoRoletaRegisterModal';

type Props = { open: boolean; onOpenChange: (open: boolean) => void; email: string; password?: string; autoSend?: boolean; onConfirmed?: () => void };
type Step = 'choose' | 'code' | 'fix';

export function ConfirmAccountModal({ open, onOpenChange, email, password, autoSend, onConfirmed }: Props) {
  const [step, setStep] = useState<Step>('choose');
  const [code, setCode] = useState('');
  const [phone, setPhone] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [fixPassword, setFixPassword] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const started = useRef(false);
  const move = (s: Step) => { setStep(s); setError(''); };
  const fail = (message = 'Tente novamente em instantes.', id?: string) => {
    setError(message);
    if (id) requestAnimationFrame(() => document.getElementById(id)?.focus());
  };
  const finish = (message: string) => { toast.success(message); onOpenChange(false); onConfirmed?.(); };
  const run = async (label: string, action: () => Promise<void>) => {
    if (busy) return;
    setBusy(label); setError('');
    try { await action(); } catch { fail(NETWORK_MESSAGE); } finally { setBusy(''); }
  };
  const send = async () => {
    const r = await sendWhatsappOtp('signup', email);
    if (!r.ok) return fail(r.message);
    if (r.status === 'already_confirmed') return finish('Conta já confirmada. Entre com sua senha.');
    if (r.status === 'no_phone') return fail('Não encontramos um WhatsApp nesta conta. Confira o número ou fale com o suporte.');
    setPhone(r.phone ?? ''); setCode(''); move('code');
    toast.success('Código enviado pelo WhatsApp.');
  };
  useEffect(() => {
    if (!open) {
      started.current = false; setStep('choose'); setCode(''); setPhone(''); setNewPhone(''); setFixPassword(''); setError('');
    } else if (autoSend && !started.current) {
      started.current = true;
      void run('Enviando código…', send);
    }
    // Um único envio automático por abertura, inclusive em StrictMode.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, autoSend]);
  const save = async () => {
    if (newPhone.length < 10) return fail('Digite o WhatsApp com DDD.', 'fix-phone');
    if (!password && !fixPassword) return fail('Digite a senha do cadastro.', 'fix-pass');
    const r = await changePendingPhone(email, password || fixPassword, newPhone);
    if (!r.ok) return fail(r.message, r.code === 'wrong_password' ? 'fix-pass' : 'fix-phone');
    if (r.status === 'already_confirmed') return finish('Conta já confirmada. Entre com sua senha.');
    setCode(''); setPhone(''); move('choose'); setBusy('Enviando código…');
    await send();
  };
  const confirm = async () => {
    if (code.length !== 6) return fail('Digite os 6 dígitos do código.', 'signup-code');
    const r = await verifyWhatsappOtp('signup', email, code);
    if (!r.ok) return fail(r.message, 'signup-code');
    const pass = password || fixPassword;
    if (pass) {
      setBusy('Conta confirmada. Entrando…');
      const result = await supabase.auth.signInWithPassword({ email, password: pass }).catch(() => null);
      if (result && !result.error) return finish('Conta confirmada. Bem-vindo ao CripToBot!');
    }
    finish('Conta confirmada! Entre com sua senha.');
  };
  const feedback = error && <p id="confirm-error" role="alert" className="text-sm text-destructive">{error}</p>;
  return (
    <Dialog open={open} onOpenChange={v => !busy && onOpenChange(v)}>
      <DialogContent className="roleta-theme max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] max-w-sm overflow-y-auto bg-card text-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display"><ShieldCheck className="h-5 w-5 text-primary" />Confirmar conta</DialogTitle>
          <DialogDescription>Etapa 2 de 2 · {step === 'fix' ? 'Informe o novo número para receber o código.' : step === 'choose' ? 'Para ativar sua conta, confirme o código do WhatsApp.' : `Digite os 6 dígitos enviados para ${phone || 'seu WhatsApp'}.`}</DialogDescription>
        </DialogHeader>
        <form className="min-w-0 space-y-3" onSubmit={e => { e.preventDefault(); if (step === 'fix') void run('Salvando…', save); else if (step === 'code') void run('Confirmando…', confirm); else void run('Enviando código…', send); }}>
          {step === 'fix' && <>
            <Label htmlFor="fix-phone">WhatsApp com DDD</Label>
            <Input id="fix-phone" type="tel" inputMode="tel" autoComplete="tel" className="h-11 text-base" autoFocus readOnly={!!busy} value={newPhone} onChange={e => { setNewPhone(normalizeBrPhoneDigits(e.target.value)); setError(''); }} />
            {!password && <><Label htmlFor="fix-pass">Senha do cadastro</Label><PasswordInput id="fix-pass" className="h-11 text-base" autoComplete="current-password" readOnly={!!busy} value={fixPassword} onChange={e => { setFixPassword(e.target.value); setError(''); }} /></>}
          </>}
          {step === 'code' && <div className="flex justify-center">
            <InputOTP id="signup-code" aria-label="Código de 6 dígitos" aria-describedby={error ? 'confirm-error' : undefined} maxLength={6} value={code} disabled={!!busy} onChange={v => { setCode(v.replace(/\D/g, '')); setError(''); }} autoFocus inputMode="numeric" autoComplete="one-time-code">
              <InputOTPGroup>{[0,1,2,3,4,5].map(i => <InputOTPSlot key={i} index={i} className="h-12 w-[min(12vw,44px)] border-primary/60 bg-background text-lg font-semibold" />)}</InputOTPGroup>
            </InputOTP>
          </div>}
          {feedback}
          <Button type="submit" className="h-11 w-full" disabled={!!busy}>{busy && <Loader2 className="animate-spin" />}{busy || (step === 'code' ? 'Confirmar conta' : step === 'fix' ? 'Salvar e enviar código' : 'Receber código')}</Button>
          {step === 'code' && <Button type="button" variant="ghost" className="h-11 w-full" disabled={!!busy} onClick={() => void run('Reenviando…', send)}>Reenviar código</Button>}
          {step === 'choose' && !busy && <Button type="button" variant="outline" className="h-11 w-full" onClick={() => move('code')}>Já tenho o código</Button>}
          <Button type="button" variant="link" className="h-11 w-full" disabled={!!busy} onClick={() => move(step === 'fix' ? phone || code ? 'code' : 'choose' : 'fix')}>{step === 'fix' ? 'Voltar' : 'Corrigir meu WhatsApp'}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
