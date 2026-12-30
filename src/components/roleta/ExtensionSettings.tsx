import { useCallback, useEffect, useRef, useState } from 'react';
import { Copy, Download, KeyRound, Loader2, Puzzle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { downloadExtension, EXTENSION_VERSION } from '@/lib/extension/download';

type Status = { enabled: boolean; extension: 'none' | 'active' | 'conflict'; last_seen_at: string | null; balance?: number | null };
type Action = 'extension_status' | 'extension_create' | 'extension_revoke';
// Contrato local da função do banco, sem alterar os tipos gerados pelo Lovable.
type KeyReply = Partial<Status> & { ok: boolean; error?: string; key?: string };
const keyService = supabase as unknown as {
  rpc(name: 'operai_extension_key', args: { p_action: Action }): {
    abortSignal(signal: AbortSignal): PromiseLike<{
      data: KeyReply | null;
      error: { code: string } | null;
      status: number;
    }>;
  };
};

function isStatus(data: KeyReply): data is KeyReply & Status {
  return typeof data.enabled === 'boolean' &&
    (data.extension === 'none' || data.extension === 'active' || data.extension === 'conflict') &&
    (data.last_seen_at === null || (typeof data.last_seen_at === 'string' && Number.isFinite(Date.parse(data.last_seen_at))));
}
const messages: Record<string, string> = {
  forbidden: 'Esta conta não tem acesso à extensão. Confira o modo Influencer com o administrador.',
  sim_off: 'O Real Simulado está desligado. Peça a ativação ao administrador.',
  key_exists: 'Já existe uma chave ativa. Atualize o status para conferir.',
  auth_required: 'Sua sessão expirou. Entre novamente na conta.',
  auth_unavailable: 'O servidor não conseguiu confirmar seu acesso. Tente novamente em instantes.',
  state_unavailable: 'Não foi possível consultar o Real Simulado ou a chave. Atualize o status.',
  save_failed: 'O servidor não conseguiu salvar a alteração da chave. Atualize o status antes de tentar de novo.',
};
const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

function failureMessage(code: unknown, http?: number) {
  if (typeof code === 'string' && Object.prototype.hasOwnProperty.call(messages, code)) return messages[code];
  if (http === 401) return messages.auth_required;
  if (http === 403) return messages.forbidden;
  if (code === 'unsupported_status') return 'A resposta sobre a conexão está incompleta. Clique em Atualizar.';
  if (code === 'PGRST202' || http === 404) return 'O serviço de chaves ainda não está disponível. Aguarde alguns segundos e clique em Atualizar.';
  if (!http) return 'O servidor não respondeu. Verifique a internet e atualize o status.';
  return `Falha no serviço da extensão (HTTP ${http}). Atualize o status ou informe o código ao suporte.`;
}

function lastSync(iso: string) {
  const seconds = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (seconds < 5) return 'agora';
  if (seconds < 60) return `há ${seconds} s`;
  if (seconds < 3600) return `há ${Math.floor(seconds / 60)} min`;
  return new Date(iso).toLocaleString('pt-BR');
}

export function ExtensionSettings() {
  const [status, setStatus] = useState<Status | null>(null);
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [downloadError, setDownloadError] = useState(false);
  const instructions = useRef<HTMLDetailsElement>(null);
  const request = useRef(0);
  const pending = useRef(false);
  const copyKey = useCallback(async (key: string, id: number) => {
    let copied = false;
    try { await navigator.clipboard.writeText(key); copied = true; } catch { /* Manual fallback below. */ }
    if (id === request.current) setNotice(copied ? 'Chave copiada. Cole na extensão.' : 'Cópia bloqueada pelo navegador. Selecione a chave e copie manualmente.');
  }, []);
  const call = useCallback(async (action: Action, silent = false) => {
    if (silent && pending.current) return;
    const id = ++request.current;
    pending.current = true;
    if (!silent) { setBusy(true); setError(''); setNotice(''); }
    try {
      const { data, error, status: http } = await keyService.rpc('operai_extension_key', { p_action: action })
        .abortSignal(AbortSignal.timeout?.(20000));
      if (request.current !== id) return;
      if (error || !data?.ok) {
        const code = error?.code ?? data?.error;
        if (code === 'forbidden' || code === 'auth_required' || [401, 403].includes(http)) {
          setSecret(''); setStatus(null); setNotice('');
        }
        setError(failureMessage(code, http));
        return;
      }
      setError('');
      if (action === 'extension_status') {
        if (!isStatus(data)) {
          setStatus(null); setSecret(''); setNotice('');
          setError(failureMessage('unsupported_status'));
          return;
        }
        setStatus(data);
        if (!data.enabled || data.extension !== 'active' || data.last_seen_at) { setSecret(''); setNotice(''); }
      } else if (action === 'extension_create') {
        if (!data.key) { setError('O servidor não retornou a chave. Atualize o status.'); return; }
        setSecret(data.key);
        setStatus({ enabled: true, extension: 'active', last_seen_at: null });
        await copyKey(data.key, id);
      } else {
        setSecret(''); setNotice('Chave revogada.');
        setStatus(prev => prev && { ...prev, extension: 'none', last_seen_at: null });
      }
    } catch {
      if (request.current === id) setError(failureMessage(null));
    } finally {
      if (request.current === id) { pending.current = false; setBusy(false); }
    }
  }, [copyKey]);
  useEffect(() => {
    void call('extension_status');
    return () => { request.current++; };
  }, [call]);
  const active = status?.extension === 'active';
  const seen = active && status?.last_seen_at;
  const connected = !!(seen && status?.enabled);
  useEffect(() => {
    if (!active || !status?.enabled || error) return;
    const refresh = () => { if (!document.hidden) void call('extension_status', true); };
    const timer = window.setInterval(refresh, seen ? 15000 : 5000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [active, status?.enabled, seen, error, call]);

  return <section className="min-w-0 space-y-4 text-sm" aria-label="Extensão OperAI">
    <div className="flex items-center justify-between gap-2">
      <h2 className="flex items-center gap-2 font-display text-base font-semibold"><Puzzle className="h-5 w-5 text-primary" /> Extensão OperAI</h2>
      <Button type="button" variant="ghost" size="sm" disabled={busy} onClick={() => call('extension_status')}>
        {busy ? <Loader2 className="animate-spin" /> : <RefreshCw />} Atualizar
      </Button>
    </div>
    <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">{connected ? 'Reinstalar no Chrome' : '1. Instale a extensão no computador'}</h3>
        <span className="rounded-full border border-primary/30 px-2 py-0.5 text-xs font-medium text-primary">Versão {EXTENSION_VERSION}</span>
      </div>
      {active && !connected && <p className="text-sm">Apareceu “Serviço da extensão não publicado”? Baixe a nova versão abaixo. Se guardou a chave, use a mesma.</p>}
      <p className="text-muted-foreground">O <b>Real Simulado</b> substitui visualmente o saldo e exibe as operações nos próprios campos de histórico da 1win, sem painel flutuante. Os valores são simulados: não representam saldo disponível para saque, não enviam apostas e não movimentam dinheiro.</p>
      <Button type="button" className="h-auto min-h-10 w-full whitespace-normal" onClick={() => {
        try {
          downloadExtension();
          setDownloadError(false);
          if (instructions.current) instructions.current.open = true;
        } catch { setDownloadError(true); }
      }}><Download /> Baixar extensão para Chrome</Button>
      {downloadError && <p role="alert">Não foi possível gerar o ZIP. Recarregue a página e tente novamente.</p>}
      <details ref={instructions}>
        <summary className="cursor-pointer font-medium text-primary">Como instalar?</summary>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-muted-foreground">
          <li>Extraia o arquivo <b>OperAI-Chrome.zip</b> e guarde a pasta no computador.</li>
          <li>Digite <code className="select-all text-foreground">chrome://extensions</code> na barra de endereços do Chrome e ative o <b>Modo do desenvolvedor</b>.</li>
          <li>Se já instalou a extensão, substitua os arquivos da pasta original pelos do novo ZIP e clique em <b>Recarregar</b> no cartão do OperAI. Confira se a versão é {EXTENSION_VERSION}.</li>
          <li>Na primeira instalação, clique em <b>Carregar sem compactação</b> e selecione a pasta que contém <b>manifest.json</b>. Se tiver a extensão antiga <b>IA Roleta — 1win</b>, desative-a para não misturar as duas exibições.</li>
          <li>No menu de extensões do Chrome (ícone de quebra-cabeça), fixe <b>OperAI • Real Simulado</b> e conecte a conta no ícone. Se a chave já estiver salva, não precisa gerar outra.</li>
          <li>Recarregue a aba de <b>1win.lat</b> ou <b>1wldzp.life</b> e abra o <b>Histórico</b> dentro da <b>1win Portuguese Roulette</b> ou da <b>1win Auto Roulette</b>. As rodadas simuladas das duas mesas aparecem com o nome da mesa em cada linha.</li>
          <li>Para voltar à exibição original, remova a chave pelo ícone da extensão ou desative a extensão e recarregue a aba. Se os campos não mudarem, confira se o acesso ao site está permitido em <b>chrome://extensions</b>.</li>
        </ol>
      </details>
    </div>
    {busy && !status && <p role="status" className="text-muted-foreground">Verificando a conexão da conta…</p>}
    {error && <p role="alert" className="rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">{error}</p>}
    {status && !error && <div role="status" className="space-y-2 rounded-xl border border-border bg-muted/40 p-3">
      <div className="flex flex-wrap justify-between gap-2 font-medium">
        <span className="flex items-center gap-2"><span className={status.enabled ? 'h-2 w-2 rounded-full bg-emerald-500' : 'h-2 w-2 rounded-full bg-amber-500'} /> Real Simulado {status.enabled ? 'ativado' : 'desligado'}</span>
        <span className="flex items-center gap-2"><span className={connected ? 'h-2 w-2 rounded-full bg-emerald-500' : 'h-2 w-2 rounded-full bg-amber-500'} />
          {connected ? 'Extensão conectada' : active && !status.enabled ? 'Acesso pausado' : active ? 'Aguardando conexão' : 'Extensão não conectada'}
        </span>
      </div>
      {connected && seen && <div className="border-t border-border pt-2">
        {typeof status.balance === 'number' && <p>Saldo simulado: <strong className="tabular-nums">{currency.format(status.balance)}</strong></p>}
        <p className="text-xs text-muted-foreground">Última sincronização registrada: {lastSync(seen)}. Abra o ícone da extensão para atualizar os dados no Chrome.</p>
      </div>}
      {!status.enabled && <p className="text-xs text-muted-foreground">Ative o Real Simulado ou peça a ativação ao administrador para conectar.</p>}
      {status.extension === 'conflict' && <p>Há outra integração com chave ativa. Ela foi preservada. Fale com o suporte antes de continuar.</p>}
    </div>}
    {!connected && status?.extension !== 'conflict' && <div className="space-y-2 border-t border-border pt-3">
      <h3 className="font-semibold">2. Conecte sua conta</h3>
      {!active && <Button type="button" className="w-full" disabled={busy || !status?.enabled || !!error} onClick={() => call('extension_create')}>
        <KeyRound /> Gerar e copiar chave
      </Button>}
      {secret && <div className="space-y-2">
        <div className="flex gap-2">
          <input aria-label="Chave da extensão" className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 font-mono text-xs" readOnly value={secret} onFocus={e => e.currentTarget.select()} />
          <Button type="button" variant="outline" onClick={() => copyKey(secret, request.current)}><Copy /> Copiar</Button>
        </div>
        <p className="text-xs text-muted-foreground">Não compartilhe a chave. Ela só aparece agora, até a primeira conexão ou até fechar esta aba.</p>
      </div>}
      {active && !secret && status.enabled && <p>Já existe uma chave. Se você não a guardou, revogue e gere outra.</p>}
      <h3 className="pt-2 font-semibold">3. Abra a extensão no Chrome</h3>
      <p className="text-muted-foreground">Clique no ícone do OperAI, cole a chave e clique em <b>Conectar</b>. A confirmação aparece aqui automaticamente.</p>
    </div>}
    {notice && <p role="status" className="text-sm font-medium">{notice}</p>}
    {active && <Button type="button" variant="outline" className="w-full text-destructive" disabled={busy} onClick={() => {
      if (window.confirm('Revogar esta chave em todos os navegadores? Para conectar novamente será preciso gerar outra.')) void call('extension_revoke');
    }}>{connected ? 'Desconectar extensão' : 'Revogar chave'}</Button>}
  </section>;
}
