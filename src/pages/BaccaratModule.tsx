import { useCallback, useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Rocket, BarChart3 } from 'lucide-react';
import { BaccaratAnalytics } from '@/components/baccarat/BaccaratAnalytics';
import { toast } from 'sonner';
import { CrashShell, type CrashSection } from '@/components/crash/CrashShell';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { isBaccaratEnabled } from '@/lib/baccarat';
import { baccaratErrorText, brlToCents, fmtCents, getBaccaratRounds, getBaccaratState, newCommand, sendBaccaratCommand } from '@/lib/baccaratApi';
import { ConnectionView, EntryConditionView, GestaoView, HistoryView, OperationView, PlansView, RealLockedView, StrategiesView, TutorialView, type BacState } from '@/components/baccarat/BaccaratSections';

/** AutoBaccarat: mesmas seções do AutoCrash; o motor Demo roda na VPS. Real bloqueado. */
export default function BaccaratModule() {
  const enabled = isBaccaratEnabled();
  const [userId, setUserId] = useState('');
  const [state, setState] = useState<BacState>({});
  const [rounds, setRounds] = useState<any[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'demo' | 'real'>('demo');
  const [section, setSection] = useState<CrashSection>('op');
  const [editBank, setEditBank] = useState(false);
  const [bankInput, setBankInput] = useState('1000');

  useEffect(() => { supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? '')); }, []);
  const load = useCallback(async () => {
    try {
      const [s, r] = await Promise.all([getBaccaratState(), getBaccaratRounds(30)]);
      setState(s as BacState); setRounds(Array.isArray(r?.rounds) ? r.rounds : []); setErr(null);
    } catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => {
    if (!enabled) return;
    load();
    const t = setInterval(load, 2500);
    return () => clearInterval(t);
  }, [enabled, load]);

  const run = useCallback(async (action: string, data: Record<string, unknown>, ok: string) => {
    setBusy(true);
    try { await sendBaccaratCommand(newCommand(action, data)); if (ok) toast.success(ok); await load(); return true; }
    catch (e) { toast.error(baccaratErrorText((e as Error).message)); return false; }
    finally { setBusy(false); }
  }, [load]);

  if (!enabled) return <Navigate to="/autoroleta" replace />;

  const on = !!state.user?.enabled;
  const live = !err && !!state.feed?.live && !state.feed?.stale;
  const saveBank = async () => {
    const v = Number(bankInput.replace(',', '.'));
    if (!(v > 0)) return toast.error('Informe um saldo maior que zero.');
    if (await run('wallet', { balance_cents: brlToCents(v) }, 'Saldo Demo atualizado')) setEditBank(false);
  };

  const content = () => {
    if (section === 'tut') return <TutorialView />;
    if (section === 'conn') return <ConnectionView state={state} healthy={!err} />;
    if (section === 'analise') return <BaccaratAnalytics />;
    if (mode === 'real' && section !== 'op') return <RealLockedView />;
    if (!state.user) return <p className="text-sm text-muted-foreground">{err ? baccaratErrorText(err) : 'Carregando…'}</p>;
    switch (section) {
      case 'strat': return <StrategiesView state={state} run={run} busy={busy} />;
      case 'hist': return <HistoryView state={state} />;
      case 'gestao': return <GestaoView state={state} run={run} busy={busy} />;
      case 'masaniello': return <PlansView state={state} run={run} busy={busy} />;
      case 'entry': return <EntryConditionView state={state} run={run} busy={busy} />;
      default: return <OperationView state={state} rounds={rounds} run={run} busy={busy} onGo={setSection} onEditBank={() => setEditBank(true)} real={mode === 'real'} />;
    }
  };

  return <CrashShell title="AutoBaccarat" userId={userId} mode={mode} onModeChange={setMode} section={section} onSectionChange={setSection}
    extraSections={[{ id: 'analise', label: 'Análise', icon: BarChart3 }]}
    extraNav={[{ key: 'crash', label: 'AutoCrash', icon: Rocket, to: '/autoroleta/crash' }]}
    status={mode === 'real' ? { text: 'Real indisponível', tone: 'text-muted-foreground' } : on ? { text: 'Sistema ligado · Demo', tone: 'text-success' } : { text: 'Sistema desligado', tone: 'text-muted-foreground' }}
    conn={live ? { text: 'Mesa ao vivo', dot: 'bg-success' } : { text: 'Sem sinal da mesa', dot: 'bg-destructive' }}
    balanceLabel={mode === 'real' ? 'Saldo 1win' : 'Banca Demo'} balance={mode === 'real' ? '—' : fmtCents(state.user?.balance)}>
    <div className="space-y-4">
      {err && state.user && <p className="rounded-xl border border-destructive/50 p-3 text-sm text-destructive">{baccaratErrorText(err)}</p>}
      {content()}
    </div>
    <Dialog open={editBank} onOpenChange={setEditBank}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader><DialogTitle>Editar saldo Demo</DialogTitle></DialogHeader>
        <p className="text-xs text-muted-foreground">Salvar começa uma nova sessão com esse saldo. O histórico continua salvo.</p>
        <Input inputMode="decimal" value={bankInput} onChange={(e) => setBankInput(e.target.value)} />
        <Button disabled={busy} onClick={saveBank}>Salvar saldo</Button>
      </DialogContent>
    </Dialog>
  </CrashShell>;
}
