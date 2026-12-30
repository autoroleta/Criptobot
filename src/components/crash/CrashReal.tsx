import { useCallback, useEffect, useState } from 'react';
import { Copy, Power, RefreshCw, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { CRASH_GAME_LABELS, type CrashGame } from '@/lib/crashBets';
import { cn } from '@/lib/utils';
import { CrashOperation, type FeedRow, type OpStrat } from '@/components/crash/CrashOperation';
import { CrashOperationStatus } from '@/components/crash/CrashPanels';
import type { LiveGame } from '@/lib/crashLive';

const db = supabase as unknown as { from: (t: string) => any; rpc: (f: string, a?: Record<string, unknown>) => Promise<{ data: any; error: any }>; channel: typeof supabase.channel; removeChannel: typeof supabase.removeChannel };
const money = (v: number | null | undefined) => v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const gameLabel = (g: string) => CRASH_GAME_LABELS[g as CrashGame] ?? g;
const num = (s: string) => { const n = Number(s.replace(',', '.')); return s.trim() && Number.isFinite(n) ? n : null; };

type Settings = { enabled: boolean; consent_at?: string | null; main_stake: number; gale_multiplier: number; max_gales: number; stop_win: number | null; stop_loss: number | null; session_profit: number; stopped_reason: string | null } | null;
type RealOp = { id: string; strategy_name: string | null; game: string; gale_step: number; stake: number; auto_cash_out: number; status: string; crash: number | null; result: string | null; profit: number | null; error: string | null; created_at: string };
type Strat = { id: string; name: string; game: string; mode: string; active: boolean; stake: number; gales: number; gale_multiplier: number; pending: Record<string, unknown>; slots: Array<{ autoCashOut: number }>; stats_entries?: number; stats_wins?: number };
type Preview = { hash: string; block_reason: string | null; balance: number | null; balance_at: string | null };

const BLOCK: Record<string, string> = {
  em_teste: 'O Real do AutoCrash ainda está em teste e não foi liberado para sua conta.',
  real_access: 'Seu acesso ao modo Real não está liberado.',
  conta_1win: 'Conecte sua conta 1win na Roleta para usar o Real.',
};
export const REAL_STATUS_LABELS: Record<string, string> = {
  claimed: 'Preparando', sending: 'Enviando', sent: 'Enviada', queued: 'Na fila da próxima rodada', uncertain: 'Aguardando confirmação da 1win',
  settled: 'Concluída', rejected: 'Recusada pela 1win', unsent: 'Não enviada', unfunded: 'Saldo insuficiente', review: 'Sem resultado da 1win (arquivada)',
};
const STOP: Record<string, string> = { stop_win: 'Stop Win atingido', stop_loss: 'Stop Loss atingido', saldo_insuficiente: 'Saldo insuficiente na 1win' };

export function useCrashReal() {
  const [settings, setSettings] = useState<Settings>(null);
  const [ops, setOps] = useState<RealOp[]>([]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const load = useCallback(async () => {
    const uid = (await supabase.auth.getUser()).data.user?.id ?? '';
    const [s, o, p] = await Promise.all([
      db.from('iautobet_crash_real_settings').select('*').eq('user_id', uid).maybeSingle(),
      db.from('iautobet_crash_real_operations').select('id,strategy_id,slot,strategy_name,game,gale_step,stake,auto_cash_out,status,crash,result,profit,error,created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(200),
      db.rpc('get_iautobet_crash_real_preview'),
    ]);
    setSettings((s.data ?? null) as Settings); setOps((o.data ?? []) as RealOp[]); setPreview((p.data ?? null) as Preview | null);
  }, []);
  useEffect(() => {
    load();
    const ch = db.channel('crash-real').on('postgres_changes', { event: '*', schema: 'public', table: 'iautobet_crash_real_operations' }, load).subscribe();
    const t = setInterval(load, 15000);
    return () => { db.removeChannel(ch); clearInterval(t); };
  }, [load]);
  return { settings, ops, preview, reload: load };
}

export function CrashRealRefresh({ real }: { real: ReturnType<typeof useCrashReal> }) {
  const { toast } = useToast();
  const refresh = async () => {
    const { error } = await supabase.functions.invoke('iautobet-native-connect', { body: { action: 'balance' } });
    if (error) toast({ title: 'Não foi possível atualizar o saldo da 1win.', variant: 'destructive' });
    real.reload();
  };
  return <>
    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={refresh} aria-label="Atualizar saldo"><RefreshCw className="h-3.5 w-3.5" /></Button>
  </>;
}

function CrashRealPower({ real }: { real: ReturnType<typeof useCrashReal> }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const on = !!real.settings?.enabled;
  const block = real.preview?.block_reason;
  const turn = async (v: boolean) => {
    setBusy(true);
    const { data: p } = v ? await db.rpc('get_iautobet_crash_real_preview') : { data: null };
    const { error } = await db.rpc('set_iautobet_crash_real_enabled', { p_on: v, p_hash: p?.hash ?? null, p_accept: v ? ack : false });
    setBusy(false); setOpen(false); setAck(false);
    if (error) return toast({ title: error.message, variant: 'destructive' });
    toast({ title: v ? 'Modo Real ligado.' : 'Modo Real desligado. Gales em andamento terminam.' });
    real.reload();
  };
  return <>
    <Button size="sm" disabled={busy || (!on && !!block)} variant={on ? 'destructive' : 'default'} onClick={() => on ? turn(false) : setOpen(true)} aria-pressed={on}>
      <Power className="mr-1 h-4 w-4" />{on ? 'Desligar sistema Real' : 'Ligar sistema Real'}</Button>
    {block && <p className="w-full text-xs text-warning">{BLOCK[block] ?? block}</p>}
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setAck(false); }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader><DialogTitle>Ativar modo Real</DialogTitle>
          <DialogDescription>Você está prestes a ativar o modo Real. As operações serão executadas com dinheiro real na sua conta 1win. Deseja continuar?</DialogDescription></DialogHeader>
        <label className="flex items-start gap-2 text-sm"><Checkbox checked={ack} onCheckedChange={(v) => setAck(v === true)} className="mt-0.5" />
          Estou ciente de que as entradas usarão o saldo real da minha conta 1win.</label>
        <DialogFooter className="gap-2"><Button variant="outline" onClick={() => setOpen(false)}>Cancelar</Button>
          <Button disabled={!ack || busy} onClick={() => turn(true)}>Ativar modo Real</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  </>;
}

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={cn('rounded-2xl border border-border bg-card/80 p-4', className)}>{children}</section>;
}

function RealOps({ ops, limit }: { ops: RealOp[]; limit?: number }) {
  const list = limit ? ops.slice(0, limit) : ops;
  if (!list.length) return <p className="text-sm text-muted-foreground">Nenhuma entrada Real ainda.</p>;
  return <ul className="space-y-2">{list.map((o) => <li key={o.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-border p-2 text-xs">
    <span className="rounded bg-success px-1.5 py-0.5 text-[10px] font-black text-success-foreground">REAL</span>
    <span className="font-semibold">{gameLabel(o.game)}</span>
    <span className="min-w-0 flex-1 truncate text-muted-foreground" title={o.strategy_name ?? ''}>{o.strategy_name}</span>
    <span>{o.gale_step > 0 ? `Gale ${o.gale_step}` : 'Entrada'}</span>
    <span className="font-mono">{money(o.stake)} · {Number(o.auto_cash_out).toFixed(2)}x</span>
    {o.crash != null && <span className="font-mono text-muted-foreground">vela {Number(o.crash).toFixed(2)}x</span>}
    <span className={cn('font-bold', o.result === 'win' ? 'text-success' : o.result === 'loss' ? 'text-destructive' : 'text-muted-foreground')}>
      {o.result ? `${o.result === 'win' ? 'WIN' : 'LOSS'} ${money(o.profit)}` : REAL_STATUS_LABELS[o.status] ?? o.status}</span>
    <span className="text-muted-foreground">{new Date(o.created_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
  </li>)}</ul>;
}

export function CrashRealSection({ section, real, strats, onChanged, game, live, fallbackHistory, onGo, apOn = false, apGames = [] }: { apOn?: boolean; apGames?: string[]; section: string; real: ReturnType<typeof useCrashReal>; strats: Strat[]; onChanged: () => void;
  game: CrashGame; live?: LiveGame; fallbackHistory: number[]; onGo: (t: 'hist' | 'strat') => void }) {
  const realOn = !!real.settings?.enabled;
  if (section === 'hist') return <Card><RealOps ops={real.ops} /></Card>;
  const open = real.ops.filter((o) => ['claimed', 'sending', 'sent', 'queued', 'uncertain'].includes(o.status));
  const stake = Number(real.settings?.main_stake ?? 1);
  const realStrats = strats.filter((s) => s.mode !== 'real').map((s) => { const o = open.find((x) => (x as { strategy_id?: string }).strategy_id === s.id);
    return { ...s, stake, gales: Math.min(Number(s.gales ?? 0), Number(real.settings?.max_gales ?? 0)), gale_multiplier: Number(real.settings?.gale_multiplier ?? s.gale_multiplier ?? 2), pending: o ? { [String((o as { slot?: number }).slot ?? 0)]: { step: o.gale_step } } : {} }; }) as unknown as OpStrat[];
  const consentAt = (real.settings as { consent_at?: string } | null)?.consent_at ?? '1970-01-01';
  const feed: FeedRow[] = real.ops.map((o) => ({ id: o.id, strategy_id: (o as { strategy_id?: string }).strategy_id ?? null, game: o.game, slot: (o as { slot?: number }).slot ?? 0,
    result: o.result as 'win' | 'loss', profit: Number(o.profit ?? 0), created_at: o.created_at, stake: Number(o.stake), auto_cash_out: Number(o.auto_cash_out),
    crash: o.crash != null ? Number(o.crash) : undefined, strategy_name: o.strategy_name, gale_step: o.gale_step, statusLabel: REAL_STATUS_LABELS[o.status] ?? o.status }) as FeedRow);
  const sessionOps = feed.filter((o) => o.result && o.created_at >= consentAt);
  return <CrashOperation game={game} live={live} fallbackHistory={fallbackHistory} strats={realStrats} ops={feed} sessionOps={sessionOps}
    stopWin={!real.settings?.enabled && real.settings?.stopped_reason === 'stop_win' ? sessionOps.reduce((a, o) => a + Number(o.profit), 0) : null}
    wallet={null} limits={real.settings ? { stop_win: real.settings.stop_win, stop_loss: real.settings.stop_loss } : null}
    real={{ balance: real.preview?.balance != null ? Number(real.preview.balance) : null, refresh: <CrashRealRefresh real={real} /> }}
    toolbar={<CrashOperationStatus real demoOn={realOn} strats={realStrats as never} game={game} apOn={apOn} apGames={apGames} stoppedReason={real.settings?.stopped_reason} onGo={onGo}
      powerSlot={<CrashRealPower real={real} />} />} />;
}
