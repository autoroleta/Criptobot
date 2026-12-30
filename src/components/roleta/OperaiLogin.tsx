import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Loader2, LockKeyhole, UserPlus } from 'lucide-react';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { NETWORK_MESSAGE, registerWithWhatsapp } from '@/lib/whatsappOtp';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Label } from '@/components/ui/label';
import { CriptoBotMark } from '@/components/brand/CriptoBotLogo';
import { AutoRoletaRegisterModal, type AutoRoletaRegistration } from './AutoRoletaRegisterModal';
import { ConfirmAccountModal } from './ConfirmAccountModal';
import { ForgotPasswordModal } from './ForgotPasswordModal';

type Props = { compact?: boolean; brokerId?: string; openBroker?: () => void; onRegistered?: () => void };
type Pending = { email: string; password: string; autoSend: boolean };

export function OperaiLogin({ compact, brokerId, openBroker, onRegistered }: Props) {
  const [registerOpen, setRegisterOpen] = useState(() => new URLSearchParams(window.location.search).get('login') !== '1');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [pending, setPending] = useState<Pending>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [touched, setTouched] = useState({ email: false, password: false });
  const id = compact ? 'compact' : 'autoroleta';
  const focus = (field: string) => requestAnimationFrame(() => document.getElementById(`${id}-${field}`)?.focus());
  const address = email.trim();
  const emailIssue = !address ? 'Digite o e-mail da sua conta.' : !z.string().email().safeParse(address).success ? 'Confira o e-mail. Exemplo: nome@dominio.com.' : !compact && address.length > 254 ? 'Use até 254 caracteres.' : '';
  const passwordIssue = !password ? 'Digite sua senha.' : password.length < 6 ? 'A senha tem pelo menos 6 caracteres.' : !compact && password.length > 128 ? 'Use até 128 caracteres.' : '';
  const emailError = touched.email && emailIssue;
  const passwordError = touched.password && passwordIssue;

  const showConfirmation = (target: string, pass: string, autoSend: boolean) => {
    const normalized = target.trim().toLowerCase();
    setPending({ email: normalized, password: pass, autoSend });
    setEmail(normalized);
    setPassword('');
    setTouched({ email: false, password: false });
    setError('');
    setConfirmOpen(true);
  };
  const register = async ({ name, phone, email, password }: AutoRoletaRegistration) => {
    const result = await registerWithWhatsapp({ name, phone, email, password });
    if (result.ok) {
      onRegistered?.();
      setRegisterOpen(false);
      showConfirmation(email, password, true);
    }
    return result;
  };
  const signIn = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setTouched({ email: true, password: true });
    if (emailIssue || passwordIssue) { focus(emailIssue ? 'email' : 'password'); return; }
    setBusy(true);
    setError('');
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: address, password });
      if (!error) { setPassword(''); setTouched({ email: false, password: false }); return; }
      if (error.code === 'email_not_confirmed' || /not confirmed/i.test(error.message)) {
        showConfirmation(address, password, !!compact);
      } else if (error.status === 429) {
        setError('Muitas tentativas. Aguarde alguns minutos antes de entrar novamente.');
      } else if (error.code === 'invalid_credentials' || /invalid login credentials/i.test(error.message)) {
        setError('E-mail ou senha incorretos. Confira os dados ou use “Esqueci minha senha”.');
        focus('password');
      } else {
        setError(/fetch|network/i.test(error.message) ? NETWORK_MESSAGE : 'Não foi possível entrar agora. Tente novamente em instantes.');
      }
    } catch { setError(NETWORK_MESSAGE); }
    finally { setBusy(false); }
  };

  return (
    <div className="roleta-theme flex min-h-[100svh] items-center justify-center bg-background px-4 py-8 text-foreground">
      <form noValidate className="w-full max-w-sm space-y-4" onSubmit={signIn} aria-busy={busy}>
        <div className="space-y-2 text-center">
          <div className="flex justify-center"><CriptoBotMark size={56} /></div>
          <h1 className="font-display text-xl font-bold">{compact ? 'CripToBot' : 'Entrar no CripToBot'}</h1>
          <p className="text-sm text-muted-foreground">{compact ? 'Entre para acessar sua visão compacta.' : 'Use o e-mail e a senha da sua conta CripToBot.'}</p>
        </div>
        {pending && <Button type="button" disabled={busy} className="h-11 w-full" onClick={() => setConfirmOpen(true)}>Confirmar pelo WhatsApp</Button>}
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-email`}>E-mail</Label>
          <Input id={`${id}-email`} name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required readOnly={busy} className="h-11 text-base aria-[invalid=true]:border-destructive" value={email}
            aria-invalid={!!emailError} aria-describedby={emailError ? 'login-email-error' : undefined}
            onBlur={() => setTouched(t => ({ ...t, email: true }))}
            onChange={e => { setEmail(e.target.value); setPending(undefined); setError(''); }} />
          {emailError && <p role="alert" id="login-email-error" className="text-sm text-destructive">{emailError}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${id}-password`}>Senha</Label>
          <PasswordInput id={`${id}-password`} name="password" autoComplete="current-password" autoCapitalize="none" spellCheck={false} required readOnly={busy} className="h-11 text-base aria-[invalid=true]:border-destructive" value={password}
            aria-invalid={!!passwordError} aria-describedby={passwordError || error ? 'login-password-error' : undefined}
            onBlur={() => setTouched(t => ({ ...t, password: true }))}
            onChange={e => { setPassword(e.target.value); setError(''); }} />
          {(passwordError || error) && <p role="alert" id="login-password-error" className="text-sm text-destructive">{passwordError || error}</p>}
          <button type="button" disabled={busy} className="block min-h-11 w-full text-right text-sm text-primary underline underline-offset-2" onClick={() => setForgotOpen(true)}>Esqueci minha senha</button>
        </div>
        <Button type="submit" className="h-12 w-full font-bold" style={{ background: 'linear-gradient(180deg,#27ec9b,#12bd80)', color: '#04140c' }} disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <LockKeyhole />}{busy ? 'Entrando…' : 'Entrar'}</Button>
        <Button type="button" disabled={busy} variant="outline" className="h-11 w-full" onClick={() => setRegisterOpen(true)}><UserPlus />Criar conta</Button>
        {openBroker && <>
          <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" />ou<span className="h-px flex-1 bg-border" /></div>
          <Button type="button" variant="outline" className="h-11 w-full" onClick={openBroker}><ExternalLink />Criar conta na corretora</Button>
          <p className="text-center text-xs text-muted-foreground">Para usar o modo Real, sua conta na 1win precisa ser criada por este link.</p>
        </>}
        <p className="text-center text-xs text-muted-foreground"><Link to="/termos" className="underline underline-offset-2 hover:text-foreground">Termos</Link><span aria-hidden="true"> · </span><Link to="/privacidade" className="underline underline-offset-2 hover:text-foreground">Privacidade</Link></p>
      </form>
      <AutoRoletaRegisterModal open={registerOpen} onOpenChange={setRegisterOpen} onRegister={register} initialEmail={email} prefillOnewinId={brokerId}
        onLogin={value => {
          if (value && value !== address) { setEmail(value); setPending(undefined); setPassword(''); }
          setError(''); setTouched({ email: false, password: false });
          focus(value || address ? 'password' : 'email');
        }} />
      {pending && <ConfirmAccountModal open={confirmOpen} email={pending.email} password={pending.password || password} autoSend={pending.autoSend}
        onOpenChange={open => { setConfirmOpen(open); if (!open) setPending(p => p && ({ ...p, password: '', autoSend: false })); }}
        onConfirmed={() => setPending(undefined)} />}
      {forgotOpen && <ForgotPasswordModal open onOpenChange={setForgotOpen} initialEmail={address} />}
    </div>
  );
}
