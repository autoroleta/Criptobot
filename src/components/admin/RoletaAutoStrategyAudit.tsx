import { useEffect, useMemo, useState } from 'react';
import { BrainCircuit, ChevronDown, Loader2, Search } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { friendlyTableName } from '@/lib/automatoFormat';

type AuditRow = {
  id: string; user_id: string; customer_name: string | null; customer_email: string | null; name: string; public_description: string;
  mode: string; reading_mode: string; reading_count: number; reading_items: Json; bet_items: Json; bet_target_type: string;
  table_names: string[]; active: boolean; ready: boolean; lifecycle: string; generated_metadata: Json; updated_at: string;
};

const list = (value: Json) => Array.isArray(value) ? value : [];
const labels = (value: Json) => list(value).map((item) => {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return '';
  return typeof item.label === 'string' ? item.label : typeof item.key === 'string' ? item.key : '';
}).filter(Boolean).join(', ');

export function RoletaAutoStrategyAudit() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [mode, setMode] = useState('all');

  useEffect(() => {
    void supabase.rpc('get_iautobet_admin_strategy_audit', { p_limit: 1000 }).then(({ data }) => {
      setRows(Array.isArray(data) ? data as unknown as AuditRow[] : []);
      setLoading(false);
    });
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((row) => (mode === 'all' || row.mode === mode) && (!term || [row.name, row.customer_name, row.customer_email, ...row.table_names].some((value) => value?.toLowerCase().includes(term))));
  }, [mode, rows, search]);

  if (loading) return <div className="flex min-h-56 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  return <section className="space-y-4">
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px]">
      <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input className="pl-9" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar cliente, modelo ou roleta" /></div>
      <Select value={mode} onValueChange={setMode}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Demo e Real</SelectItem><SelectItem value="demo">Demo</SelectItem><SelectItem value="real">Real</SelectItem></SelectContent></Select>
    </div>
    <p className="text-xs text-muted-foreground">{filtered.length} modelos automáticos · conteúdo restrito ao administrador</p>
    <div className="divide-y divide-border border-y border-border">
      {filtered.map((row) => <Collapsible key={row.id}>
        <div className="py-4">
          <CollapsibleTrigger asChild><Button variant="ghost" className="group h-auto w-full justify-between gap-3 px-0 text-left hover:bg-transparent">
            <span className="flex min-w-0 items-start gap-3"><BrainCircuit className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><span className="min-w-0"><strong className="block truncate">{row.name}</strong><span className="mt-1 block break-words text-xs font-normal text-muted-foreground">{row.customer_name || row.customer_email || row.user_id} · {row.table_names.map(friendlyTableName).join(', ')}</span></span></span>
            <span className="flex shrink-0 items-center gap-2 text-xs"><span className={cn('font-semibold', row.active ? 'text-primary' : 'text-muted-foreground')}>{row.mode.toUpperCase()} · {row.active ? 'Ativa' : 'Pausada'}</span><ChevronDown className="h-4 w-4 transition-transform group-data-[state=open]:rotate-180" /></span>
          </Button></CollapsibleTrigger>
          <CollapsibleContent className="mt-4 grid gap-4 border-t border-border/60 pt-4 text-sm md:grid-cols-2">
            <div><p className="text-xs text-muted-foreground">Padrão interno</p><p className="mt-1 font-medium">{row.reading_mode} · {row.reading_count} confirmações</p><p className="mt-1 break-words">{labels(row.reading_items) || 'Sem itens'}</p></div>
            <div><p className="text-xs text-muted-foreground">Destino da entrada</p><p className="mt-1 font-medium">{row.bet_target_type}</p><p className="mt-1 break-words">{labels(row.bet_items) || 'Sem itens'}</p></div>
            <div className="md:col-span-2"><p className="text-xs text-muted-foreground">Metadados da análise</p><pre className="mt-2 max-h-72 overflow-auto whitespace-pre-wrap break-all bg-muted/40 p-3 font-mono text-xs">{JSON.stringify(row.generated_metadata, null, 2)}</pre></div>
          </CollapsibleContent>
        </div>
      </Collapsible>)}
      {filtered.length === 0 && <p className="py-16 text-center text-sm text-muted-foreground">Nenhuma estratégia encontrada.</p>}
    </div>
  </section>;
}