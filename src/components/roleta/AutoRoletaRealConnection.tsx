import { Eye, EyeOff } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import OneWinConnectingAnimation from './OneWinConnectingAnimation';
import { OneWinCreateAccount, CorretoraSignupButton } from './OneWinLoginModal';
import { useOnewinIdVerified } from '@/hooks/useOnewinIdVerified';
import { AlertTriangle, ChevronDown, LockKeyhole, LogOut, Mail, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatBRL } from '@/lib/automatoFormat';
import { DetailList, StatusBadge } from './dashboard/OperaiDashboard';
import { RealConsentPanel } from './RealConsentPanel';
import { RECOVERY_MESSAGES, liveAtAfter, statusAfter, verifyExistingConnection } from '@/lib/oneWinConnectionRecovery';

const LOGIN_MESSAGES: Record<string, string> = {
        login_failed: 'O login na corretora não foi confirmado. Isso nem sempre significa senha errada: confira seus dados e, se estiverem certos, tente de novo em alguns minutos.',
        login_unconfirmed: 'A corretora não confirmou a sessão. Isso nem sempre significa senha errada: tente de novo em alguns minutos ou confira na corretora se há alguma verificação pendente.',
        login_timeout: 'O login na corretora continua em andamento. Aguarde antes de tentar novamente.',
        login_service_unavailable: 'O serviço de login da corretora não respondeu. Tente novamente mais tarde.',
        balance_service_unavailable: 'Login confirmado, mas o serviço de saldo não respondeu.',
        balance_unavailable: 'Login confirmado, mas o serviço não disponibilizou o saldo.',
        balance_unconfirmed: 'Login confirmado, mas o saldo retornou num formato não confirmado.',
        account_save_failed: 'Saldo confirmado, mas não foi possível salvar a conexão.',
        account_linked_elsewhere: 'Esta conta já está vinculada a outro usuário OperAI. Entre com o usuário original ou desconecte-a pelo suporte.',
};

type Status = { connected: boolean; email: string | null; balance: number | null; balanceConfirmedAt: string | null; authorized: boolean; released: boolean; blockedStake?: number | null; unresolvedBet?: boolean; reconciliationRequired?: boolean };

// A tela virtual do orquestrador nasce no tamanho certo do dispositivo
// (celular real ou 1260x760 no desktop); usamos tela cheia sempre (não só no
// mobile) porque uma caixinha de ~400px de altura encolhe demais essa
// resolução e os campos da corretora ficam ilegíveis mesmo em monitor grande.
function VisualLoginFullscreen({ vncUrl, onCancel, hint = 'Faça o login normalmente abaixo. Ao entrar, isso se fecha sozinho.' }: { vncUrl: string; onCancel: () => void; hint?: string }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black" role="dialog" aria-modal="true" aria-label="Login na corretora">
      <div className="flex items-center justify-between gap-3 bg-black/90 px-4 py-3 text-white">
        <p className="text-sm">{hint}</p>
        <button type="button" onClick={onCancel} aria-label="Cancelar" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"><X className="h-5 w-5" /></button>
      </div>
      <iframe src={vncUrl} title="Login corretora" style={{ flex: 1, width: '100%', border: 'none', display: 'block' }} />
    </div>
  );
}

export function AutoRoletaRealConnection({ userId, enabled, onActivate = async () => {}, onStop = async () => {}, busy = false, onStatus, variant = 'real', compact = true, showActivation = true, onOpenConnection, onConnectedChange, demo = false }: {
  userId: string; enabled: boolean; onActivate?: () => Promise<void>; onStop?: () => Promise<void>; busy?: boolean;
  variant?: 'real' | 'connection' | 'light';
  /** Lead do funil: apresenta tudo como "Demo" (motor Real Simulado por baixo). */
  demo?: boolean;
  /** Só vale para variant 'light': true (padrão) é o cartão compacto embutido no Painel; false é a tela dedicada "Conexão", com trocar conta/desconectar. */
  compact?: boolean;
  /** Só vale para variant 'light': esconde o bloco "Ligar/desligar sistema Real" quando o usuário está vendo a Conexão fora do modo Real (nada a ativar ali). */
  showActivation?: boolean;
  onOpenConnection?: () => void; onConnectedChange?: (connected: boolean) => void;
  onStatus?: (status: { balance: number | null; balanceConfirmedAt: string | null }) => void;
}) {
  const [status, setStatus] = useState<Status | null>(null);
  const idVerified = useOnewinIdVerified();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const [loginJob, setLoginJob] = useState<{ jobId: string; email: string; expiry: number; signature: string } | null>(null);
  const [activating, setActivating] = useState(false);
  const [rechecking, setRechecking] = useState(false);
  const [loginOpen, setLoginOpen] = useState(false);
  const [connectDone, setConnectDone] = useState(false);
  const [statusFailed, setStatusFailed] = useState(false);
  const [verifying, setVerifying] = useState(false);
  // Timestamp of a balance confirmed live by the broker in this session; any other value is only the last stored reading.
  const [liveAt, setLiveAt] = useState<string | null>(null);
  const [visualSession, setVisualSession] = useState<{ sessionId: string; vncUrl: string } | null>(null);
  const [visualStatus, setVisualStatus] = useState<'' | 'pending' | 'completed' | 'error'>('');
  const [visualConnecting, setVisualConnecting] = useState(false);
  /** Desafio de "arraste a peça" que a corretora pede de forma aleatória no
   * login automático: a sessão do servidor fica viva e é exibida aqui. */
  const [challenge, setChallenge] = useState<{ vncUrl: string } | null>(null);
  const [visualError, setVisualError] = useState('');
  // Passo "criar conta" recolhido por padrao: quem chega aqui para CONECTAR
  // ja tem conta. Mantem o formulario de login visivel sem rolar; quem ainda
  // nao tem conta abre o passo num toque.
  const [createOpen, setCreateOpen] = useState(false);
  // E-mail da conta mascarado por padrão (LGPD); o olho revela sob demanda.
  const [showEmail, setShowEmail] = useState(false);
  const visualPollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const visualTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stopVisualPolling = useCallback(() => {
    if (visualPollRef.current) clearInterval(visualPollRef.current);
    if (visualTimeoutRef.current) clearTimeout(visualTimeoutRef.current);
    visualPollRef.current = null; visualTimeoutRef.current = null;
  }, []);
  useEffect(() => () => stopVisualPolling(), [stopVisualPolling]);
  useEffect(() => { if (status) onConnectedChange?.(status.connected); }, [status, onConnectedChange]);
  const refresh = useCallback(async (forceBalance = false) => {
    const { data, error: requestError } = await supabase.functions.invoke('iautobet-native-connect', { body: { action: 'status' } });
    if (requestError || data?.error) { setLiveAt(null); setStatusFailed(true); setError('Não foi possível verificar sua conexão agora.'); return; }
    setStatusFailed(false);
    const next = data as Status;
    if (!next.connected) setLiveAt(null);
    // Real Simulado ativo: o saldo exibido é SEMPRE o simulado — nunca consulta a 1win,
    // nem no "Atualizar". Lê a própria linha (RLS: dono lê a sua) e encerra o refresh aqui.
    try {
      const { data: sim } = await (supabase.from('iautobet_simulated_real_mode') as any)
        .select('enabled,balance').maybeSingle();
      if (sim?.enabled === true) {
        const simBal = Number(sim.balance);
        const at = new Date().toISOString();
        setStatus({ ...next, balance: simBal, balanceConfirmedAt: at });
        setLiveAt(at);
        onStatus?.({ balance: simBal, balanceConfirmedAt: at });
        setError('');
        return;
      }
    } catch { /* sem linha de simulado ou sem acesso: segue o fluxo real normal */ }
    if (next.connected && (next.unresolvedBet || forceBalance)) {
      const { data: live, error: balanceError } = await supabase.functions.invoke('iautobet-native-connect', { body: { action: 'balance' } });
      if (balanceError || !live?.connected) {
        setLiveAt(null);
        setStatus(next);
        onStatus?.({ balance: next.balance, balanceConfirmedAt: next.balanceConfirmedAt });
        setError('Não foi possível consultar o saldo atual da corretora. O valor exibido é da última consulta confirmada.');
        return;
      }
      setStatus({ ...next, balance: live.balance, balanceConfirmedAt: live.balanceConfirmedAt });
      setLiveAt(live.balanceConfirmedAt ?? null);
      onStatus?.({ balance: live.balance, balanceConfirmedAt: live.balanceConfirmedAt });
    } else { setStatus(next); onStatus?.({ balance: next.balance, balanceConfirmedAt: next.balanceConfirmedAt }); }
    setError('');
  }, [onStatus]);
  useEffect(() => { setStatus(null); setLiveAt(null); setStatusFailed(false); setEmail(''); setPassword(''); setLoginJob(null); void refresh(); }, [refresh, userId]);
  useEffect(() => {
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void refresh(); }, enabled ? 15_000 : 30_000);
    return () => window.clearInterval(timer);
  }, [enabled, refresh]);
  const connect = async () => {
    setLoading(true);
    setError('');
    try {
      let { data, error: requestError } = loginJob
        ? await supabase.functions.invoke('iautobet-native-connect', { body: { action: 'poll', ...loginJob } })
        : await supabase.functions.invoke('iautobet-native-connect', { body: { email, password } });
      setPassword('');
      if (!requestError && data?.pending && data.jobId) setLoginJob({ jobId: data.jobId, email: data.email, expiry: data.expiry, signature: data.signature });
      // The service runs a real browser. Keep checking the single queued job;
      // never submit the password twice automatically.
      while (!requestError && data?.pending && typeof data.jobId === 'string' && Date.now() < data.expiry) {
        // A corretora pede, de vez em quando, um desafio de "arraste a peça".
        // A sessão continua viva no servidor, com e-mail e senha já
        // preenchidos: mostramos ela aqui para o usuário só concluir o
        // desafio, sem digitar nada de novo. A espera abaixo segue normal.
        if (typeof data?.challenge?.vncUrl === 'string') setChallenge({ vncUrl: data.challenge.vncUrl });
        await new Promise(resolve => setTimeout(resolve, 4_000));
        ({ data, error: requestError } = await supabase.functions.invoke('iautobet-native-connect', {
          body: { action: 'poll', jobId: data.jobId, email: data.email, expiry: data.expiry, signature: data.signature },
        }));
      }
      setChallenge(null);
      const stillPending = !requestError && data?.pending && typeof data?.expiry === 'number' && Date.now() < data.expiry;
      if (!requestError && data?.pending) data = { error: 'login_timeout' };
      // Any finished attempt (success or error) frees the form for a new login.
      if (!stillPending) setLoginJob(null);
      if (requestError || !data?.connected) {
        // Function errors with non-2xx status put the structured body on context.
        const body = requestError?.context instanceof Response
          ? await requestError.context.json().catch(() => null) : data;
        setError(`${LOGIN_MESSAGES[body?.error] ?? 'Conexão indisponível. Tente novamente mais tarde.'} Nenhuma aposta foi enviada.`);
        return;
      }
      setLoginJob(null);
      setConnectDone(true);
      await refresh();
      await new Promise(resolve => setTimeout(resolve, 1_200));
      setConnectDone(false);
      setLoginOpen(false);
      toast.success('Conta conectada. Saldo confirmado.');
    } finally {
      setPassword('');
      setLoading(false);
    }
  };
  const activate = async () => {
    setActivating(true);
    setError('');
    try {
      const { data, error: requestError } = await supabase.functions.invoke('iautobet-native-connect', { body: { action: 'balance' } });
      if (requestError || !data?.connected) {
        const body = requestError?.context instanceof Response ? await requestError.context.json().catch(() => null) : data;
        setError(body?.error === 'login_required'
          ? 'A sessão da corretora precisa de novo login. Nenhuma aposta foi enviada.'
          : 'Não foi possível confirmar o saldo da corretora agora. Nenhuma aposta foi enviada.');
        return;
      }
      await refresh();
      await onActivate();
    } catch {
      setError('Não foi possível conferir o saldo da corretora agora. Nenhuma aposta foi enviada.');
    } finally { setActivating(false); }
  };
  const recheckOperation = async () => {
    setRechecking(true);
    setError('');
    try {
      const { data, error: requestError } = await supabase.functions.invoke('iautobet-native-connect', { body: { action: 'recheck' } });
      if (requestError || !data?.resolved) {
        setError(data?.status === 'awaiting_provider_result'
          ? 'A corretora ainda não enviou um resultado confirmado. A operação continua protegida e nenhuma aposta será repetida.'
          : 'O resultado existe, mas ainda não foi possível concluir a conferência. Nenhuma aposta será repetida.');
        await refresh(true);
        return;
      }
      await refresh(true);
      toast.success(data.status === 'clear' ? 'Nenhuma operação pendente.' : 'Operação conferida e liberada com segurança.');
    } finally { setRechecking(false); }
  };
  const verifyExisting = async () => {
    setVerifying(true);
    setError('');
    try {
      const result = await verifyExistingConnection(body => supabase.functions.invoke('iautobet-native-connect', { body }));
      setLiveAt(liveAtAfter(result));
      if (result.ok) {
        const next = result.status as unknown as Status;
        setStatus(next); setStatusFailed(false); setLiveAt(next.balanceConfirmedAt); setLoginOpen(false);
        onStatus?.({ balance: next.balance, balanceConfirmedAt: next.balanceConfirmedAt });
        toast.success('Conexão existente confirmada. Saldo atualizado pela corretora.');
        return;
      }
      if (!('reason' in result)) return;
      setStatus(prev => statusAfter(prev, result) as Status | null);
      if (result.reason !== 'status_unavailable') setStatusFailed(false);
      setError(RECOVERY_MESSAGES[result.reason]);
    } catch { setLiveAt(null); setError(RECOVERY_MESSAGES.status_unavailable); } finally { setVerifying(false); }
  };
  const cancelVisualLogin = () => { stopVisualPolling(); setVisualSession(null); setVisualStatus(''); setVisualError(''); };
  const startVisualLogin = async () => {
    setVisualError('');
    if (!email.trim()) { setVisualError('Preencha o e-mail da sua conta na corretora primeiro.'); return; }
    stopVisualPolling();
    setVisualConnecting(true);
    const mobile = typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches;
    // Manda o tamanho real da tela do usuario para o orquestrador nascer a
    // tela virtual quase do tamanho dela (em vez de um 1260x760 fixo), para
    // o VNC preencher quase a tela toda em vez de sobrar tarja preta.
    const screenWidth = typeof window !== 'undefined' ? Math.round(window.screen.width) : 0;
    const screenHeight = typeof window !== 'undefined' ? Math.round(window.screen.height) : 0;
    try {
      const { data, error: startError } = await supabase.functions.invoke('iautobet-visual-connect', { body: { action: 'start', email, device: mobile ? 'mobile' : 'desktop', width: screenWidth, height: screenHeight } });
      const body = startError?.context instanceof Response ? await startError.context.json().catch(() => null) : data;
      if (!startError && data?.connected === true) {
        setVisualSession(null);
        setVisualStatus('completed');
        await refresh();
        toast.success('Conta conectada. Saldo confirmado.');
        setTimeout(() => { setVisualSession(null); setVisualStatus(''); setLoginOpen(false); }, 1200);
        return;
      }
      if (startError || !data?.sessionId || !data?.vncUrl) {
        setVisualError(LOGIN_MESSAGES[body?.error] ?? 'Não foi possível iniciar a conexão visual.');
        setVisualStatus('error');
        return;
      }
      const sessionId: string = data.sessionId;
      setVisualSession({ sessionId, vncUrl: data.vncUrl });
      setVisualStatus('pending');
      let busy = false;
      visualPollRef.current = setInterval(async () => {
        if (busy) return; busy = true;
        try {
          const { data: p, error: pollError } = await supabase.functions.invoke('iautobet-visual-connect', { body: { action: 'poll', sessionId, email } });
          const pb = pollError?.context instanceof Response ? await pollError.context.json().catch(() => null) : p;
          if (!pollError && pb?.pending) return;
          if (!pollError && pb?.connected) {
            stopVisualPolling();
            setVisualStatus('completed');
            await refresh();
            toast.success('Conta conectada. Saldo confirmado.');
            setTimeout(() => { setVisualSession(null); setVisualStatus(''); setLoginOpen(false); }, 1200);
            return;
          }
          if (pb?.error || pollError) {
            stopVisualPolling();
            setVisualStatus('error');
            setVisualSession(null);
            setVisualError(LOGIN_MESSAGES[pb?.error] ?? 'Não foi possível concluir a conexão visual. Tente novamente.');
          }
        } finally { busy = false; }
      }, 2500);
      visualTimeoutRef.current = setTimeout(() => {
        stopVisualPolling();
        setVisualSession(null);
        setVisualStatus('error');
        setVisualError(LOGIN_MESSAGES.login_timeout);
      }, 10 * 60 * 1000);
    } catch {
      setVisualStatus('error');
      setVisualError('Não foi possível iniciar a conexão visual.');
    } finally { setVisualConnecting(false); }
  };
  const [disconnecting, setDisconnecting] = useState(false);
  const disconnect = async () => {
    if (enabled) { setError('Desligue o sistema Real antes de desconectar a conta na corretora.'); return; }
    if (!window.confirm('Desconectar sua conta da corretora do OperAI?')) return;
    setDisconnecting(true);
    setError('');
    try {
      const { data, error: requestError } = await supabase.functions.invoke('iautobet-native-connect', { body: { action: 'disconnect' } });
      if (requestError || data?.connected !== false) {
        setError('Não foi possível desconectar agora. Se houver uma aposta aguardando resultado, espere ela terminar e tente de novo.');
        return;
      }
      setLiveAt(null);
      await refresh();
      toast.success('Conta desconectada.');
    } finally { setDisconnecting(false); }
  };
  const showLogin = loginOpen || status?.connected === false;
  const balanceLive = Boolean(status?.balanceConfirmedAt && status.balanceConfirmedAt === liveAt);
  const verifyButton = <Button variant="secondary" className="h-11" disabled={verifying} onClick={() => void verifyExisting()}><RefreshCw className={`h-4 w-4 ${verifying ? 'animate-spin' : ''}`} />{verifying ? 'Verificando…' : 'Verificar conexão existente'}</Button>;
  const maskedEmail = status?.email ? (() => {
    const [local, domain] = status.email.split('@');
    const head = (local ?? '').slice(0, 2);
    if (!domain) return `${head}•••`;
    const parts = domain.split('.');
    // Mantém só o sufixo público (.com, .com.br), escondendo o nome do provedor.
    const tld = parts.length >= 3 && parts[parts.length - 1].length === 2 ? parts.slice(-2).join('.') : parts[parts.length - 1];
    return `${head}•••@•••.${tld}`;
  })() : null;
  if (variant === 'connection') return <section className="font-sans" aria-label="Conexão da conta">
    <header className="pr-8">
      <h2 className="font-display text-2xl font-semibold tracking-tight">Conexão</h2>
      <p className="mt-1 text-sm text-muted-foreground">Gerencie a conta utilizada pelo OperAI.</p>
      <div className="mt-2.5">{status == null ? <StatusBadge tone="neutral" label="Verificando conexão…" /> : status.connected ? <StatusBadge tone="success" label="Conectada" /> : <StatusBadge tone="warning" label="Não conectada" className="text-muted-foreground" />}</div>
      <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        <div className="flex items-center justify-center gap-1.5 rounded-lg border border-border/50 bg-surface px-2 py-2"><LockKeyhole className="h-3.5 w-3.5 text-primary" />Protegido</div>
        <div className="flex items-center justify-center gap-1.5 rounded-lg border border-border/50 bg-surface px-2 py-2"><ShieldCheck className="h-3.5 w-3.5 text-primary" />Senha não salva</div>
        <div className="flex items-center justify-center gap-1.5 rounded-lg border border-border/50 bg-surface px-2 py-2"><RefreshCw className="h-3.5 w-3.5 text-primary" />Saldo real</div>
      </div>
    </header>
    {status?.connected && <div className="mt-6 rounded-2xl bg-surface p-5 sm:p-7">
      <DetailList items={[
        { label: 'Casa', value: 'Corretora parceira' },
        ...(maskedEmail ? [{ label: 'E-mail', value: <span className="truncate">{maskedEmail}</span> }] : []),
        { label: balanceLive ? 'Saldo atual' : 'Último saldo registrado', value: <span className="font-semibold tabular-nums">{status.balance == null ? 'Não confirmado' : formatBRL(Number(status.balance))}{!balanceLive && status.balance != null && <span className="ml-2 text-xs font-normal text-muted-foreground">(não confirmado agora)</span>}</span> },
        ...(status.balanceConfirmedAt ? [{ label: 'Última atualização', value: new Date(status.balanceConfirmedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) }] : []),
      ]} />
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        {verifyButton}
        <Button variant="ghost" className="h-11" aria-expanded={loginOpen} aria-controls="real-login-fields" onClick={() => setLoginOpen(open => !open)}><LockKeyhole className="h-4 w-4" />Trocar conta<ChevronDown className={`h-4 w-4 transition-transform ${loginOpen ? 'rotate-180' : ''}`} /></Button>
        <Button variant="ghost" className="h-11 text-destructive hover:bg-destructive/10 hover:text-destructive sm:ml-auto" disabled={disconnecting} onClick={() => void disconnect()}><LogOut className="h-4 w-4" />{disconnecting ? 'Desconectando…' : 'Desconectar'}</Button>
      </div>
    </div>}
    {showLogin && status != null && <div className="mt-5">
      {!status.connected && !idVerified && <div className="mb-4 overflow-hidden rounded-2xl ring-1 ring-primary/25">
        {/* Recolhido: ocupa uma linha. O formulario de login (passo 2) fica
            logo abaixo, visivel sem rolar. Quem ainda nao tem conta expande. */}
        <button type="button" aria-expanded={createOpen} onClick={() => setCreateOpen(v => !v)} className="flex w-full items-center gap-3 bg-gradient-to-r from-primary/10 to-surface px-4 py-3 text-left">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-primary/70 text-sm font-bold text-primary-foreground" aria-hidden="true">1</span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">Ainda não tem conta na corretora?</span><span className="block text-xs text-muted-foreground">Crie em menos de 1 minuto, de graça — necessário para o modo Real.</span></span>
          <ChevronDown className={`h-5 w-5 shrink-0 text-primary transition-transform ${createOpen ? 'rotate-180' : ''}`} />
        </button>
        {createOpen && <div className="border-t border-primary/15 p-4"><OneWinCreateAccount /></div>}
      </div>}
      <div id="real-login-fields" className="rounded-2xl bg-surface p-4 sm:p-6">
        <div className="flex items-start gap-3">
          {!status.connected && !idVerified && <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-muted text-sm font-semibold text-foreground" aria-hidden="true">2</span>}
          <div className="min-w-0"><h3 className="text-lg font-semibold tracking-tight">Conectar sua conta</h3><p className="mt-1 text-sm text-muted-foreground">{status.connected ? 'Entre com o e-mail e a senha da nova conta na corretora.' : 'Use o e-mail e a senha que você usa para entrar na corretora.'}</p></div>
        </div>

        {(status.connected || idVerified) && <div className="mt-4 rounded-xl border border-primary/25 bg-primary/5 p-3">
          <p className="text-sm font-medium text-foreground">Ainda não tem conta na corretora?</p>
          <p className="mt-0.5 text-xs text-muted-foreground">Crie em menos de 1 minuto, de graça, e já libere seu acesso.</p>
          <div className="mt-2.5"><CorretoraSignupButton size="md" /></div>
        </div>}

        {!visualSession && visualStatus !== 'completed' && <form className="mt-5 space-y-4" onSubmit={e => { e.preventDefault(); if (!loading && (loginJob || (email && password))) void connect(); }}>
          <div>
            <Label htmlFor="real-account-email" className="mb-1.5 block text-sm font-semibold text-foreground">Seu e-mail</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <Input id="real-account-email" type="email" inputMode="email" placeholder="seuemail@exemplo.com" className="h-14 rounded-xl border border-border bg-background pl-11 text-base shadow-sm focus-visible:ring-2 focus-visible:ring-primary" autoComplete="username" autoFocus value={email} onChange={e => setEmail(e.target.value)} disabled={loading || Boolean(loginJob)} />
            </div>
          </div>
          <div>
            <Label htmlFor="real-account-password" className="mb-1.5 block text-sm font-semibold text-foreground">Sua senha</Label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
              <Input id="real-account-password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} disabled={loading || Boolean(loginJob)} placeholder="Sua senha da corretora" className="h-14 rounded-xl border border-border bg-background pl-11 pr-12 text-base shadow-sm focus-visible:ring-2 focus-visible:ring-primary" />
              <button type="button" className="absolute right-1.5 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}>{showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
            </div>
          </div>
          <Button type="submit" className="h-14 w-full text-base font-bold shadow-[0_8px_24px_-10px_hsl(var(--primary)/0.7)]" disabled={loading || (!loginJob && (!email || !password))}><LockKeyhole className="h-4 w-4" />{loading ? 'Conectando…' : loginJob ? 'Verificar login' : 'Conectar conta'}</Button>
          {loginJob && !loading && <Button type="button" variant="ghost" className="h-12 w-full" onClick={() => { setLoginJob(null); setError(''); setPassword(''); }}>Usar outro login</Button>}
          <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground"><LockKeyhole className="h-3.5 w-3.5 shrink-0 text-success" />Sua senha vai direto para a corretora e não fica salva no OperAI.</p>
          {/* Caminho alternativo: entrar na tela da propria corretora. Fica
              discreto de proposito -- e a saida para quem nao conseguir pelo
              login direto, nao uma segunda opcao concorrendo com o botao. */}
          <div className="border-t border-border/50 pt-3 text-center">
            <button type="button" className="min-h-11 text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline disabled:opacity-50" disabled={visualConnecting || !email.trim()} onClick={() => void startVisualLogin()}>{visualConnecting ? 'Abrindo a tela da corretora…' : 'Não consegue entrar? Entre pela tela da corretora'}</button>
            {visualError && <p className="mt-2 text-sm text-destructive" role="alert">{visualError}</p>}
          </div>
        </form>}

        {visualSession && visualStatus !== 'completed' && <VisualLoginFullscreen vncUrl={visualSession.vncUrl} onCancel={cancelVisualLogin} />}
        {challenge && <VisualLoginFullscreen vncUrl={challenge.vncUrl} hint="Arraste a peça para concluir a verificação. Seu login continua, não precisa digitar nada de novo." onCancel={() => setChallenge(null)} />}
        {visualStatus === 'completed' && <p className="mt-4 rounded-xl bg-green-500/15 p-3 text-sm font-medium text-green-500">✅ Login confirmado! Salvando sua conta...</p>}
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      </div>
    </div>}
    {status == null && statusFailed && <div className="mt-6 rounded-2xl bg-surface p-5 sm:p-7"><p className="text-sm text-muted-foreground">Não conseguimos ler o estado da sua conexão. Se sua conta na corretora já está conectada, verifique sem digitar a senha.</p><div className="mt-4">{verifyButton}</div></div>}
    {(loading || connectDone) && <div className="mt-4"><OneWinConnectingAnimation done={connectDone} /></div>}
    {error && !showLogin && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
  </section>;
  // Versão compacta usada dentro do painel do /light — reaproveita os mesmos estados e
  // handlers acima (refresh/activate/onStop/recheckOperation), sem alterar nenhuma lógica;
  // só muda a casca visual para combinar com o tema escuro/verde da Vitrine ao Vivo.
  // compact=false (tela dedicada "Conexão") também reaproveita o fluxo de login/troca de
  // conta/desconexão já existente (mesmos handlers), só com a casca escura.
  const darkConnectFlow = <div className="mt-3 space-y-3">
    {!status?.connected && !idVerified && <div className="overflow-hidden rounded-xl" style={{ border: '1px solid rgba(0,230,118,0.25)' }}>
      {/* Passo "criar conta" recolhido: quem vem conectar ja tem conta. Mantem
          o formulario visivel sem rolar; quem precisa criar expande num toque. */}
      <button type="button" aria-expanded={createOpen} onClick={() => setCreateOpen(v => !v)} className="flex w-full items-center gap-3 px-4 py-3 text-left" style={{ background: 'linear-gradient(90deg, rgba(0,230,118,0.10), rgba(255,255,255,0.02))' }}>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sm font-bold text-black" style={{ background: '#00e676' }} aria-hidden="true">1</span>
        <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-white">Ainda não tem conta na corretora?</span><span className="block text-xs text-white/50">Crie em menos de 1 minuto, de graça — necessário para o modo Real.</span></span>
        <ChevronDown className={`h-5 w-5 shrink-0 transition-transform ${createOpen ? 'rotate-180' : ''}`} style={{ color: '#00e676' }} />
      </button>
      {createOpen && <div className="p-4" style={{ borderTop: '1px solid rgba(0,230,118,0.12)' }}><OneWinCreateAccount /></div>}
    </div>}
    <div className="rounded-xl p-4" style={{ background: 'rgba(0,0,0,0.3)' }}>
      {!visualSession && visualStatus !== 'completed' && <form className="space-y-4" onSubmit={e => { e.preventDefault(); if (!loading && (loginJob || (email && password))) void connect(); }}>
        <div>
          <Label htmlFor="real-account-email-light" className="mb-1.5 block text-sm font-semibold text-white">Seu e-mail</Label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-white/40" />
            <Input id="real-account-email-light" type="email" inputMode="email" placeholder="seuemail@exemplo.com" className="h-12 rounded-xl border border-white/10 bg-black/40 pl-10 text-base text-white placeholder:text-white/30 focus-visible:ring-2 focus-visible:ring-primary" autoComplete="username" autoFocus value={email} onChange={e => setEmail(e.target.value)} disabled={loading || Boolean(loginJob)} />
          </div>
        </div>
        <div>
          <Label htmlFor="real-account-password-light" className="mb-1.5 block text-sm font-semibold text-white">Sua senha</Label>
          <div className="relative">
            <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-white/40" />
            <Input id="real-account-password-light" type={showPassword ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} disabled={loading || Boolean(loginJob)} placeholder="Sua senha da corretora" className="h-12 rounded-xl border border-white/10 bg-black/40 pl-10 pr-11 text-base text-white placeholder:text-white/30 focus-visible:ring-2 focus-visible:ring-primary" />
            <button type="button" className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md" style={{ color: 'rgba(255,255,255,0.5)' }} onClick={() => setShowPassword(v => !v)} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}>{showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button>
          </div>
        </div>
        <Button type="submit" className="h-12 w-full text-base font-bold" disabled={loading || (!loginJob && (!email || !password))}><LockKeyhole className="h-4 w-4" />{loading ? 'Conectando…' : loginJob ? 'Verificar login' : 'Conectar conta'}</Button>
        {loginJob && !loading && <Button type="button" variant="ghost" className="h-11 w-full text-white/70 hover:text-white" onClick={() => { setLoginJob(null); setError(''); setPassword(''); }}>Usar outro login</Button>}
        <p className="text-center text-xs text-white/50">Sua senha vai direto para a corretora e não fica salva no OperAI.</p>
        {/* Entrar pela tela da corretora: saida discreta para quem nao conseguir
            pelo login direto, nao uma segunda acao concorrendo com o botao. */}
        <div className="pt-3 text-center" style={{ borderTop: '1px solid rgba(255,255,255,0.08)' }}>
          <button type="button" className="min-h-11 text-sm text-white/50 underline-offset-4 hover:text-white hover:underline disabled:opacity-50" disabled={visualConnecting || !email.trim()} onClick={() => void startVisualLogin()}>{visualConnecting ? 'Abrindo a tela da corretora…' : 'Não consegue entrar? Entre pela tela da corretora'}</button>
          {visualError && <p className="mt-2 text-sm" style={{ color: '#f5a623' }} role="alert">{visualError}</p>}
        </div>
      </form>}
      {visualSession && visualStatus !== 'completed' && <VisualLoginFullscreen vncUrl={visualSession.vncUrl} onCancel={cancelVisualLogin} />}
      {challenge && <VisualLoginFullscreen vncUrl={challenge.vncUrl} hint="Arraste a peça para concluir a verificação. Seu login continua, não precisa digitar nada de novo." onCancel={() => setChallenge(null)} />}
      {visualStatus === 'completed' && <p className="rounded-lg bg-green-500/15 p-3 text-sm font-medium text-green-400">✅ Login confirmado! Salvando sua conta...</p>}
    </div>
    {(loading || connectDone) && <div className="mt-3"><OneWinConnectingAnimation done={connectDone} /></div>}
  </div>;
  if (variant === 'light') return <div style={{ borderRadius: 16, border: '1px solid rgba(255,255,255,0.07)', background: 'rgba(255,255,255,0.03)', color: '#eef3f0' }} className="p-4 font-sans" aria-label="Conta e operação Real">
    <div className="flex items-center justify-between gap-3">
      <span style={{ fontFamily: 'ui-monospace, monospace', color: 'rgba(255,255,255,0.5)' }} className="text-[10px] font-bold uppercase tracking-wider">{demo ? 'Conta Demo' : 'Conta Real'}</span>
      {status?.connected && <button type="button" onClick={() => void refresh(true)} aria-label="Consultar saldo atual na corretora" style={{ color: 'rgba(255,255,255,0.5)', fontFamily: 'ui-monospace, monospace' }} className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider hover:text-white"><RefreshCw className="h-3 w-3" />Atualizar</button>}
    </div>

    <div className="mt-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" style={status?.connected ? { background: 'rgba(0,230,118,0.12)', color: '#00e676' } : { background: 'rgba(245,166,35,0.12)', color: '#f5a623' }}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: status?.connected ? '#00e676' : '#f5a623' }} aria-hidden="true" />
      {status == null ? 'Verificando…' : status.connected ? 'Conectado' : 'Desconectado'}
    </div>

    {status == null && <p className="mt-2 text-sm" style={{ color: 'rgba(255,255,255,0.6)' }}>{statusFailed ? 'Não foi possível verificar sua conexão agora.' : 'Verificando conexão…'}</p>}
    {status == null && statusFailed && <div className="mt-3">{verifyButton}</div>}

    {status != null && !status.connected && (compact
      ? <>
        <p className="mt-2 text-sm" style={{ color: 'rgba(255,255,255,0.6)' }}>Conecte sua conta na corretora para usar o modo {demo ? 'Demo' : 'Real'}.</p>
        {onOpenConnection && <Button size="sm" className="mt-3 h-10 w-full sm:w-auto" onClick={onOpenConnection}><LockKeyhole className="h-4 w-4" />Conectar conta</Button>}
      </>
      : darkConnectFlow)}

    {status?.connected && <>
      <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <span className="truncate">{status.email ? (showEmail ? status.email : maskedEmail) : 'Conta conectada'}</span>
          {status.email && <button type="button" onClick={() => setShowEmail(v => !v)} aria-label={showEmail ? 'Ocultar e-mail' : 'Mostrar e-mail'} style={{ color: 'rgba(255,255,255,0.5)' }} className="shrink-0 hover:text-white">{showEmail ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>}
        </span>
        <span className="font-semibold tabular-nums">· {status.balance == null ? 'saldo não confirmado' : `${balanceLive ? 'saldo' : 'último saldo'} ${formatBRL(Number(status.balance))}`}</span>
      </p>
      {status.balanceConfirmedAt && <p className="mt-0.5 text-xs" style={{ color: 'rgba(255,255,255,0.4)' }}>Consultado em {new Date(status.balanceConfirmedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</p>}

      {showActivation && <>
      {status.unresolvedBet && <div role="alert" className="mt-3 flex flex-col gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs text-warning sm:flex-row sm:items-center sm:justify-between">
        <span className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />{status.reconciliationRequired ? 'Novas entradas bloqueadas até conciliar o resultado anterior.' : 'Uma ordem está em andamento na corretora. Aguarde o resultado.'}</span>
        <Button size="sm" variant="outline" disabled={rechecking} onClick={() => void recheckOperation()}><RefreshCw className={`h-3.5 w-3.5 ${rechecking ? 'animate-spin' : ''}`} />{rechecking ? 'Reconsultando…' : 'Reconsultar'}</Button>
      </div>}
      {enabled && status.blockedStake != null && <p role="status" className="mt-3 text-xs text-warning">Entrada não enviada: saldo insuficiente para o valor da estratégia. Nenhuma aposta foi enviada.</p>}
      {!status.released && !demo && <p className="mt-3 flex items-center gap-2 text-xs text-warning"><AlertTriangle className="h-3.5 w-3.5 shrink-0" />Apostas reais ainda não liberadas: aguardando validação segura.</p>}
      {status.released && !status.authorized && !demo && <p className="mt-3 text-xs text-warning">Aguardando autorização para operar com dinheiro real.</p>}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-3" style={{ borderColor: 'rgba(255,255,255,0.07)' }}>
        <p className="text-sm font-semibold">{enabled ? (demo ? 'Demonstração ligada' : 'Sistema Real ligado') : (demo ? 'Demonstração desligada' : 'Sistema Real desligado')}</p>
        <Button size="sm" variant={enabled ? 'outline' : 'default'} className={enabled ? 'border-[#f5a623]/50 text-[#f5a623] hover:bg-[#f5a623]/10 hover:text-[#f5a623]' : undefined} disabled={busy || activating || (!enabled && (!status.connected || !status.balanceConfirmedAt || !status.authorized || !status.released))} onClick={() => enabled ? void onStop() : setConfirm(true)}>{enabled ? 'Desligar sistema' : (demo ? 'Ligar demonstração' : 'Ligar sistema Real')}</Button>
      </div>
      {confirm && !enabled && <div className="mt-3"><RealConsentPanel demo={demo} busy={busy} activating={activating} onActivate={async () => { await activate(); setConfirm(false); }} onCancel={() => setConfirm(false)} /></div>}
      </>}
      {!compact && <div className="mt-4 flex flex-wrap gap-2 border-t pt-3" style={{ borderColor: 'rgba(255,255,255,0.07)' }}>
        <Button size="sm" variant="outline" aria-expanded={loginOpen} onClick={() => setLoginOpen(open => !open)}><LockKeyhole className="h-3.5 w-3.5" />Trocar conta<ChevronDown className={`h-3.5 w-3.5 transition-transform ${loginOpen ? 'rotate-180' : ''}`} /></Button>
        <Button size="sm" variant="ghost" className="text-[#f5a623] hover:bg-[#f5a623]/10 hover:text-[#f5a623]" disabled={disconnecting} onClick={() => void disconnect()}><LogOut className="h-3.5 w-3.5" />{disconnecting ? 'Desconectando…' : 'Desconectar'}</Button>
      </div>}
      {!compact && loginOpen && darkConnectFlow}
    </>}

    {error && <p role="alert" className="mt-3 text-xs" style={{ color: '#f5a623' }}>{error}</p>}
  </div>;
  // Barra compacta (mesma forma do cartao do modo Demo, para os dois modos
  // ficarem iguais): texto a esquerda, acao a direita, numa linha so. Antes
  // era um bloco alto com titulo grande, que somado aos outros avisos do topo
  // empurrava o conteudo da pagina para fora da tela.
  if (!status?.connected) return <section className="rounded-xl border border-border/50 bg-card/60 p-4 font-sans sm:p-5" aria-label="Conta e operação Real">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h2 className="font-sans text-base font-bold tracking-tight">Modo Real</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{status == null ? (statusFailed ? 'Não foi possível verificar sua conexão agora.' : 'Verificando conexão…') : 'Conecte sua conta da corretora para operar no modo Real.'}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {status == null && statusFailed && verifyButton}
        {status != null && onOpenConnection && <Button className="h-11 w-full sm:w-auto sm:px-6" onClick={onOpenConnection}><LockKeyhole className="h-4 w-4" />Conectar conta</Button>}
      </div>
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
  </section>;
  // Conta conectada: uma linha so. O e-mail fica oculto (só "Conectado") e o
  // saldo não se repete aqui -- já aparece no cabeçalho do topo. Sobra o que
  // de fato importa nesta tela: ligar/desligar o sistema Real.
  return <section className="rounded-xl border border-border/50 bg-card/60 p-4 font-sans sm:p-5" aria-label="Conta e operação Real">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <span className="flex items-center gap-2 text-sm font-medium text-foreground">
        <span className="h-2 w-2 shrink-0 rounded-full bg-success" aria-hidden="true" />
        {enabled ? 'Sistema Real ligado' : 'Conta conectada'}
      </span>
      <div className="flex items-center gap-2">
        <Button size="icon" variant="ghost" className="h-9 w-9 shrink-0 text-muted-foreground hover:text-foreground" onClick={() => void refresh(true)} aria-label="Atualizar saldo na corretora"><RefreshCw className="h-4 w-4" /></Button>
        <Button variant={enabled ? 'destructive' : 'default'} disabled={busy || activating || (!enabled && (!status?.connected || !status?.balanceConfirmedAt || !status.authorized || !status.released))} onClick={() => enabled ? void onStop() : setConfirm(true)}>{enabled ? 'Desligar sistema' : 'Ligar sistema Real'}</Button>
      </div>
    </div>
    {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
    {status?.unresolvedBet && <div role="alert" className="mt-3 flex flex-col gap-3 border border-warning/40 bg-warning/10 p-3 text-sm text-warning sm:flex-row sm:items-center sm:justify-between"><span className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /><span>{status.reconciliationRequired ? 'Novas entradas estão bloqueadas até conciliar o resultado anterior. Reconsulte agora; o saldo não identifica sozinho a rodada.' : 'Uma ordem está em andamento na corretora. Aguarde o resultado antes de uma nova entrada.'}</span></span><Button size="sm" variant="outline" disabled={rechecking} onClick={() => void recheckOperation()}><RefreshCw className={`h-4 w-4 ${rechecking ? 'animate-spin' : ''}`} />{rechecking ? 'Reconsultando…' : 'Reconsultar operação'}</Button></div>}
    {enabled && status?.blockedStake != null && <p role="status" className="mt-3 text-sm text-warning">Entrada não enviada: a estratégia pede {formatBRL(status.blockedStake)}, mas o saldo confirmado é {formatBRL(Number(status.balance))}. Ajuste o valor da estratégia ou confira o saldo na corretora. Nenhuma aposta foi enviada.</p>}
    {!status?.released && <p className="mt-3 flex items-center gap-2 text-sm text-warning"><AlertTriangle className="h-4 w-4 shrink-0" />Apostas reais ainda não liberadas: aguardando validação segura do serviço.</p>}
    {status?.released && !status.authorized && <p className="mt-3 text-sm text-warning">Aguardando autorização para operar com dinheiro real.</p>}
    {confirm && !enabled && <div className="mt-4 border-t border-border pt-4"><RealConsentPanel busy={busy} activating={activating} onActivate={async () => { await activate(); setConfirm(false); }} onCancel={() => setConfirm(false)} /></div>}
  </section>;
}