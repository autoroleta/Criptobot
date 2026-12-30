import { PasswordInput } from '@/components/ui/password-input';
import { useState } from 'react';
import { Loader2, KeyRound, MessageCircle, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { NETWORK_MESSAGE, sendWhatsappOtp, verifyWhatsappOtp } from '@/lib/whatsappOtp';

type Channel = 'whatsapp' | 'email';
type Field = 'email' | 'code' | 'password';

export function ForgotPasswordModal({ open, onOpenChange, initialEmail = '' }: { open: boolean; onOpenChange: (open: boolean) => void; initialEmail?: string }) {
  const [channel, setChannel] = useState<Channel>('whatsapp');
  const [email, setEmail] = useState(initialEmail);
  const [sentTo, setSentTo] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState<{ field: Field; message: string }>();
  const address = email.trim().toLowerCase();
  const valid = /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address);
  const fail = (field: Field, message = 'Não foi possível concluir. Tente novamente.') => {
    setError({ field, message });
    requestAnimationFrame(() => document.getElementById(`reset-${field}`)?.focus());
  };
  const feedback = (field: Field) => error?.field === field && <p id="reset-error" role="alert" className="text-sm text-destructive">{error.message}</p>;
  const change = (next: Channel) => { setChannel(next); setSentTo(''); setCode(''); setError(undefined); };
  const request = async () => {
    if (busy) return;
    if (!valid) return fail('email', 'Digite o e-mail da sua conta, como nome@dominio.com.');
    const field = sentTo ? 'code' : 'email';
    setBusy('Enviando código…'); setError(undefined);
    try {
      if (channel === 'whatsapp') {
        const r = await sendWhatsappOtp('recovery', address);
        if (!r.ok) return fail(field, r.message);
        if (r.status === 'no_phone') { change('email'); return fail('email', 'Esta conta não tem WhatsApp cadastrado. Envie o código por e-mail.'); }
        setSentTo(r.phone ? `WhatsApp ${r.phone}` : 'WhatsApp cadastrado');
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(address, { redirectTo: `${window.location.origin}/autoroleta` });
        if (error) return fail(field, /rate|seconds/i.test(error.message) ? 'Aguarde um minuto antes de pedir outro código.' : 'Não foi possível enviar o código. Tente novamente.');
        setSentTo(`e-mail ${address}`);
      }
      setCode('');
      if (sentTo) toast.success('Novo código solicitado. Use o mais recente.');
    } catch { fail(field, NETWORK_MESSAGE); } finally { setBusy(''); }
  };
  const confirm = async () => {
    if (busy) return;
    if (code.length !== 6) return fail('code', 'Digite os 6 dígitos do código.');
    if (password.length < 6) return fail('password', 'A nova senha precisa ter pelo menos 6 caracteres.');
    setBusy('Trocando senha…'); setError(undefined);
    try {
      const r = await verifyWhatsappOtp('recovery', address, code, password);
      if (!r.ok || !r.email) return fail(r.code === 'weak_password' ? 'password' : 'code', r.message);
      setBusy('Senha alterada. Entrando…');
      const result = await supabase.auth.signInWithPassword({ email: r.email, password }).catch(() => null);
      toast.success(result && !result.error ? 'Senha alterada. Você já entrou na OperAI.' : 'Senha alterada. Entre com a nova senha.');
      setPassword(''); setCode(''); onOpenChange(false);
    } catch { fail('code', NETWORK_MESSAGE); } finally { setBusy(''); }
  };

  return (
    <Dialog open={open} onOpenChange={value => !busy && onOpenChange(value)}>
      <DialogContent className="roleta-theme max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] max-w-sm overflow-y-auto bg-card text-foreground">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display"><KeyRound className="h-5 w-5 text-primary" />Recuperar senha</DialogTitle>
          <DialogDescription className="break-all">{!sentTo ? 'Escolha onde receber o código de 6 dígitos.' : `Se houver uma conta, o código chegará no ${sentTo}.${channel === 'email' ? ' Confira também a pasta de spam.' : ''}`}</DialogDescription>
        </DialogHeader>
        <form noValidate className="min-w-0 space-y-3" onSubmit={e => { e.preventDefault(); void (sentTo ? confirm() : request()); }}>
          {!sentTo ? <>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" className="h-11 px-2" disabled={!!busy} aria-pressed={channel === 'whatsapp'} variant={channel === 'whatsapp' ? 'default' : 'outline'} onClick={() => change('whatsapp')}><MessageCircle />WhatsApp</Button>
              <Button type="button" className="h-11 px-2" disabled={!!busy} aria-pressed={channel === 'email'} variant={channel === 'email' ? 'default' : 'outline'} onClick={() => change('email')}><Mail />E-mail</Button>
            </div>
            <Label htmlFor="reset-email" className="block">E-mail da conta</Label>
            <Input id="reset-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} className="h-11 text-base" value={email} readOnly={!!busy} aria-invalid={!!error} aria-describedby={error ? 'reset-error' : undefined} onChange={e => { setEmail(e.target.value); setError(undefined); }} />
            {feedback('email')}
          </> : <>
            <Label htmlFor="reset-code" className="block text-center">Código de 6 dígitos</Label>
            <div className="flex justify-center">
              <InputOTP id="reset-code" maxLength={6} value={code} disabled={!!busy} onChange={v => { setCode(v.replace(/\D/g, '')); if (error?.field === 'code') setError(undefined); }} autoFocus inputMode="numeric" autoComplete="one-time-code">
                <InputOTPGroup>{[0,1,2,3,4,5].map(i => <InputOTPSlot key={i} index={i} className="h-12 w-[min(12vw,44px)] border-primary/60 bg-background text-lg font-semibold" />)}</InputOTPGroup>
              </InputOTP>
            </div>
            {feedback('code')}
            <Label htmlFor="reset-password" className="block">Nova senha</Label>
            <PasswordInput id="reset-password" className="h-11 text-base" autoComplete="new-password" autoCapitalize="none" spellCheck={false} value={password} readOnly={!!busy} maxLength={128} onChange={e => { setPassword(e.target.value); if (error?.field === 'password') setError(undefined); }} />
            {error?.field === 'password' ? feedback('password') : <p className="text-xs text-muted-foreground">Use pelo menos 6 caracteres.</p>}
          </>}
          <Button type="submit" className="h-11 w-full" disabled={!!busy}>{busy && <Loader2 className="animate-spin" />}{busy || (sentTo ? 'Trocar senha' : 'Enviar código')}</Button>
          {sentTo && <>
            <Button type="button" variant="ghost" className="h-11 w-full" disabled={!!busy} onClick={() => void request()}>Reenviar código</Button>
            <Button type="button" variant="link" className="h-11 w-full" disabled={!!busy} onClick={() => change(channel)}>Corrigir e-mail ou mudar envio</Button>
          </>}
        </form>
      </DialogContent>
    </Dialog>
  );
}
