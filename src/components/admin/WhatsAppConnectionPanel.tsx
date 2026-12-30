import { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { supabase } from '@/integrations/supabase/client';
import { edgeErrorMessage } from '@/lib/edgeError';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { CheckCircle2, Copy, Loader2, LogOut, MessageCircle, QrCode, RefreshCw, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

type State = 'open' | 'close' | 'connecting' | 'unknown';
type Status = { state: State; connected: boolean; instanceName: string; phone?: string | null; pushName?: string | null; updatedAt: string };
type Qr = { src: string; pairingCode?: string; count?: number; at: number };

const QR_TTL_MS = 40_000;
const POLL_MS = 4_000;
const LABEL: Record<State, string> = { open: 'Conectado', close: 'Desconectado', connecting: 'Conectando', unknown: 'Erro' };
const DOT: Record<State, string> = { open: 'bg-success', close: 'bg-destructive', connecting: 'bg-warning', unknown: 'bg-destructive' };

async function call(action: 'status' | 'connect' | 'logout') {
  const { data, error } = await supabase.functions.invoke('evolution-admin', { body: { action } });
  if (error || !data?.ok) throw new Error(error ? await edgeErrorMessage(error, '') : data?.error || '');
  return data;
}

async function toQrSrc(q: { base64?: string; code?: string }): Promise<string | null> {
  if (q.base64) {
    if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=]+$/.test(q.base64)) return q.base64;
    if (/^[A-Za-z0-9+/=]+$/.test(q.base64)) return `data:image/png;base64,${q.base64}`;
  }
  if (q.code) return QRCode.toDataURL(q.code, { width: 320, margin: 1 });
  return null;
}

const fmtPhone = (p: string) => p.length >= 12 ? `+${p.slice(0, 2)} (${p.slice(2, 4)}) ${p.slice(4, -4)}-${p.slice(-4)}` : p;

export function WhatsAppConnectionPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | 'status' | 'connect' | 'logout'>(null);
  const [qr, setQr] = useState<Qr | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [justConnected, setJustConnected] = useState(false);
  const [now, setNow] = useState(Date.now());
  const lock = useRef(false);
  const alive = useRef(true);

  const refresh = useCallback(async (silent = false) => {
    if (!silent) { if (lock.current) return; lock.current = true; setBusy('status'); }
    try {
      const s = await call('status') as Status;
      if (!alive.current) return;
      setStatus(s); setError(null);
      if (s.connected) setQr(prev => { if (prev) { setJustConnected(true); toast.success('WhatsApp conectado.'); } return null; });
    } catch (e) {
      if (!alive.current) return;
      const msg = (e as Error).message;
      setError(/configurada/.test(msg) ? 'A Evolution API não está configurada.' : 'Não foi possível consultar a conexão.');
    } finally { if (!silent) { lock.current = false; if (alive.current) setBusy(null); } }
  }, []);

  const connect = useCallback(async () => {
    if (lock.current) return; lock.current = true; setBusy('connect'); setJustConnected(false);
    try {
      const r = await call('connect');
      if (!alive.current) return;
      if (r.state === 'open' || !r.qrcode) { setQr(null); await refresh(true); return; }
      const src = await toQrSrc(r.qrcode);
      if (!src) throw new Error('qr');
      setQr({ src, pairingCode: r.qrcode.pairingCode, count: r.qrcode.count, at: Date.now() });
      setStatus(s => s ? { ...s, state: 'connecting', connected: false } : s);
      setError(null);
    } catch (e) {
      if (!alive.current) return;
      const msg = (e as Error).message;
      setError(/configurada/.test(msg) ? 'A Evolution API não está configurada.' : 'Não foi possível gerar o QR Code.');
      setQr(null);
    } finally { lock.current = false; if (alive.current) setBusy(null); }
  }, [refresh]);

  const logout = async () => {
    if (lock.current) return; lock.current = true; setBusy('logout');
    try { await call('logout'); toast.success('WhatsApp desconectado.'); setQr(null); setJustConnected(false); }
    catch { toast.error('Não foi possível desconectar o WhatsApp.'); }
    finally { lock.current = false; setBusy(null); setConfirmOpen(false); void refresh(true); }
  };

  useEffect(() => { alive.current = true; void refresh(); return () => { alive.current = false; setQr(null); }; }, [refresh]);

  // Polling apenas com QR visível / conectando.
  const polling = !!qr || status?.state === 'connecting';
  useEffect(() => {
    if (!polling) return;
    const t = window.setInterval(() => { setNow(Date.now()); void refresh(true); }, POLL_MS);
    return () => window.clearInterval(t);
  }, [polling, refresh]);

  // Renova o QR uma vez quando expira (sem loop agressivo: no máximo a cada QR_TTL_MS).
  const remaining = qr ? Math.max(0, Math.ceil((qr.at + QR_TTL_MS - now) / 1000)) : 0;
  useEffect(() => { if (qr && remaining === 0 && !lock.current) void connect(); }, [qr, remaining, connect]);
  useEffect(() => { if (!qr) return; const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, [qr]);

  const state: State = status?.state ?? 'unknown';
  const connected = !!status?.connected;

  return (
    <TooltipProvider>
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <Card className="p-4 sm:p-5">
          {!status && !error ? (
            <div className="space-y-3"><div className="h-5 w-32 animate-pulse rounded bg-muted" /><div className="h-8 w-48 animate-pulse rounded bg-muted" /><div className="h-4 w-64 animate-pulse rounded bg-muted" /></div>
          ) : (
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary/15 text-primary"><MessageCircle className="h-5 w-5" /></div>
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase text-muted-foreground">WhatsApp</p>
                  <div className="mt-0.5 flex items-center gap-2">
                    <span className={cn('h-2.5 w-2.5 rounded-full', error ? 'bg-destructive' : DOT[state])} aria-hidden />
                    <h2 className="text-xl font-semibold">{error ? 'Erro' : LABEL[state]}</h2>
                  </div>
                  {status && <dl className="mt-2 space-y-0.5 text-xs text-muted-foreground">
                    <div>Instância: <span className="text-foreground">{status.instanceName}</span></div>
                    {connected && status.phone && <div className="flex items-center gap-1">Número: <span className="text-foreground">{fmtPhone(status.phone)}</span>
                      <Tooltip><TooltipTrigger asChild><Button variant="ghost" size="icon" className="h-6 w-6" aria-label="Copiar número" onClick={() => { void navigator.clipboard.writeText(status.phone!); toast.success('Número copiado.'); }}><Copy className="h-3 w-3" /></Button></TooltipTrigger><TooltipContent>Copiar número</TooltipContent></Tooltip></div>}
                    {connected && status.pushName && <div>Nome: <span className="text-foreground">{status.pushName}</span></div>}
                    <div>Última atualização: {new Date(status.updatedAt).toLocaleString('pt-BR')}</div>
                  </dl>}
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Button variant="outline" size="sm" disabled={!!busy} onClick={() => void refresh()}>{busy === 'status' ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}Atualizar status</Button>
                {!connected && !qr && !error?.includes('configurada') && <Button size="sm" disabled={!!busy} onClick={() => void connect()}>{busy === 'connect' ? <Loader2 className="h-4 w-4 animate-spin" /> : <QrCode className="h-4 w-4" />}{status?.state === 'close' && status ? 'Conectar WhatsApp' : 'Gerar novo QR Code'}</Button>}
              </div>
            </div>
          )}
          {error && <div role="alert" className="mt-4 flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm"><AlertTriangle className="h-4 w-4 shrink-0 text-destructive" /><span className="flex-1">{error}</span><Button size="sm" variant="outline" disabled={!!busy} onClick={() => void refresh()}>Tentar novamente</Button></div>}
          {justConnected && connected && <div className="mt-4 flex items-center gap-2 rounded-md border border-success/40 bg-success/10 p-3 text-sm"><CheckCircle2 className="h-4 w-4 text-success" />WhatsApp conectado com sucesso.</div>}
        </Card>

        {qr && !connected && (
          <Card className="flex flex-col items-center gap-3 p-5 text-center">
            <img src={qr.src} alt="QR Code para conectar o WhatsApp" className="h-64 w-64 rounded-md bg-white p-2 sm:h-72 sm:w-72" />
            <p className="max-w-sm text-sm">No WhatsApp, abra <strong>Aparelhos conectados → Conectar aparelho</strong> e escaneie o QR Code.</p>
            {qr.pairingCode && <p className="text-xs text-muted-foreground">Código de pareamento: <span className="font-mono text-foreground">{qr.pairingCode}</span></p>}
            <p className="text-xs text-muted-foreground" role="status">{remaining > 0 ? `O QR Code é renovado em ${remaining}s` : 'Renovando QR Code…'} · aguardando leitura</p>
          </Card>
        )}

        {connected && (
          <Card className="flex flex-col gap-3 border-destructive/30 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div><p className="text-sm font-medium">Desconectar aparelho</p><p className="text-xs text-muted-foreground">Encerra apenas a sessão do WhatsApp. A instância, o histórico e as configurações são mantidos.</p></div>
            <Tooltip><TooltipTrigger asChild><Button variant="destructive" size="sm" disabled={!!busy} onClick={() => setConfirmOpen(true)}><LogOut className="h-4 w-4" />Desconectar WhatsApp</Button></TooltipTrigger><TooltipContent>Exige confirmação</TooltipContent></Tooltip>
          </Card>
        )}

        <AlertDialog open={confirmOpen} onOpenChange={o => busy !== 'logout' && setConfirmOpen(o)}>
          <AlertDialogContent>
            <AlertDialogHeader><AlertDialogTitle>Desconectar WhatsApp?</AlertDialogTitle><AlertDialogDescription>Isso desconecta o aparelho atual da instância {status?.instanceName || 'OPERAI'}. O atendimento via WhatsApp ficará indisponível até uma nova conexão.</AlertDialogDescription></AlertDialogHeader>
            <AlertDialogFooter><AlertDialogCancel disabled={busy === 'logout'}>Cancelar</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" disabled={busy === 'logout'} onClick={e => { e.preventDefault(); void logout(); }}>{busy === 'logout' && <Loader2 className="h-4 w-4 animate-spin" />}Desconectar</AlertDialogAction></AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </TooltipProvider>
  );
}
