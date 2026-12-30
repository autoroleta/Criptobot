/** Entrada com a conta da corretora: usada como alternativa quando a confirmação pelo ID falha. */
export const ONEWIN_LOGIN_ENABLED = true;
import { useState } from 'react';
import { ArrowRight, Check, ChevronDown, Clock, Eye, EyeOff, Fingerprint, Gift, Loader2, LockKeyhole, ShieldCheck, Sparkles, UserPlus, Zap } from 'lucide-react';
import OneWinConnectingAnimation from './OneWinConnectingAnimation';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { AutoRoletaMark } from '@/components/roleta/AutoRoletaLogo';

const SIGNUP_URL = 'https://lkwc.cc/711a707b';

/** Abre o cadastro da corretora numa janela sobre o app (com fallback para nova aba). */
export function openPopup() {
  const w = 440, h = 760;
  const left = window.screenX + (window.outerWidth - w) / 2;
  const top = window.screenY + (window.outerHeight - h) / 2;
  const popup = window.open(SIGNUP_URL, 'corretora-cadastro', `width=${w},height=${h},left=${left},top=${top}`);
  if (!popup) window.open(SIGNUP_URL, '_blank', 'noopener,noreferrer');
}

/** Link discreto para o cadastro da corretora, usado inline no texto. */
export function OneWinLink({ label = 'corretora' }: { label?: string }) {
  return <a href={SIGNUP_URL} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="font-semibold text-primary underline-offset-2 hover:underline">{label}</a>;
}

/**
 * Botão de destaque "Criar conta na corretora" — presente em todas as telas de login.
 * É uma âncora real (abre o link em nova aba) para funcionar de forma confiável no celular.
 */
export function CorretoraSignupButton({ size = 'lg', className }: { size?: 'lg' | 'md'; className?: string }) {
  return (
    <a
      href={SIGNUP_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'group inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-primary to-primary/80 font-bold text-primary-foreground shadow-[0_8px_28px_-10px_hsl(var(--primary)/0.8)] transition-transform hover:scale-[1.01]',
        size === 'lg' ? 'min-h-14 px-5 py-3.5 text-base' : 'min-h-12 px-4 py-3 text-sm',
        className,
      )}
    >
      <UserPlus className="h-5 w-5 shrink-0" />
      <span className="leading-snug">Criar conta na corretora</span>
      <ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
    </a>
  );
}

/** Bloco completo "Passo 1 — criar a conta compatível", com o botão de destaque. */
export function OneWinCreateAccount() {
  const [whyOpen, setWhyOpen] = useState(false);
  return <div className="font-sans">
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-primary/10 via-surface to-surface p-5 ring-1 ring-primary/25 shadow-[0_18px_50px_-24px_hsl(var(--primary)/0.6)] sm:p-7">
      <div className="pointer-events-none absolute -top-20 right-[-10%] h-44 w-44 rounded-full bg-primary/20 blur-3xl" />
      <div className="relative flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-sm font-bold text-primary-foreground shadow-[0_0_16px_hsl(var(--primary)/0.5)]" aria-hidden="true">1</span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold tracking-tight sm:text-xl">Crie sua conta na corretora</h3>
            <span className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary"><ShieldCheck className="h-3 w-3" />Parceira oficial</span>
          </div>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">É rápido, gratuito e necessário para o OperAI operar com segurança na sua conta.</p>
        </div>
      </div>
      {/* Era uma grade de tres cartoes com "check": ocupavam uma faixa inteira
          da tela e pareciam opcoes clicaveis, quando sao so uma instrucao. */}
      <p className="relative mt-4 flex items-start gap-2.5 text-sm leading-relaxed text-foreground">
        <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" strokeWidth={2.5} />
        <span>Use um e-mail e um telefone que você ainda não tenha usado na corretora.</span>
      </p>
      <div className="relative mt-5">
        <CorretoraSignupButton />
        <p className="mt-3 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-center text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />Menos de 1 minuto</span>
          <span aria-hidden="true">·</span>
          <span>100% gratuito</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5" />Link oficial seguro</span>
        </p>
      </div>
    </div>
    <div className="mt-3 rounded-xl px-1">
      <button type="button" aria-expanded={whyOpen} onClick={() => setWhyOpen(v => !v)} className="flex min-h-11 w-full items-center justify-between gap-2 text-sm text-muted-foreground hover:text-foreground">Já tenho uma conta antiga, posso usar?<ChevronDown className={`h-4 w-4 transition-transform ${whyOpen ? 'rotate-180' : ''}`} /></button>
      {whyOpen && <p className="pb-2 text-sm leading-relaxed text-muted-foreground">Contas antigas ou criadas por outro endereço podem não ser reconhecidas pelo OperAI. Para a conexão funcionar, crie uma conta nova pelo botão acima, usando um e-mail e um telefone diferentes.</p>}
    </div>
  </div>;
}

/** Nota de segurança curta exibida acima do formulário de login. */
export function OneWinSignupNote() {
  return <div className="space-y-3 rounded-xl border border-border/60 bg-card/70 p-4 text-sm leading-relaxed">
    <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 shrink-0 text-success" /><p className="font-semibold text-foreground">Primeiro acesso? Crie sua conta na corretora.</p></div>
    <ul className="space-y-1.5 text-muted-foreground">
      <li className="flex gap-2"><span className="text-primary">•</span>Cadastre-se sempre pelo botão abaixo para que o login funcione.</li>
      <li className="flex gap-2"><span className="text-primary">•</span>Use <span className="font-medium text-foreground">e-mail</span> no cadastro. Contas só com telefone não conectam.</li>
      <li className="flex gap-2"><span className="text-primary">•</span>Já tem conta antiga? Crie uma nova com <span className="font-medium text-foreground">e-mail e telefone novos</span>.</li>
    </ul>
    <CorretoraSignupButton size="md" />
  </div>;
}
type View = 'choose' | 'login' | 'signup';

const errors: Record<string, string> = {
  invalid_credentials: 'Confira o e-mail e a senha da sua conta na corretora.',
  login_failed: 'A corretora não aceitou esse e-mail e senha.',
  login_unconfirmed: 'A corretora não confirmou o login. Tente de novo.',
  balance_unconfirmed: 'A corretora confirmou o login, mas não mostrou o saldo. Tente de novo.',
  account_linked_elsewhere: 'Essa conta já está ligada a outro acesso do OperAI.',
  too_many_attempts: 'Muitas tentativas. Aguarde 15 minutos e tente de novo.',
  login_service_unavailable: 'A conexão com a corretora está indisponível agora. Tente em instantes.',
};

export function OneWinLoginModal(props: { open: boolean; onOpenChange: (open: boolean) => void; onSuccess?: () => void }) {
  return ONEWIN_LOGIN_ENABLED ? <OneWinLoginModalInner {...props} /> : null;
}

function OneWinLoginModalInner({ open, onOpenChange, onSuccess }: { open: boolean; onOpenChange: (open: boolean) => void; onSuccess?: () => void }) {
  const [view, setView] = useState<View>('choose');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation(); // modal is portaled inside the page's own form
    setBusy(true); setError(''); setStatus('Conectando à corretora…');
    try {
      let { data, error: fnError } = await supabase.functions.invoke('operai-1win-login', { body: { email, password } });
      setPassword('');
      const deadline = Date.now() + 5 * 60_000;
      while (!fnError && data?.pending && Date.now() < deadline) {
        setStatus('A corretora está confirmando seu login…');
        await new Promise(r => setTimeout(r, 2500));
        ({ data, error: fnError } = await supabase.functions.invoke('operai-1win-login', { body: { action: 'poll', jobId: data.jobId, email: data.email, expiry: data.expiry, signature: data.signature } }));
      }
      if (fnError) {
        const body = await (fnError as { context?: Response }).context?.json?.().catch(() => null);
        throw new Error(body?.error ?? 'login_failed');
      }
      if (!data?.tokenHash) throw new Error(data?.error ?? 'login_unconfirmed');
      setStatus('Login confirmado. Entrando no OperAI…');
      const { error: otpError } = await supabase.auth.verifyOtp({ token_hash: data.tokenHash, type: 'magiclink' });
      if (otpError) throw new Error('login_unconfirmed');
      onOpenChange(false);
      onSuccess?.();
    } catch (err) {
      const code = err instanceof Error ? err.message : 'login_failed';
      setError(errors[code] ?? 'Não foi possível entrar agora. Tente de novo.');
    } finally { setBusy(false); setStatus(''); }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!busy) { onOpenChange(next); if (!next) setView('choose'); } }}>
      <DialogContent className="roleta-theme max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] max-w-md overflow-y-auto overflow-x-hidden rounded-3xl border-border/50 bg-background p-0 text-foreground shadow-[0_30px_80px_-30px_hsl(var(--primary)/0.4)]">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-48 w-72 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
        <div className="relative space-y-5 p-6 sm:p-7">
        <DialogHeader className="items-center text-center">
          <div className="relative mb-1">
            <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/50 bg-surface shadow-[0_0_28px_-6px_hsl(var(--primary)/0.6)]"><AutoRoletaMark className="h-9 w-9" /></div>
            <span className="absolute -bottom-1.5 -right-1.5 flex h-7 w-7 items-center justify-center rounded-full border border-success/60 bg-background"><ShieldCheck className="h-4 w-4 text-success" /></span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-primary"><LockKeyhole className="h-3 w-3" />Conexão segura · Corretora parceira</span>
          <DialogTitle className="font-display text-2xl">Conecte sua conta na corretora</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed">Faça o login da sua conta na corretora para o OperAI operar e acompanhar seu saldo em tempo real.</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 rounded-xl border border-success/40 bg-success/10 p-3">
          <Gift className="h-6 w-6 shrink-0 text-success" />
          <p className="text-sm leading-snug"><span className="font-bold text-success">Conecte e libere seu acesso.</span> <span className="text-muted-foreground">Ative e comece a operar agora mesmo.</span></p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          <div className="rounded-lg border border-border/60 bg-card/60 p-2.5"><LockKeyhole className="mx-auto mb-1 h-4 w-4 text-primary" />Protegido</div>
          <div className="rounded-lg border border-border/60 bg-card/60 p-2.5"><Fingerprint className="mx-auto mb-1 h-4 w-4 text-primary" />Senha não salva</div>
          <div className="rounded-lg border border-border/60 bg-card/60 p-2.5"><Zap className="mx-auto mb-1 h-4 w-4 text-primary" />Saldo real</div>
        </div>

        {view === 'choose' && <div className="space-y-4">
          <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
            <p className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="h-4 w-4 text-primary" />Ainda não tem conta na corretora?</p>
            <p className="mt-1 text-sm text-muted-foreground">Crie em menos de 1 minuto, de graça, e já libere seu acesso ao OperAI.</p>
            <div className="mt-3"><CorretoraSignupButton /></div>
          </div>
          <div className="flex items-center gap-3 text-xs font-medium uppercase tracking-wide text-muted-foreground"><span className="h-px flex-1 bg-border/60" />já tenho conta<span className="h-px flex-1 bg-border/60" /></div>
          <Button variant="outline" className="h-12 w-full border-primary/40 text-base font-semibold text-primary hover:bg-primary/10 hover:text-primary" onClick={() => setView('login')}><LockKeyhole />Entrar com e-mail e senha</Button>
        </div>}

        {view === 'login' && <form className="space-y-4" onSubmit={submit}>
          <OneWinSignupNote />
          <div className="space-y-1.5"><Label htmlFor="onewin-email">E-mail da corretora</Label>
            <Input id="onewin-email" type="email" autoComplete="username" placeholder="seuemail@exemplo.com" value={email} onChange={e => setEmail(e.target.value)} disabled={busy} required /></div>
          <div className="space-y-1.5"><Label htmlFor="onewin-password">Senha da corretora</Label>
            <div className="relative"><Input id="onewin-password" type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="Sua senha" value={password} onChange={e => setPassword(e.target.value)} disabled={busy} required className="pr-10" />
              <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground" onClick={() => setShow(v => !v)} aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
          {busy ? <OneWinConnectingAnimation /> : status && <p className="text-sm text-primary">{status}</p>}
          {error && <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-2.5 text-sm text-destructive">{error}</p>}
          <Button className="h-12 w-full text-base font-bold shadow-[0_8px_24px_-10px_hsl(var(--primary)/0.7)]" type="submit" disabled={busy}>{busy ? <Loader2 className="animate-spin" /> : <LockKeyhole />}Entrar</Button>
          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground"><ShieldCheck className="h-3.5 w-3.5 text-success" />Sua senha vai direto para a corretora e não fica salva no OperAI.</p>
          <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={() => setView('choose')}>Voltar</Button>
        </form>}

        {view === 'signup' && <div className="space-y-3">
          <div className="rounded-xl border border-border/60 bg-card/60 p-4 text-center text-sm text-muted-foreground">O cadastro da corretora abre numa janela sobre o OperAI. Depois de criar a conta, volte aqui e entre com seu e-mail e senha.</div>
          <CorretoraSignupButton />
          <Button className="w-full" variant="ghost" onClick={() => setView('login')}>Já criei minha conta, entrar</Button>
        </div>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
