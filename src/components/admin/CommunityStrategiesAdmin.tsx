import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, Plus, RefreshCw } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CATEGORIES, CommunityStrategyDetail, MGMT_LABEL, titleOf, type CommunityStats, type CommunityStrategy } from '@/components/roleta/CommunityStrategies';
import { useRoletaTables } from '@/hooks/useRoletaTables';
import { runBacktest, type BtInput, type BtManagement, type BtResult } from '@/lib/communityBacktest';

const STATUS_PT: Record<string, string> = { draft: 'Rascunho', published: 'Publicada', disabled: 'Desativada' };
const PERIODS: [number, string][] = [[500, 'Últimas 500 rodadas'], [1000, 'Últimas 1.000 rodadas'], [2500, 'Últimas 2.500 rodadas'], [5000, 'Últimas 5.000 rodadas'], [0, 'Máximo disponível']];
type Own = { id: string; name: string; mode: string; table_names: string[]; config: Record<string, unknown> };
type Row = CommunityStrategy & { backtest: BtResult | null; community_backtest_valid: boolean };
type MgmtType = 'none' | BtManagement['type'];
type Form = { id: string | null; strategy_id: string; public_title: string; public_description: string; cover_url: string; display_order: number; featured: boolean; category: string; is_active: boolean; provider: string; table_names: string[]; backtest_rounds_limit: number; mgmt: MgmtType; m: Record<string, number> };
const MDEF: Record<string, number> = { stake: 1, gale_count: 1, cycle_count: 0, gale_multiplier: 2, cycle_multiplier: 2, recovery_target_profit: 1, initial_bank: 100, total_entries: 20, target_wins: 10, min_stake: 0.5, max_stake: 0, payout: 0 };
const EMPTY: Form = { id: null, strategy_id: '', public_title: '', public_description: '', cover_url: '', display_order: 0, featured: false, category: 'novas', is_active: true, provider: '', table_names: [], backtest_rounds_limit: 1000, mgmt: 'none', m: { ...MDEF } };
const MFIELDS: Record<string, [string, string, number][]> = {
  fixed_multiplier: [['stake', 'Entrada (R$)', 0.1], ['gale_count', 'Gales', 1], ['gale_multiplier', 'Multiplicador do gale', 0.1], ['cycle_count', 'Ciclos', 1], ['cycle_multiplier', 'Multiplicador do ciclo', 0.1]],
  real_loss_recovery: [['stake', 'Ficha inicial (R$)', 0.1], ['recovery_target_profit', 'Meta de lucro por ciclo (R$)', 0.01], ['gale_count', 'Gales', 1], ['cycle_count', 'Ciclos', 1]],
  masaniello: [['initial_bank', 'Banca do plano (R$)', 1], ['total_entries', 'Entradas do plano', 1], ['target_wins', 'Meta de acertos', 1], ['gale_count', 'Gales', 1], ['cycle_count', 'Ciclos', 1], ['min_stake', 'Aposta mínima (R$)', 0.1], ['max_stake', 'Aposta máxima (R$, 0 = sem limite)', 0.1], ['payout', 'Payout de referência (0 = automático)', 0.01]],
};
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const toMgmt = (f: Form): BtManagement | null => {
  if (f.mgmt === 'none') return null;
  const m = f.m;
  if (f.mgmt === 'fixed_multiplier') return { type: 'fixed_multiplier', stake: m.stake, gale_count: m.gale_count, cycle_count: m.cycle_count, gale_multiplier: m.gale_multiplier, cycle_multiplier: m.cycle_multiplier };
  if (f.mgmt === 'real_loss_recovery') return { type: 'real_loss_recovery', stake: m.stake, gale_count: m.gale_count, cycle_count: m.cycle_count, recovery_target_profit: m.recovery_target_profit };
  return { type: 'masaniello', initial_bank: m.initial_bank, total_entries: m.total_entries, target_wins: m.target_wins, gale_count: m.gale_count, cycle_count: m.cycle_count, min_stake: m.min_stake, max_stake: m.max_stake || null, payout: m.payout || null };
};
const mgmtError = (f: Form) => {
  const m = f.m;
  if (f.mgmt === 'none') return null;
  if (f.mgmt !== 'masaniello' && !(m.stake >= 0.1)) return 'A entrada precisa ser de pelo menos R$ 0,10.';
  if (!(Number.isInteger(m.gale_count) && m.gale_count >= 0 && m.gale_count <= 10)) return 'Gales devem ser números inteiros de 0 a 10.';
  if (!(Number.isInteger(m.cycle_count) && m.cycle_count >= 0 && m.cycle_count <= 50)) return 'Ciclos devem ser números inteiros de 0 a 50.';
  if (f.mgmt === 'masaniello' && !(m.initial_bank > 0 && m.total_entries >= 1 && m.target_wins >= 1 && m.target_wins <= m.total_entries && m.min_stake > 0)) return 'Revise banca, entradas, meta de acertos e aposta mínima do Masaniello.';
  return null;
};

export function CommunityStrategiesAdmin() {
  const [rows, setRows] = useState<Row[]>([]);
  const [own, setOwn] = useState<Own[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [preview, setPreview] = useState<{ item: CommunityStrategy; stats?: CommunityStats } | null>(null);
  const [busy, setBusy] = useState(false);
  const [analyzing, setAnalyzing] = useState<string | null>(null);
  const [report, setReport] = useState<{ id: string; ok: true; r: BtResult; available: Record<string, number>; ms: number } | { id: string; ok: false; error: string } | null>(null);
  const { tables: allTables } = useRoletaTables();
  const [available, setAvailable] = useState<Record<string, number>>({});

  const load = useCallback(async () => {
    const { data } = await supabase.from('community_strategies').select('*, community_backtest_valid').eq('admin_managed', true).order('display_order').order('updated_at', { ascending: false });
    setRows((data ?? []) as unknown as Row[]);
    const { data: u } = await supabase.auth.getUser();
    if (u.user) {
      const { data: s } = await supabase.from('iautobet_strategies').select('id,name,mode,table_names,config').eq('user_id', u.user.id).order('updated_at', { ascending: false });
      setOwn((s ?? []) as unknown as Own[]);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  // "Resultados disponíveis" for the chosen strategy's tables (read-only count).
  const srcTables = useMemo(() => form?.table_names ?? [], [form?.table_names]);
  useEffect(() => {
    if (!srcTables.length) { setAvailable({}); return; }
    let off = false;
    void Promise.all(srcTables.map(async (t) => { const { count } = await supabase.from('roleta_resultados').select('id', { count: 'exact', head: true }).eq('roleta', t); return [t, count ?? 0] as const; }))
      .then((e) => { if (!off) setAvailable(Object.fromEntries(e)); });
    return () => { off = true; };
  }, [srcTables]);

  const kpi = useMemo(() => {
    const top = [...rows].sort((a, b) => b.imports_count - a.imports_count)[0];
    return { published: rows.filter((r) => r.status === 'published').length, drafts: rows.filter((r) => r.status === 'draft').length, total: rows.reduce((n, r) => n + r.imports_count, 0), top: top && top.imports_count > 0 ? titleOf(top) : '—' };
  }, [rows]);

  const run = async (p: PromiseLike<{ error: { message: string } | null }>, ok: string) => {
    const { error } = await p;
    if (error) toast.error(error.message.includes('backtest_required') ? 'Rode o backtest da configuração atual antes de publicar.' : error.message); else { toast.success(ok); void load(); }
  };

  /** Reads stored catalog rounds (read-only), replays the strategy and stores the result. */
  const analyze = async (id: string) => {
    setAnalyzing(id); setReport(null);
    try {
      const { data, error } = await supabase.rpc('admin_community_backtest_input' as never, { p_id: id } as never);
      if (error) throw new Error(error.message.includes('strategy_without_table') ? 'A estratégia não tem mesa definida.' : error.message);
      const input = data as unknown as BtInput & { hash: string; available: Record<string, number> };
      if (!input.rounds?.length) throw new Error('Não há resultados guardados pelo catalogador para a(s) mesa(s) desta estratégia.');
      await new Promise((r) => setTimeout(r, 0)); // let "Analisando estratégia..." paint first
      const t0 = performance.now();
      const result = runBacktest(input);
      const ms = Math.round(performance.now() - t0);
      if (result.unknown_keys.length) throw new Error(`Aposta sem pagamento conhecido no sistema: ${result.unknown_keys.join(', ')}.`);
      const { error: e2 } = await supabase.rpc('admin_community_save_backtest' as never, { p_id: id, p_hash: input.hash, p_result: result } as never);
      if (e2) throw new Error(e2.message.includes('config_changed') ? 'A configuração mudou durante a análise. Rode de novo.' : e2.message);
      setReport({ id, ok: true, r: result, available: input.available, ms });
      void load();
    } catch (e) {
      setReport({ id, ok: false, error: e instanceof Error ? e.message : String(e) });
    } finally { setAnalyzing(null); }
  };

  const save = async () => {
    if (!form?.strategy_id) return toast.error('Escolha a estratégia de origem.');
    if (!form.table_names.length) return toast.error('Escolha pelo menos uma roleta.');
    const me = mgmtError(form); if (me) return toast.error(me);
    setBusy(true);
    const { id, strategy_id, mgmt: _t, m: _m, ...data } = form;
    const { data: newId, error } = await supabase.rpc('admin_community_save', { p_id: id as string, p_strategy_id: strategy_id, p_data: { ...data, recommended_management: toMgmt(form) } as never });
    setBusy(false);
    if (error) return toast.error(error.message.includes('unknown_table') ? 'Roleta não encontrada no catálogo.' : error.message.includes('table_required') ? 'Escolha pelo menos uma roleta.' : error.message);
    toast.success('Salva. Cópias de usuários não são alteradas.');
    setForm(null); void load();
    void analyze((newId as string) ?? id!);
  };
  const edit = (r: Row) => {
    const rm = r.recommended_management;
    setForm({ id: r.id, strategy_id: r.strategy_id ?? '', public_title: r.public_title, public_description: r.public_description, cover_url: r.cover_url ?? '', display_order: r.display_order, featured: r.featured, category: r.category, is_active: r.is_active, provider: r.provider, table_names: r.table_names ?? [],
      backtest_rounds_limit: r.backtest_rounds_limit ?? 1000, mgmt: rm?.type ?? 'none', m: { ...MDEF, ...(rm ? Object.fromEntries(Object.entries(rm).filter(([, v]) => typeof v === 'number')) : {}) } as Record<string, number> });
  };
  const view = async (r: Row) => { const { data } = await supabase.rpc('community_strategy_stats', { p_id: r.id }); setPreview({ item: r, stats: (data ?? undefined) as unknown as CommunityStats }); };

  if (preview) return <CommunityStrategyDetail item={preview.item} stats={preview.stats} fav={false} busy onBack={() => setPreview(null)} />;

  const reportFor = (r: Row) => report?.id === r.id ? report : null;
  const totalAvail = Object.values(available).reduce((a, b) => a + b, 0);

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Estratégias da Comunidade</h2><Button onClick={() => setForm({ ...EMPTY, m: { ...MDEF } })}><Plus className="mr-1 h-4 w-4" />Criar estratégia</Button></div>
    <p className="text-xs text-muted-foreground">Fluxo: Configurar → Salvar e analisar → Conferir backtest → Publicar.</p>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{[['Estratégias publicadas', kpi.published], ['Rascunhos', kpi.drafts], ['Total de adições', kpi.total], ['Estratégia mais adicionada', kpi.top]].map(([l, v]) => <div key={l as string} className="rounded-lg border border-border p-3"><p className="text-xs text-muted-foreground">{l}</p><p className="truncate text-lg font-semibold">{v}</p></div>)}</div>

    {form && <div className="space-y-3 rounded-lg border border-border p-4">
      <p className="font-semibold">{form.id ? 'Editar estratégia' : 'Nova estratégia'}</p>
      <p className="text-xs text-muted-foreground">Monte a estratégia (mesa, gatilho, entradas, gales, ciclos, proteção no zero, stops) no editor normal do OPERAI, com sua conta de administrador, e escolha-a aqui. A configuração é copiada no momento em que você salva; editar depois não altera as cópias que os usuários já adicionaram.</p>
      <div><Label>Estratégia de origem</Label><Select value={form.strategy_id} onValueChange={(v) => { const o = own.find((x) => x.id === v); setForm({ ...form, strategy_id: v, public_title: form.public_title || o?.name || '', table_names: form.table_names.length ? form.table_names : (o?.table_names ?? []) }); }}><SelectTrigger><SelectValue placeholder="Escolha uma estratégia da sua conta" /></SelectTrigger><SelectContent>{own.map((o) => <SelectItem key={o.id} value={o.id}>{o.name} ({o.mode === 'real' ? 'Real' : 'Demo'})</SelectItem>)}</SelectContent></Select></div>
      <div className="grid gap-3 md:grid-cols-2">
        <div><Label>Título público</Label><Input maxLength={80} value={form.public_title} onChange={(e) => setForm({ ...form, public_title: e.target.value })} /></div>
        <div><Label>Provedor</Label><Input placeholder="Ex.: Pragmatic" value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} /></div>
        <div className="md:col-span-2"><Label>Descrição pública</Label><Textarea maxLength={1000} value={form.public_description} onChange={(e) => setForm({ ...form, public_description: e.target.value })} /></div>
        <div><Label>Imagem/capa (link, opcional)</Label><Input placeholder="https://..." value={form.cover_url} onChange={(e) => setForm({ ...form, cover_url: e.target.value })} /></div>
        <div><Label>Ordem de exibição</Label><Input type="number" value={form.display_order} onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) || 0 })} /></div>
        <div><Label>Categoria</Label><Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(CATEGORIES).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent></Select></div>
        <div className="flex items-end gap-6 pb-2"><label className="flex items-center gap-2 text-sm"><Switch checked={form.featured} onCheckedChange={(v) => setForm({ ...form, featured: v })} />Destaque</label><label className="flex items-center gap-2 text-sm"><Switch checked={form.is_active} onCheckedChange={(v) => setForm({ ...form, is_active: v })} />Ativa</label></div>
      </div>

      <div className="space-y-2 rounded-md border border-border/60 p-3">
        <p className="font-semibold">Roleta</p>
        <p className="text-xs text-muted-foreground">O backtest usa o histórico desta(s) roleta(s), e ela fica gravada na estratégia: é nela que o sistema faz as entradas de quem adicionar.</p>
        <Select value="" onValueChange={(v) => !form.table_names.includes(v) && setForm({ ...form, table_names: [...form.table_names, v] })}><SelectTrigger className="max-w-sm"><SelectValue placeholder="Adicionar roleta" /></SelectTrigger><SelectContent>{allTables.filter((t) => !form.table_names.includes(t.roleta)).map((t) => <SelectItem key={t.roleta} value={t.roleta}>{t.roleta.split('_').join(' ')}{t.provider ? ` · ${t.provider}` : ''}</SelectItem>)}</SelectContent></Select>
        <div className="flex flex-wrap gap-2">{form.table_names.length ? form.table_names.map((t) => <Badge key={t} variant="secondary" className="gap-1">{t.split('_').join(' ')} · {(available[t] ?? 0).toLocaleString('pt-BR')} rodadas<button type="button" aria-label={`Remover ${t}`} className="ml-1" onClick={() => setForm({ ...form, table_names: form.table_names.filter((x) => x !== t) })}>×</button></Badge>) : <span className="text-xs text-warning">Nenhuma roleta escolhida.</span>}</div>
      </div>

      <div className="space-y-2 rounded-md border border-border/60 p-3">
        <p className="font-semibold">Período do backtest</p>
        <Select value={String(form.backtest_rounds_limit)} onValueChange={(v) => setForm({ ...form, backtest_rounds_limit: Number(v) })}><SelectTrigger className="max-w-xs"><SelectValue /></SelectTrigger><SelectContent>{PERIODS.map(([v, l]) => <SelectItem key={v} value={String(v)}>{l}</SelectItem>)}</SelectContent></Select>
        <p className="text-xs text-muted-foreground">Resultados disponíveis: {srcTables.length ? `${totalAvail.toLocaleString('pt-BR')} rodadas` : '—'}{srcTables.length > 1 && ` (${Object.entries(available).map(([t, c]) => `${t}: ${c}`).join(' · ')})`}. O período vale por mesa; se houver menos rodadas guardadas, usa todas as disponíveis.</p>
      </div>

      <div className="space-y-2 rounded-md border border-border/60 p-3">
        <p className="font-semibold">Gerenciamento recomendado</p>
        <Select value={form.mgmt} onValueChange={(v) => setForm({ ...form, mgmt: v as MgmtType })}><SelectTrigger className="max-w-sm"><SelectValue /></SelectTrigger><SelectContent>
          <SelectItem value="none">Sem gerenciamento recomendado (usa a gestão da própria estratégia)</SelectItem>
          <SelectItem value="fixed_multiplier">{MGMT_LABEL.fixed_multiplier}</SelectItem>
          <SelectItem value="real_loss_recovery">{MGMT_LABEL.real_loss_recovery}</SelectItem>
          <SelectItem value="masaniello">{MGMT_LABEL.masaniello}</SelectItem>
        </SelectContent></Select>
        {form.mgmt !== 'none' && <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">{MFIELDS[form.mgmt].map(([k, l, step]) => <div key={k}><Label>{l}</Label><Input type="number" step={step} min={0} value={form.m[k]} onChange={(e) => setForm({ ...form, m: { ...form.m, [k]: Number(e.target.value) } })} /></div>)}</div>}
        {form.mgmt === 'fixed_multiplier' && <p className="text-xs text-muted-foreground">Multiplicador 1 = valor fixo em todas as entradas.</p>}
      </div>

      <div className="flex gap-2"><Button disabled={busy || !!analyzing} onClick={save}>Salvar e analisar</Button><Button variant="outline" onClick={() => setForm(null)}>Cancelar</Button></div>
    </div>}

    {analyzing && <div className="flex items-center gap-2 rounded-lg border border-border p-3 text-sm"><Loader2 className="h-4 w-4 animate-spin" />Analisando estratégia...</div>}
    {report && report.ok === false && <div className="rounded-lg border border-destructive/60 bg-destructive/10 p-3 text-sm"><p className="font-semibold">Não foi possível analisar esta estratégia.</p><p className="mt-1 text-muted-foreground">Motivo: {report.error}</p></div>}
    {report?.ok && <BacktestPanel r={report.r} ms={report.ms} />}

    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm"><thead className="bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="p-2">Estratégia</th><th className="p-2">Mesa</th><th className="p-2">Status</th><th className="p-2">Backtest</th><th className="p-2">Adicionadas</th><th className="p-2">Ações</th></tr></thead>
        <tbody>{rows.map((r) => { const rep = reportFor(r); return <tr key={r.id} className="border-t border-border align-top">
          <td className="p-2 font-medium">{titleOf(r)}{r.featured ? ' ★' : ''}<div className="text-xs text-muted-foreground">{CATEGORIES[r.category]}{r.is_active ? '' : ' · inativa'} · {r.recommended_management ? MGMT_LABEL[r.recommended_management.type] : 'sem gerenciamento recomendado'}</div></td>
          <td className="p-2">{r.table_names.join(', ') || 'Todas'}</td>
          <td className="p-2"><Badge variant="outline">{STATUS_PT[r.status] ?? r.status}</Badge></td>
          <td className="p-2 text-xs">{!r.backtest ? <span className="text-muted-foreground">Não analisada</span> : r.community_backtest_valid ? <span>{r.backtest.entries} entradas · {r.backtest.hit_rate ?? '—'}%<br /><span className="text-muted-foreground">{r.backtest_at ? new Date(r.backtest_at).toLocaleString('pt-BR') : ''}</span></span> : <span className="font-semibold text-warning">Configuração alterada — análise precisa ser atualizada.</span>}
            {r.backtest && r.community_backtest_valid && rep == null && <button type="button" className="mt-1 block text-primary underline" onClick={() => setReport({ id: r.id, ok: true, r: r.backtest!, available: {}, ms: 0 })}>Ver detalhes</button>}</td>
          <td className="p-2">{r.imports_count}</td>
          <td className="p-2"><div className="flex flex-wrap gap-1">
            <Button size="sm" variant="outline" onClick={() => edit(r)}>Editar</Button>
            <Button size="sm" variant="outline" disabled={!!analyzing} onClick={() => analyze(r.id)}><RefreshCw className="mr-1 h-3 w-3" />Recalcular backtest</Button>
            <Button size="sm" variant="outline" onClick={() => run(supabase.rpc('admin_community_duplicate', { p_id: r.id }), 'Duplicada como rascunho.')}>Duplicar</Button>
            {r.status !== 'published' && <Button size="sm" disabled={!r.community_backtest_valid} title={r.community_backtest_valid ? '' : 'Rode o backtest antes de publicar'} onClick={() => run(supabase.rpc('admin_community_set_status', { p_id: r.id, p_action: 'publish' }), 'Publicada.')}>Publicar</Button>}
            {r.status === 'published' && <Button size="sm" variant="outline" onClick={() => run(supabase.rpc('admin_community_set_status', { p_id: r.id, p_action: 'disable' }), 'Desativada.')}>Desativar</Button>}
            <Button size="sm" variant="outline" onClick={() => view(r)}>Visualizar como usuário</Button>
            <Button size="sm" variant="destructive" onClick={() => { if (confirm('Excluir esta estratégia da comunidade? As cópias dos usuários continuam nas contas deles.')) void run(supabase.rpc('admin_community_delete', { p_id: r.id }), 'Excluída.'); }}>Excluir</Button>
          </div></td></tr>; })}
          {rows.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">Nenhuma estratégia criada ainda.</td></tr>}</tbody></table>
    </div>
  </div>;
}

function BacktestPanel({ r, ms }: { r: BtResult; ms: number }) {
  const n = (v: number) => v.toLocaleString('pt-BR');
  const f = r.financial;
  return <div className="space-y-3 rounded-lg border border-primary/50 bg-primary/5 p-4 text-sm">
    <p className="text-base font-semibold">Resultado do Backtest</p>
    <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2 md:grid-cols-3">
      <p>{n(r.rounds)} rodadas analisadas</p><p>{n(r.signals)} sinais ({n(r.ignored_signals)} ignorados por outra operação em andamento)</p><p>{n(r.entries)} entradas encontradas</p>
      <p>{n(r.greens)} greens</p><p>{n(r.losses)} losses</p>{r.draws > 0 && <p>{n(r.draws)} empates</p>}
      <p className="font-semibold">{r.hit_rate != null ? `${r.hit_rate.toLocaleString('pt-BR')}% de acerto histórico` : 'Sem entradas suficientes'}</p>
      {r.by_gale.map((g, i) => <p key={i}>G{i}: {n(g)}</p>)}
      <p>Maior sequência de greens: {r.max_green_streak}</p><p>Maior sequência de losses: {r.max_loss_streak}</p>
      {r.blocked > 0 && <p>{n(r.blocked)} entradas bloqueadas pela gestão</p>}
    </div>
    <div className="rounded-md border border-border/60 p-3">
      <p className="font-semibold">Simulação financeira (só no admin)</p>
      <div className="grid gap-x-6 sm:grid-cols-2 md:grid-cols-4"><p>Banca inicial: {brl(f.initial_bank)}</p><p>Banca final: {brl(f.final_bank)}</p><p>Maior queda: {brl(f.max_drawdown)}</p><p>Resultado líquido: {brl(f.net)}</p></div>
      {f.masaniello_series && <p className="mt-1 text-xs text-muted-foreground">Séries Masaniello concluídas: {f.masaniello_series.completed} · que falharam: {f.masaniello_series.failed} (a cada fim de série a simulação recomeça com a banca do plano).</p>}
    </div>
    <p className="text-xs text-muted-foreground">Mesas: {Object.entries(r.tables).map(([t, x]) => `${t} (${x.rounds} rodadas${x.ext.length ? `, ID ${x.ext.join('/')}` : ''})`).join(' · ')} · de {r.first_round_at ? new Date(r.first_round_at).toLocaleString('pt-BR') : '—'} a {r.last_round_at ? new Date(r.last_round_at).toLocaleString('pt-BR') : '—'}{ms ? ` · calculado em ${ms} ms` : ''}</p>
    <p className="font-medium">Resultados históricos não garantem resultados futuros.</p>
  </div>;
}
