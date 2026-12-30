import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { EntryKindPicker } from './EntryKindPicker';
import type { AutoStrategyGenerator } from '@/hooks/useAutoStrategyGenerators';
import type { AutomatoConfig } from '@/hooks/useAutomato';
import { Switch } from '@/components/ui/switch';
import { friendlyTableName } from '@/lib/automatoFormat';
import { supabase } from '@/integrations/supabase/client';

export async function saveDemoAutomation(enabled: boolean, tables: string[], kinds: string[], config: AutomatoConfig, balance: number) {
  if (enabled && !tables.length) throw new Error('Escolha pelo menos uma mesa antes de ligar.');
  const { error } = await supabase.rpc('configure_demo_auto_strategies' as never, {
    p_enabled: enabled, p_tables: tables, p_kinds: kinds, p_config: config, p_balance: balance,
  } as never);
  if (error) throw new Error(error.message);
}

export function DemoAutomaticStrategies({ generators, tables, allowed, loading, config, balance, reload }: {
  generators: AutoStrategyGenerator[]; tables: string[]; allowed: boolean | null; loading: boolean;
  config: AutomatoConfig; balance: number; reload: () => Promise<unknown>;
}) {
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [draftKinds, setDraftKinds] = useState<string[] | null>(null);
  const selected = generators.filter(g => g.mode === 'demo' && (g.demoSelected || g.enabled));
  const names = selected.map(g => g.tableName);
  const kinds = draftKinds ?? selected[0]?.entryKinds ?? ['two_dozens','two_columns'];
  const enabled = Boolean(allowed && selected.some(g => g.enabled));
  async function save(on: boolean, next: string[], nextKinds: string[]) {
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try {
      await saveDemoAutomation(on, next, nextKinds, config, balance);
      await reload(); setDraftKinds(next.length ? null : nextKinds);
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Não foi possível salvar a escolha.'); }
    finally { lock.current = false; setBusy(false); }
  }
  return <fieldset disabled={busy || loading || allowed === null} className="min-w-0 space-y-4 rounded-[var(--radius-card)] bg-surface p-5 disabled:opacity-70">
    <div className="flex items-center justify-between gap-4"><div><label htmlFor="demo-auto-switch" className="text-sm font-semibold">Usar estratégias automáticas</label><p className="mt-1 text-xs text-muted-foreground">A rede neural testa ausência, repetição e sequência para os tipos de entrada escolhidos. Se todos os padrões perderem no teste, ela seleciona os de menor prejuízo por entrada. A análise continua com a página fechada, sem alterar estratégias manuais.</p></div><Switch id="demo-auto-switch" checked={enabled} disabled={busy || loading || allowed === null} onCheckedChange={on => void save(on,names,kinds)} /></div>
    <div><p className="mb-2 text-sm font-medium">Mesas do Demo</p><div className="flex flex-wrap gap-2">{[...new Set([...tables,...names])].map(name => <label key={name} className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-xs"><input type="checkbox" checked={names.includes(name)} onChange={e => { const next=e.target.checked?[...names,name]:names.filter(n=>n!==name); void save(enabled && next.length>0,next,kinds); }} />{friendlyTableName(name)}</label>)}</div>{!tables.length && !names.length && <p className="text-xs text-muted-foreground">Aguardando mesas disponíveis.</p>}</div>
    <div><p className="mb-2 text-sm font-medium">Tipos de entrada</p><EntryKindPicker value={kinds} onChange={next => { if (names.length) void save(enabled,names,next); else setDraftKinds(next); }} /></div>
  </fieldset>;
}
