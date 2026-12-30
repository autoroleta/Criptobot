import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAdmin } from '@/hooks/useAdmin';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PasswordInput } from '@/components/ui/password-input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { SpaFooter } from '@/components/SpaFooter';
import { Shield, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { AutoRoletaLogo } from '@/components/roleta/AutoRoletaLogo';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [creating, setCreating] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });
  const { signIn, isAdmin, isLoading, user, authError, retryAdminCheck } = useAdmin();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { toast } = useToast();
  const nextParam = searchParams.get('next');
  const nextPath = nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : '/admin';
  useEffect(() => {
    if (!isLoading && user && isAdmin && !busy) navigate(nextPath, { replace: true });
  }, [isLoading, user, isAdmin, navigate, nextPath, busy]);

  const address = email.trim().toLowerCase();
  const issue = (create: boolean) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) ? 'Informe um e-mail válido.' : create && address !== 'datacompy71@gmail.com' ? 'Use o e-mail autorizado para criar o acesso administrativo.' : '';
  const passIssue = password.length < 6 ? 'Digite a senha com pelo menos 6 caracteres.' : '';
  const emailError = touched.email && issue(creating);
  const passwordError = touched.password && passIssue;
  const submit = async (create: boolean) => {
    if (busy) return;
    setError(''); setNotice(''); setCreating(create); setTouched({ email: true, password: true });
    if (issue(create) || passIssue) {
      document.getElementById(issue(create) ? 'admin-email' : 'admin-password')?.focus();
      return;
    }
    setBusy(create ? 'Criando acesso…' : 'Entrando…');
    try {
      if (!create) {
        const { error } = await signIn(address, password);
        if (error) throw error;
        setPassword(''); setTouched({ email: false, password: false });
        return;
      }
      const { data, error } = await supabase.auth.signUp({ email: address, password, options: { emailRedirectTo: `${window.location.origin}/admin/login` } });
      if (error) throw error;
      if (!data.session) {
        setNotice('Abra o link de confirmação no seu e-mail e volte para entrar. Se não o encontrar, confira o spam.');
        setCreating(false); setPassword(''); setTouched({ email: false, password: false });
        return;
      }
      const { data: activated, error: activationError } = await supabase.functions.invoke('bootstrap-admin');
      if (activationError || (activated?.ok !== true && activated?.already_active !== true)) {
        setError('Não foi possível ativar o acesso de administrador. Fale com o suporte.'); return;
      }
      toast({ title: 'Acesso restaurado', description: 'Sua conta administradora foi criada.' });
      window.location.assign(nextPath);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (/invalid login|invalid credentials/i.test(message)) setError('E-mail ou senha incorretos. Confira os dados e tente novamente.');
      else if (/not confirmed/i.test(message)) setError('Confirme o e-mail pelo link recebido antes de entrar.');
      else if (/already registered/i.test(message)) setError('Este e-mail já tem acesso cadastrado. Use Entrar.');
      else if (/rate limit/i.test(message)) setError('Muitas tentativas. Aguarde alguns minutos e tente novamente.');
      else if (/password/i.test(message)) setError('Senha não aceita. Escolha uma senha mais forte.');
      else setError('Não foi possível concluir agora. Verifique sua conexão e tente novamente.');
    } finally { setBusy(''); }
  };

  if (isLoading) return <div className="min-h-screen flex items-center justify-center gap-2 bg-background" role="status"><Loader2 className="h-8 w-8 animate-spin text-primary" />Verificando acesso…</div>;
  if (authError) return <div className="roleta-theme min-h-screen flex flex-col items-center justify-center gap-4 bg-background px-4 text-center text-foreground"><p className="max-w-md text-sm text-muted-foreground">{authError}</p><Button onClick={retryAdminCheck}>Tentar novamente</Button></div>;

  return (
    <div className="roleta-theme min-h-screen flex flex-col bg-background p-4">
      <div className="flex-1 flex items-center justify-center">
        <Card className="w-full max-w-md glass-card border-primary/30">
          <CardHeader className="text-center">
            <div className="mb-4 flex justify-center"><AutoRoletaLogo /></div>
            <CardTitle className="flex items-center justify-center gap-2 text-2xl font-bold text-foreground"><Shield className="h-6 w-6 text-primary" /> Administração</CardTitle>
            <CardDescription>Use o e-mail da sua conta de administrador.</CardDescription>
          </CardHeader>
          <CardContent>
            <form noValidate onSubmit={e => { e.preventDefault(); void submit(false); }} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="admin-email">E-mail</Label>
                <Input id="admin-email" type="email" name="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} value={email} required readOnly={!!busy} className="h-11 text-base" aria-invalid={!!emailError} aria-describedby={emailError ? 'admin-email-error' : undefined} onBlur={() => setTouched(t => ({ ...t, email: true }))} onChange={e => { setEmail(e.target.value); setError(''); setCreating(false); setNotice(''); }} />
                {emailError && <p id="admin-email-error" className="text-sm text-destructive" role="alert">{emailError}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="admin-password">Senha</Label>
                <PasswordInput id="admin-password" name="password" autoComplete="current-password" autoCapitalize="none" spellCheck={false} value={password} required minLength={6} readOnly={!!busy} className="h-11 text-base" aria-invalid={!!passwordError} aria-describedby="admin-pass-tip" onBlur={() => setTouched(t => ({ ...t, password: true }))} onChange={e => { setPassword(e.target.value); setError(''); }} />
                <p id="admin-pass-tip" className={passwordError || error ? 'text-sm text-destructive' : 'text-xs text-muted-foreground'} aria-live="polite">{passwordError || error || 'Mínimo de 6 caracteres.'}</p>
              </div>
              {notice && <p role="status" className="text-sm text-foreground">{notice}</p>}
              {user && !isAdmin && !busy && <p role="alert" className="text-sm text-destructive">A conta conectada não tem acesso ao painel. Entre com uma conta autorizada ou fale com o suporte.</p>}
              <Button type="submit" className="h-11 w-full" disabled={!!busy}>{busy && !creating ? <><Loader2 className="animate-spin" />{busy}</> : 'Entrar'}</Button>
              <Button type="button" variant="outline" className="h-11 w-full" onClick={() => void submit(true)} disabled={!!busy}>{busy && creating ? <><Loader2 className="animate-spin" />{busy}</> : 'Criar meu acesso'}</Button>
            </form>
            <p className="mt-5 text-center text-xs text-muted-foreground"><Link to="/termos" className="underline underline-offset-2 hover:text-foreground">Termos</Link><span aria-hidden="true"> · </span><Link to="/privacidade" className="underline underline-offset-2 hover:text-foreground">Privacidade</Link></p>
          </CardContent>
        </Card>
      </div>
      <SpaFooter variant="default" compact />
    </div>
  );
}
