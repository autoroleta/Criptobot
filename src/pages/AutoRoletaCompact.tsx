import { registerWithWhatsapp } from '@/lib/whatsappOtp';
import { ConfirmAccountModal } from '@/components/roleta/ConfirmAccountModal';
import { PasswordInput } from '@/components/ui/password-input';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, BrainCircuit, CheckCircle2, ExternalLink, Gauge, Loader2, LockKeyhole, Power, RefreshCw, Settings2, UserPlus } from 'lucide-react';
import { z } from 'zod';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { isDefinitiveAuthError } from '@/lib/authCheck';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { AutoRoletaRegisterModal, type AutoRoletaRegistration } from '@/components/roleta/AutoRoletaRegisterModal';
import { syncWhatsappSupportOptIn, whatsappOptInSignupMetadata } from '@/lib/whatsappSupportOptIn';
import { AutoRoletaShell, type AutoRoletaSection } from '@/components/roleta/AutoRoletaShell';
import { AutoRoletaOverview } from '@/components/roleta/AutoRoletaOverview';
import { AutoRoletaRealConnection } from '@/components/roleta/AutoRoletaRealConnection';
import { AutoRoletaManagement } from '@/components/roleta/AutoRoletaManagement';
import { AutomatoOperationsFeed } from '@/components/roleta/AutomatoOperationsFeed';
import { EntryFamilyRanking } from '@/components/roleta/EntryFamilyRanking';
import { AutomatoBalanceChart } from '@/components/roleta/AutomatoBalanceChart';
import { useAutomato, type AutomatoConfig } from '@/hooks/useAutomato';
import { useAutoBot } from '@/hooks/useAutoBot';
import { useDemoManagement } from '@/hooks/useDemoManagement';
import { useAutoStrategies, type AutoMode, type BetTargetType, type ManagementScope } from '@/hooks/useAutoStrategies';
import { useAutoStrategyGenerators } from '@/hooks/useAutoStrategyGenerators';
import { DemoAutomaticStrategies } from '@/components/roleta/DemoAutomaticStrategies';
import { EntryKindPicker, type EntryKind } from '@/components/roleta/EntryKindPicker';
import { useDemoReport } from '@/hooks/useDemoReport';
import { useRealReport } from '@/hooks/useRealReport';
import { realDisplayBalance } from '@/lib/realBalanceDisplay';
import { useTutorialHistory } from '@/hooks/useTutorialHistory';
import { useRoletaTables } from '@/hooks/useRoletaTables';
import { betSummaryLabel, betTargetLabel } from '@/lib/automatoBetTargets';
import { formatBRL, friendlyTableName } from '@/lib/automatoFormat';
import { groupAutomatoOperations, operationScoreboard, type OperationEvent } from '@/lib/automatoOperations';
import { cn } from '@/lib/utils';
import { deriveBotState, deriveGeneratorState, deriveRobotConnection, deriveStrategyState } from '@/lib/autoRoletaUiState';
import { AutoRoletaMark } from '@/components/roleta/AutoRoletaLogo';
import { OperationSchedules, StrategyTimeEntries } from '@/components/roleta/OperationSchedules';
import { isBacBoIdentity, isFreshVerification } from '@/lib/rouletteCatalog';

import { OperaiLogin } from '@/components/roleta/OperaiLogin';
export default function AutoRoletaCompact() {
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authRetry, setAuthRetry] = useState(0);
  const [mode, setMode] = useState<AutoMode>('demo');
  const [activationConfirmOpen, setActivationConfirmOpen] = useState(false);
  const [selectedStrategyId, setSelectedStrategyId] = useState<string>('global');
  const [managementScope, setManagementScope] = useState<ManagementScope>('global');
  const [managementDraft, setManagementDraft] = useState<AutomatoConfig | null>(null);
  const [savingManagement, setSavingManagement] = useState(false);
  const [generatorTarget, setGeneratorTarget] = useState<BetTargetType>('outside');
  const [generatorTables, setGeneratorTables] = useState<string[]>([]);
  const [openPanels, setOpenPanels] = useState<string[]>([]);
  const [section, setSection] = useState<AutoRoletaSection>('overview');
  const [realAccount, setRealAccount] = useState<{ balance: number | null; balanceConfirmedAt: string | null } | null>(null);
  const [historyView, setHistoryView] = useState<'live' | 'tutorial'>('live');

  const automato = useAutomato(userId);
  const demoManagement = useDemoManagement(userId);
  const autoBot = useAutoBot(userId, mode);
  const otherBot = useAutoBot(userId, mode === 'demo' ? 'real' : 'demo');
  const strategiesState = useAutoStrategies(userId, mode);
  const generatorsState = useAutoStrategyGenerators(userId, mode);
  const entryKinds = generatorsState.entryKinds;
  const setEntryKinds = (k: EntryKind[]) => { void generatorsState.syncEntryKinds(k).then(ok => { if (!ok) toast.error('Não foi possível salvar os tipos neste modo.'); }); };
  const demoReport = useDemoReport(userId);
  const tutorial = useTutorialHistory(userId, mode);
  const showingTutorial = historyView === 'tutorial' && Boolean(tutorial);
  const realReport = useRealReport(userId, mode === 'real', strategiesState.strategies);
  const { tables, isLoading: tablesLoading } = useRoletaTables(userId);

  useEffect(() => {
    let active = true;
    const validationTimer = window.setTimeout(() => {
      if (active) setAuthError('A confirmação do acesso está demorando. Seus dados estão preservados.');
    }, 8_000);
    void supabase.auth.getSession().then(({ data }) => { if (active && data.session?.user) setUserId(data.session.user.id); });
    void supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return;
      window.clearTimeout(validationTimer);
      if (error) {
        if (isDefinitiveAuthError(error)) { setAuthError(null); setUserId(null); void supabase.auth.signOut({ scope: 'local' }).catch(() => undefined); return; }
        setAuthError('Não foi possível confirmar sua sessão agora. Seus dados estão preservados.');
        return;
      }
      setAuthError(null);
      setUserId(data.user?.id ?? null);
    }).catch(() => {
      window.clearTimeout(validationTimer);
      if (active) setAuthError('Não foi possível confirmar sua sessão agora. Seus dados estão preservados.');
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => { if (active) setUserId(session?.user.id ?? null); });
    return () => { active = false; window.clearTimeout(validationTimer); subscription.unsubscribe(); };
  }, [authRetry]);

  useEffect(() => { if (userId) void syncWhatsappSupportOptIn(); }, [userId]);

  useEffect(() => {
    setSelectedStrategyId('global');
    setManagementScope('global');
    setManagementDraft({ ...(mode === 'demo' ? demoManagement.config : automato.config), auto_enabled: false });
  }, [mode, automato.config, demoManagement.config]);

  useEffect(() => {
    if (!userId || generatorsState.loading) return;
    const enabled = generatorsState.generators.filter((item) => item.enabled).map((item) => item.tableName);
    setGeneratorTables(enabled);
  }, [generatorsState.generators, generatorsState.loading, mode, userId]);

  const selectedStrategy = strategiesState.strategies.find((strategy) => strategy.id === selectedStrategyId) ?? null;
  const globalConfig = mode === 'demo' ? demoManagement.config : automato.config;
  const chooseManagement = (value: string) => {
    setSelectedStrategyId(value);
    const strategy = strategiesState.strategies.find((item) => item.id === value);
    if (!strategy) { setManagementScope('global'); setManagementDraft({ ...globalConfig, auto_enabled: false }); return; }
     setManagementScope(strategy.origin === 'automatic' ? 'global' : strategy.managementScope);
     setManagementDraft({ ...(strategy.origin === 'automatic' || strategy.managementScope === 'global' ? globalConfig : strategy.config), auto_enabled: false });
  };
  function updateManagement<K extends keyof AutomatoConfig>(key: K, value: AutomatoConfig[K]) { setManagementDraft((current) => ({ ...(current ?? globalConfig), [key]: value })); }
   const realSessionOperations = realReport.financialOperations.filter((operation) => autoBot.session?.startedAt && Date.parse(operation.startedAt) >= Date.parse(autoBot.session.startedAt));
   const modeProfit = mode === 'demo' ? demoReport.wallet.sessionProfit : realSessionOperations.reduce((sum, operation) => sum + operation.profit, 0);
   // Saldo real após a última operação consolidada (não oscila na entrada).
   const lastSettledRealBalance = realSessionOperations.length
     ? realSessionOperations.reduce((a, b) => (Date.parse(b.startedAt) >= Date.parse(a.startedAt) ? b : a)).balance
     : null;
   const modeBalance = mode === 'demo'
     ? demoReport.wallet.currentBalance
     : realDisplayBalance({ userId, hasActiveSession: Boolean(autoBot.session?.startedAt), lastSettledBalance: lastSettledRealBalance, sessionBaseBalance: autoBot.session?.startingBalance ?? null, liveBalance: realAccount?.balance });
  const readyStrategies = strategiesState.strategies.filter((strategy) => strategy.ready && strategy.lifecycle === 'active' && (strategy.origin === 'manual' || autoBot.automaticStrategiesEnabled === true));
  const liveTables = tables.filter((table) => table.catalog_supported && !isBacBoIdentity(table.external_id) && table.status !== 'offline' && Boolean(table.gateway_roulette && table.real_handshake_confirmed_at) && isFreshVerification(table.feed_confirmed_at));

  const demoEvents = useMemo<OperationEvent[]>(() => strategiesState.activity.map((item) => {
    const strategy = strategiesState.strategies.find((entry) => entry.id === item.strategy_id);
    return { ...item, strategy_name: strategy?.name ?? 'Estratégia ativa', bet_label: strategy ? betSummaryLabel(strategy.betItems, strategy.betTargetType) : null, bet_target_type: strategy?.betTargetType ?? 'exact_numbers' };
  }), [strategiesState.activity, strategiesState.strategies]);
  const liveDemoOperations = useMemo(() => groupAutomatoOperations(demoEvents), [demoEvents]);
  const operations = useMemo(() => {
     if (mode === 'real') return realReport.operations;
    const liveIds = new Set(liveDemoOperations.map((operation) => operation.id));
    return [...liveDemoOperations, ...demoReport.operations.filter((operation) => !liveIds.has(operation.id))];
   }, [demoReport.operations, liveDemoOperations, mode, realReport.operations]);
  const openOperation = (mode === 'demo' ? liveDemoOperations : realReport.operations).find((operation) => operation.status === 'running' || operation.status === 'pending');
  const connectionState = deriveRobotConnection();
  const generatorState = deriveGeneratorState(generatorsState.generators);
  const botState = deriveBotState({ mode, enabled: autoBot.enabled, readyCount: readyStrategies.length, openOperation, realAccess: true, connection: connectionState, error: autoBot.error, limitPaused: Boolean(autoBot.session?.stopReason && !autoBot.enabled), limitReason: autoBot.session?.stopReason, automaticStrategiesEnabled: autoBot.automaticStrategiesEnabled, automaticReadyCount: strategiesState.strategies.filter((strategy) => strategy.origin === 'automatic' && strategy.ready && strategy.lifecycle === 'active').length });
  const setGeneratorSelection = (next: string[]) => {
    setGeneratorTables(next);
  };
  const toggleBot = async () => {
    const next = !autoBot.enabled;
    if (mode === 'real' && next) { toast('Confirme a ativação com dinheiro real na área Conta 1win.'); return; }
    if (next && otherBot.enabled) { setActivationConfirmOpen(true); return; }
    const ok = await autoBot.setBotEnabled(next);
    if (ok.ok) toast.success(next ? 'Bot ligado.' : 'Bot desligado.'); else toast.error(ok.message);
  };
  const saveManagement = async () => {
    if (!managementDraft) return;
    setSavingManagement(true);
    if (selectedStrategyId === 'global') {
      const result = mode === 'demo'
        ? await demoManagement.save({ ...managementDraft, auto_enabled: false, max_per_round: 0 })
        : await automato.save({ ...managementDraft, auto_enabled: false });
      if (!result.ok) toast.error(result.message); else toast.success('Configuração global salva.');
     } else if (selectedStrategy && selectedStrategy.origin === 'manual') {
      const result = await strategiesState.saveStrategy({ ...selectedStrategy, managementScope, config: { ...managementDraft, auto_enabled: false } });
      if (!result.ok) toast.error(result.message); else toast.success('Configuração da estratégia salva.');
    }
    setSavingManagement(false);
  };
  const toggleGenerator = async () => {
    if (generatorsState.generators.some((item) => item.enabled)) {
      if (await generatorsState.pauseAll()) toast.success('Gerador automático pausado.'); else toast.error('Não foi possível pausar o gerador.');
      return;
    }
    if (generatorTables.length === 0) { toast.error('Escolha pelo menos uma roleta.'); return; }
    const result = await generatorsState.enableForTables(generatorTables, Number(modeBalance ?? 1), { ...globalConfig, auto_enabled: false }, generatorTarget, entryKinds);
    if (result.ok) toast.success('Gerador automático ligado.'); else toast.error(result.message);
  };
  const toggleAutomaticStrategies = async (enabled: boolean) => {
    const result = await autoBot.setAutomaticStrategiesEnabled(enabled);
    if (!result.ok) { toast.error(result.message); return; }
    await strategiesState.reload();
    toast.success(enabled ? 'Estratégias automáticas ativadas.' : 'Estratégias automáticas desativadas.');
  };



  if (userId === undefined) return <div className="roleta-theme flex min-h-[100svh] items-center justify-center bg-background px-4 text-foreground">{authError ? <div className="w-full max-w-sm border border-border bg-card/60 p-5 text-center"><AlertTriangle className="mx-auto h-6 w-6 text-warning" /><h1 className="mt-3 font-display text-lg font-semibold">Acesso temporariamente indisponível</h1><p className="mt-2 text-sm text-muted-foreground">{authError}</p><Button className="mt-4 w-full" onClick={() => { setAuthError(null); setAuthRetry((value) => value + 1); }}><RefreshCw />Tentar novamente</Button><Button variant="outline" className="mt-2 w-full" onClick={() => { setAuthError(null); setUserId(null); void supabase.auth.signOut({ scope: 'local' }).catch(() => undefined); }}>Entrar novamente</Button></div> : <div className="text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" /><p className="mt-3 text-sm text-muted-foreground">Confirmando seu acesso…</p></div>}</div>;
  if (!userId) return <OperaiLogin compact />;

  const generatorEnabled = generatorsState.generators.some((item) => item.enabled);
  const latestOperation = openOperation ?? operations.find((operation) => mode !== 'real' || !operation.stale) ?? null;
  const openPanel = (name: string) => {
    setOpenPanels((current) => current.includes(name) ? current : [...current, name]);
    window.setTimeout(() => document.getElementById(`compact-${name}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  return <AutoRoletaShell userId={userId} mode={mode} onModeChange={(nextMode) => { setHistoryView('live'); setRealAccount(null); setMode(nextMode); }} section={section} onSectionChange={(nextSection) => { setSection(nextSection); if (['management', 'strategies', 'operations'].includes(nextSection)) setOpenPanels([nextSection === 'operations' ? 'history' : nextSection]); }} botState={botState} balanceLabel={mode === 'demo' ? 'Banca Demo' : 'Banca Real'} balance={modeBalance == null ? 'Saldo não confirmado' : formatBRL(modeBalance)} compact onSignedOut={() => { setRealAccount(null); setHistoryView('live'); setUserId(null); }}>
    {mode === 'real' && <div hidden={section !== 'overview'}><AutoRoletaRealConnection userId={userId} enabled={autoBot.enabled} busy={autoBot.busy} onStatus={setRealAccount} onActivate={async () => { const result = await autoBot.setBotEnabled(true); if (result.ok) toast.success('Sistema Real ligado.'); else toast.error(result.message); }} onStop={async () => { const result = await autoBot.setBotEnabled(false); if (result.ok) toast.success('Sistema Real desligado.'); else toast.error(result.message); }} /></div>}
    {section === 'overview' && <AutoRoletaOverview analysisStrategies={readyStrategies} mode={mode} botEnabled={autoBot.enabled} botState={botState} generatorState={generatorState} readyCount={readyStrategies.length} tableCount={liveTables.length} openOperation={openOperation} recentOperations={mode === 'real' ? operations.filter((operation) => !operation.stale) : operations} balance={modeBalance} initialBalance={mode === 'demo' ? demoReport.wallet.initialBalance : realReport.initialBalance} botSession={autoBot.session} stopWin={globalConfig.stop_win} stopLoss={globalConfig.stop_loss} periodResult={modeProfit} periodLabel={mode === 'demo' ? 'desde o último reinício' : 'desde que o sistema foi ligado'} onPrimaryAction={() => { if (readyStrategies.length === 0 && !autoBot.enabled) { setSection('strategies'); setOpenPanels(['strategies']); return; } void toggleBot(); }} primaryLabel={readyStrategies.length === 0 && !autoBot.enabled ? 'Criar estratégia' : autoBot.enabled ? 'Desligar sistema' : autoBot.session?.stopReason ? 'Iniciar nova sessão' : 'Ligar sistema'} primaryDisabled={autoBot.busy || autoBot.loading} onOpenOperations={() => setSection('operations')} onOpenManagement={() => { setSection('management'); setOpenPanels(['management']); }} onOpenStrategies={() => { setSection('strategies'); setOpenPanels(['strategies']); }} />}
    <div className="mx-auto w-full max-w-5xl space-y-3">
      <Accordion type="multiple" value={openPanels} onValueChange={setOpenPanels} className="space-y-3">
        {section === 'management' && <AccordionItem id="compact-management" value="management" className="scroll-mt-3 border border-border bg-card/45 px-4"><AccordionTrigger className="hover:no-underline"><span className="flex items-center gap-2"><Settings2 className="h-4 w-4 text-primary" />Configuração</span></AccordionTrigger><AccordionContent>
          <div className="mb-4 grid gap-3 sm:grid-cols-2"><div className="space-y-1.5"><Label>Aplicar configuração em</Label><Select value={selectedStrategyId} onValueChange={chooseManagement}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="global">Configuração global {mode === 'demo' ? 'Demo' : 'Real'}</SelectItem>{strategiesState.strategies.map((strategy) => <SelectItem key={strategy.id} value={strategy.id}>{strategy.name}</SelectItem>)}</SelectContent></Select></div>{selectedStrategy && selectedStrategy.origin === 'manual' && <div className="space-y-1.5"><Label>Tipo de configuração</Label><Select value={managementScope} onValueChange={(value) => { const scope = value as ManagementScope; setManagementScope(scope); setManagementDraft({ ...(scope === 'global' ? globalConfig : selectedStrategy.config), auto_enabled: false }); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="global">Global</SelectItem><SelectItem value="individual">Individual</SelectItem></SelectContent></Select></div>}</div>
          
           {managementDraft && <AutoRoletaManagement betChoices={(selectedStrategy ?? [...strategiesState.strategies.filter((s) => s.active && (s.origin === 'automatic' || s.managementScope === 'global'))].sort((a, b) => b.betItems.length - a.betItems.length)[0])?.betItems.map((item) => item.key)} config={managementDraft} balance={modeBalance} mode={mode} scope={managementScope} strategyName={selectedStrategy?.name} mainUnits={selectedStrategy ? Math.max(1, selectedStrategy.betItems.filter((item) => item.key !== 'number:0' && item.key !== 'choice:zero').length) : Math.max(1, ...strategiesState.strategies.filter((s) => s.active && (s.origin === 'automatic' || s.managementScope === 'global')).map((s) => s.betItems.filter((item) => item.key !== 'number:0' && item.key !== 'choice:zero').length))} disabled={(mode === 'demo' && autoBot.enabled) || (Boolean(selectedStrategy) && managementScope === 'global')} saving={savingManagement} botSession={autoBot.session} globalStopWin={globalConfig.stop_win} globalStopLoss={globalConfig.stop_loss} onChange={updateManagement} onSave={() => void saveManagement()} />}
<div className="mt-6 space-y-4">{selectedStrategy && <StrategyTimeEntries key={selectedStrategy.id} strategyId={selectedStrategy.id} strategyName={selectedStrategy.name} />}<OperationSchedules userId={userId} mode={mode} strategies={strategiesState.strategies.map((s) => ({ id: s.id, name: s.name }))} /></div>
          {selectedStrategy && managementScope === 'global' && <p className="mt-3 text-xs text-muted-foreground">Esta estratégia acompanha a configuração global. Selecione “Configuração global” acima para alterar os valores.</p>}
        </AccordionContent></AccordionItem>}

        {section === 'strategies' && <AccordionItem id="compact-strategies" value="strategies" className="scroll-mt-3 border border-border bg-card/45 px-4"><AccordionTrigger className="hover:no-underline"><span className="flex items-center gap-2"><BrainCircuit className="h-4 w-4 text-secondary" />Estratégias e mesas</span></AccordionTrigger><AccordionContent>
           {mode === 'demo' && <DemoAutomaticStrategies key={userId} generators={generatorsState.generators} tables={liveTables.map(t => t.roleta)} allowed={autoBot.automaticStrategiesEnabled} loading={generatorsState.loading || autoBot.loading} config={globalConfig} balance={Number(modeBalance ?? 1000)} reload={() => Promise.all([generatorsState.reload(),autoBot.reload(),strategiesState.reload()])} />}
           <div className={mode === 'demo' ? 'hidden' : 'mb-4 flex items-center justify-between gap-4 border border-border bg-background p-3'}><div className="min-w-0"><p className="text-sm font-semibold">Usar estratégias automáticas</p><p className="mt-1 text-xs text-muted-foreground">As estratégias manuais não são alteradas.</p></div><Switch checked={autoBot.automaticStrategiesEnabled === true} disabled={autoBot.busy || autoBot.automaticStrategiesEnabled === null} onCheckedChange={(enabled) => void toggleAutomaticStrategies(enabled)} aria-label="Usar estratégias automáticas" /></div>
           <div className="space-y-2">{strategiesState.loading ? <Loader2 className="mx-auto my-8 h-5 w-5 animate-spin text-primary" /> : strategiesState.strategies.length === 0 ? <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma estratégia disponível.</p> : strategiesState.strategies.map((strategy) => <div key={strategy.id} className="flex items-start gap-3 border-b border-border/60 py-3 last:border-0"><Switch checked={strategy.ready} onCheckedChange={(checked) => void strategiesState.setReady(strategy.id, checked)} aria-label={`${strategy.ready ? 'Pausar análise de' : 'Retomar análise de'} ${strategy.name}`} /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="break-words text-sm font-semibold">{strategy.name}</p>{strategy.origin === 'automatic' && <span className="rounded border border-secondary/40 px-1.5 py-0.5 text-[10px] font-bold text-secondary">IA PREDITIVA</span>}</div><p className="mt-1 text-xs text-muted-foreground">{strategy.origin === 'automatic' ? strategy.publicDescription : betTargetLabel(strategy.betTargetType)}</p><p className="mt-1 break-words text-xs text-secondary">{strategy.tableNames.map(friendlyTableName).join(' · ')}</p>{strategy.sourceDemoStrategyId && <p className="mt-1 text-xs text-muted-foreground">Modelo vinculado ao Demo</p>}{mode === 'real' && strategy.kindBlocked && <p className="mt-1 text-xs font-semibold text-destructive" data-testid="kind-blocked">Tipo não permitido no Real — não vai apostar.</p>}{mode === 'real' && !strategy.kindBlocked && !strategy.active && strategy.ready && <p className="mt-1 text-xs text-warning">Aguardando integração Real ou ativação do sistema.</p>}{mode === 'demo' && <Button variant="ghost" size="sm" className="mt-1" onClick={() => { if (strategy.origin === 'manual' && !window.confirm(`Usar ${strategy.name} no Real? Sua banca Demo será preservada.`)) return; void strategiesState.useInReal(strategy.id).then((result) => result.ok ? toast.success('Modelo disponível no Real.') : toast.error(result.message)); }}>Usar no Real</Button>}</div>{(() => { const state = deriveStrategyState(strategy, autoBot.enabled, openOperation); return <span className={cn('shrink-0 text-xs font-semibold', state.tone === 'success' ? 'text-success' : state.tone === 'warning' ? 'text-warning' : state.tone === 'info' ? 'text-primary' : 'text-muted-foreground')}>{state.label}</span>; })()}</div>)}</div>
          <div hidden={mode !== 'real'} className="mt-5 border-t border-border pt-5"><div className="flex items-center justify-between gap-3"><div><p className="text-sm font-semibold">Criação automática</p><p className="mt-1 text-xs text-muted-foreground">Escolha as roletas que a IA deve acompanhar.</p></div><span className={cn('text-xs font-bold', generatorEnabled ? 'text-primary' : 'text-muted-foreground')}>{generatorEnabled ? 'Ligada' : 'Pausada'}</span></div><div className="mt-4"><Label>Tipo de entrada</Label><Select value={generatorTarget} onValueChange={(value) => setGeneratorTarget(value as BetTargetType)}><SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="outside">Apostas externas</SelectItem><SelectItem value="exact_numbers">Números exatos</SelectItem><SelectItem value="mixed">Misturar</SelectItem></SelectContent></Select></div><div className="mt-4"><Label>Tipos de estratégia da IA</Label><div className="mt-1.5"><EntryKindPicker value={entryKinds} onChange={setEntryKinds} /></div></div><div className="mt-4 grid gap-2 sm:grid-cols-2">{tablesLoading ? <Loader2 className="h-5 w-5 animate-spin text-primary" /> : liveTables.length === 0 ? <p className="border border-warning/35 bg-warning/10 p-3 text-sm text-warning sm:col-span-2">As mesas estão sendo confirmadas. Tente novamente em instantes.</p> : liveTables.map((table) => { const checked = generatorTables.includes(table.roleta); return <Button key={table.id ?? table.roleta} type="button" variant="outline" aria-pressed={checked} onClick={() => setGeneratorSelection(checked ? generatorTables.filter((name) => name !== table.roleta) : [...generatorTables, table.roleta])} className={cn('h-auto justify-start px-3 py-2 text-left', checked && 'border-secondary bg-secondary/10 text-secondary')}><span className={cn('mr-2 h-2 w-2 shrink-0 rounded-full', checked ? 'bg-secondary' : 'bg-muted-foreground')} /><span className="truncate text-xs">{friendlyTableName(table.roleta)}</span></Button>; })}</div><Button className="mt-4 w-full" variant={generatorEnabled ? 'outline' : 'default'} disabled={generatorsState.busy || liveTables.length === 0} onClick={() => void toggleGenerator()}>{generatorsState.busy ? <Loader2 className="animate-spin" /> : generatorEnabled ? <Power /> : <BrainCircuit />}{generatorEnabled ? 'Pausar criação automática' : 'Ligar criação automática'}</Button></div>
          <Button asChild variant="ghost" className="mt-4 w-full"><Link to="/autoroleta"><ExternalLink />Abrir painel completo</Link></Button>
        </AccordionContent></AccordionItem>}

         {section === 'operations' && <AccordionItem id="compact-history" value="history" className="scroll-mt-3 rounded-md border border-border bg-card/45 px-4"><AccordionTrigger className="hover:no-underline"><span className="flex items-center gap-2"><Gauge className="h-4 w-4 text-primary" />Operações</span></AccordionTrigger><AccordionContent>{tutorial && <div className="mb-4 flex flex-wrap gap-1 rounded-md border border-border p-1" aria-label="Origem das operações"><Button size="sm" variant={showingTutorial ? 'ghost' : 'secondary'} onClick={() => setHistoryView('live')}>Operações atuais</Button><Button size="sm" variant={showingTutorial ? 'secondary' : 'ghost'} onClick={() => setHistoryView('tutorial')}>Histórico simulado</Button></div>}<AutomatoOperationsFeed key={`${mode}-${showingTutorial ? 'tutorial' : 'live'}`} demo={mode === 'demo'} tutorial={showingTutorial} events={showingTutorial ? [] : mode === 'demo' ? demoEvents : realReport.events} operations={showingTutorial ? tutorial?.operations : mode === 'demo' ? demoReport.operations : realReport.operations} reportOperations={showingTutorial ? tutorial?.operations : mode === 'demo' ? demoReport.reportOperations : realReport.reportOperations} reportLoading={showingTutorial ? false : mode === 'demo' ? demoReport.reportLoading : realReport.reportLoading} onOpenReport={() => { if (!showingTutorial) void (mode === 'demo' ? demoReport.loadReport() : realReport.loadReport()); }} scoreboard={showingTutorial && tutorial ? operationScoreboard(tutorial.operations.filter((operation) => new Date(operation.startedAt).toDateString() === new Date().toDateString())) : mode === 'demo' ? demoReport.scoreboard : realReport.scoreboard} running={autoBot.enabled} emptyMessage={`Nenhuma operação ${mode === 'demo' ? 'Demo' : 'Real'} registrada.`} /><div className="mt-5 border-t border-border pt-2">{showingTutorial && tutorial ? <AutomatoBalanceChart userId={userId ?? null} mode={mode} operations={tutorial.operations} initialBalance={tutorial.starting_balance} operationLimit={0} onOperationLimitChange={() => {}} tutorialSessions={tutorial.sessions} /> : mode === 'demo' ? <AutomatoBalanceChart userId={userId ?? null} mode="demo" operations={demoReport.chartOperations} initialBalance={demoReport.wallet.initialBalance} operationLimit={demoReport.chartLimit} onOperationLimitChange={demoReport.setChartLimit} /> : realReport.initialBalance != null ? <AutomatoBalanceChart userId={userId ?? null} mode="real" operations={realReport.chartOperations} initialBalance={realReport.initialBalance} operationLimit={realReport.chartLimit} onOperationLimitChange={realReport.setChartLimit} initialLabel="Primeiro saldo confirmado" /> : <p className="py-10 text-center text-sm text-muted-foreground">O gráfico será formado após a primeira operação com saldo confirmado pela 1win.</p>}</div>{!showingTutorial && <div className="mt-5 border-t border-border pt-4"><EntryFamilyRanking userId={userId ?? null} mode={mode} /></div>}</AccordionContent></AccordionItem>}
      </Accordion>
    </div>

    <AlertDialog open={activationConfirmOpen} onOpenChange={setActivationConfirmOpen}><AlertDialogContent className="roleta-theme max-w-md bg-background text-foreground"><AlertDialogHeader><AlertDialogTitle>Ativar modo Demo?</AlertDialogTitle><AlertDialogDescription>O sistema começará a analisar as estratégias Demo prontas.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Cancelar</AlertDialogCancel><AlertDialogAction onClick={() => { setActivationConfirmOpen(false); void autoBot.setBotEnabled(true).then((result) => result.ok ? toast.success('Demo ligado.') : toast.error(result.message)); }}>Ativar Demo</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </AutoRoletaShell>;
}