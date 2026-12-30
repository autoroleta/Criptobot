import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useRoletaResults } from '@/hooks/useRoletaResults';
import { useRoletaTables } from '@/hooks/useRoletaTables';
import { BacboCatalogador } from '@/components/admin/BacboCatalogador';
import { PragmaticCatalog } from '@/components/admin/PragmaticCatalog';
import { cn } from '@/lib/utils';
import { Loader2, Radio, Flame, Snowflake, ChevronDown, ChevronUp, Search, Database, AlertTriangle, Server, RefreshCw, Wifi, WifiOff } from 'lucide-react';

interface StorageStat {
  tabela: string;
  total: number;
  tamanho: string;
  tamanho_bytes: number;
  ultimas_24h: number;
  primeiro: string | null;
  ultimo: string | null;
}

const ROWS_WARN = 2_000_000;
const BYTES_WARN = 500 * 1024 * 1024;

interface CatalogStatus {
  connected: boolean;
  endpoint?: string;
  process_active: boolean | null;
  version: string | null;
  last_collection_at: string | null;
  tables: Array<{ id: string; name: string; external_id: string; status: string; auto_mode: 'off' | 'demo' | 'real'; dealer: string | null; last_seen_at: string | null; catalog_supported?: boolean; feed_confirmed_at?: string | null; real_handshake_confirmed_at?: string | null; verification_error?: string | null }>;
}

function VpsCatalogCard({ onSynced }: { onSynced: () => void }) {
  const [status, setStatus] = useState<CatalogStatus | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sync = async () => {
    setLoading(true);
    setError(null);
    const { data, error: invokeError } = await supabase.functions.invoke('roleta-catalog-vps', { body: { action: 'status' } });
    if (invokeError || (data as any)?.error) {
      setError((data as any)?.message ?? (data as any)?.error ?? invokeError?.message ?? 'Falha ao consultar a VPS.');
    } else {
      setStatus(data as CatalogStatus);
      onSynced();
    }
    setLoading(false);
  };

  const setMode = async (id: string, mode: 'off' | 'demo') => {
    const { data, error: invokeError } = await supabase.functions.invoke('roleta-catalog-vps', { body: { action: 'set_mode', id, mode } });
    if (invokeError || (data as any)?.error) {
      setError((data as any)?.error ?? invokeError?.message ?? 'Falha ao alterar a mesa.');
      return;
    }
    setStatus(prev => prev ? { ...prev, tables: prev.tables.map(t => t.id === id ? { ...t, auto_mode: mode } : t) } : prev);
    onSynced();
  };

  return (
    <div className="rounded-xl border border-border p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-bold"><Server className="h-4 w-4 text-primary" /> Catalogador Pragmatic na VPS</p>
           <p className="mt-1 text-xs text-muted-foreground">Descobre as mesas reais. Nenhuma mesa é ligada à OperAI sem sua escolha.</p>
        </div>
        <button onClick={sync} disabled={loading} className="flex items-center gap-2 rounded-lg border border-primary/40 bg-primary/10 px-3 py-2 text-xs font-bold text-primary disabled:opacity-50">
          <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} /> {status ? 'Sincronizar novamente' : 'Buscar mesas na VPS'}
        </button>
      </div>
      {error && <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300">{error}</div>}
      {status && (
        <>
          <div className="grid gap-2 text-xs sm:grid-cols-4">
            <div className="rounded-lg bg-muted/20 p-3"><span className="text-muted-foreground">Conexão</span><p className="mt-1 flex items-center gap-1 font-bold text-green-400"><Wifi className="h-3.5 w-3.5" /> Conectada</p><p className="mt-1 font-mono text-[10px] text-muted-foreground">{status.endpoint ?? 'ponte VPS'}</p></div>
            <div className="rounded-lg bg-muted/20 p-3"><span className="text-muted-foreground">Processo</span><p className="mt-1 font-bold">{status.process_active === null ? 'Não informado' : status.process_active ? 'Ativo' : 'Parado'}</p></div>
            <div className="rounded-lg bg-muted/20 p-3"><span className="text-muted-foreground">Versão</span><p className="mt-1 font-mono font-bold">{status.version ?? 'Não informada'}</p></div>
            <div className="rounded-lg bg-muted/20 p-3"><span className="text-muted-foreground">Última coleta</span><p className="mt-1 font-bold">{status.last_collection_at ? new Date(status.last_collection_at).toLocaleString('pt-BR') : 'Não informada'}</p></div>
          </div>
          <div className="max-w-full overflow-x-auto overscroll-x-contain rounded-lg border border-border [touch-action:pan-x_pan-y]">
            <table className="w-full min-w-[760px] text-left text-xs">
               <thead className="bg-muted/30 text-muted-foreground"><tr><th className="p-3">Mesa</th><th className="p-3">ID da VPS</th><th className="p-3">Verificação</th><th className="p-3">Dealer</th><th className="p-3">OperAI</th></tr></thead>
              <tbody>{status.tables.map(table => (
                <tr key={table.id} className="border-t border-border">
                  <td className="p-3 font-bold">{table.name}</td><td className="p-3 font-mono text-muted-foreground">{table.external_id}</td>
                  <td className="p-3"><span className={cn('flex items-center gap-1 font-bold', table.feed_confirmed_at ? 'text-green-400' : 'text-amber-300')}>{table.feed_confirmed_at ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}{!table.catalog_supported ? 'Fora do catálogo' : !table.feed_confirmed_at ? 'Sem feed comprovado' : 'Feed confirmado'}</span>{table.verification_error && <p className="mt-1 max-w-56 break-words text-[10px] text-amber-300">{table.verification_error}</p>}</td>
                  <td className="p-3">{table.dealer ?? '—'}</td>
                  <td className="p-3"><div className="flex flex-col items-start gap-2"><select value={table.auto_mode} onChange={e => setMode(table.id, e.target.value as 'off' | 'demo')} className="rounded-md border border-border bg-background px-2 py-1.5"><option value="off">Desligada</option><option value="demo" disabled={!table.catalog_supported || !table.feed_confirmed_at}>Demonstração</option></select></div></td>
                </tr>
              ))}</tbody>
            </table>
            {status.tables.length === 0 && <p className="p-6 text-center text-muted-foreground">A VPS respondeu, mas não informou mesas Pragmatic.</p>}
          </div>
        </>
      )}
    </div>
  );
}

function StorageHealthCard() {
  const [stats, setStats] = useState<StorageStat[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const { data, error } = await supabase.rpc('get_resultados_storage_stats');
      if (!active) return;
      if (error) console.error('Falha ao carregar saúde do armazenamento:', error);
      setStats((data as StorageStat[]) ?? []);
      setLoading(false);
    };
    load();
    const interval = window.setInterval(load, 60000);
    return () => { active = false; window.clearInterval(interval); };
  }, []);

  if (loading) return null;

  return (
    <div className="rounded-xl border border-border p-4 space-y-3">
      <p className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
        <Database className="w-3.5 h-3.5 text-primary" /> Armazenamento de resultados
      </p>
      <div className="grid sm:grid-cols-2 gap-3">
        {stats.map(s => {
          const warn = s.total >= ROWS_WARN || s.tamanho_bytes >= BYTES_WARN;
          return (
            <div key={s.tabela} className={cn('rounded-lg border p-3 space-y-1', warn ? 'border-amber-500/50 bg-amber-500/5' : 'border-border bg-muted/10')}>
              <p className="text-sm font-bold flex items-center gap-2">
                {s.tabela === 'bacbo_resultados' ? 'BacBo' : 'Roletas'}
                {warn && (
                  <span className="flex items-center gap-1 text-[10px] font-bold text-amber-400 uppercase">
                    <AlertTriangle className="w-3 h-3" /> Volume alto
                  </span>
                )}
              </p>
              <p className="text-xs font-mono text-muted-foreground">
                {s.total.toLocaleString('pt-BR')} resultados · {s.tamanho}
              </p>
              <p className="text-xs font-mono text-muted-foreground">
                +{s.ultimas_24h.toLocaleString('pt-BR')} nas últimas 24h
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const LIMIT_KEY = 'roleta_catalog_limit';
const LIMIT_PRESETS = [50, 100, 200, 500, 1000];

const RED_NUMBERS = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);

function colorOf(n: number): 'red' | 'black' | 'green' {
  if (n === 0) return 'green';
  return RED_NUMBERS.has(n) ? 'red' : 'black';
}

const pct = (v: number, total: number) => (total ? ((v / total) * 100).toFixed(1) : '0.0');

function StatBar({ label, value, total, tone }: { label: string; value: number; total: number; tone: string }) {
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-mono font-bold">{value} · {pct(value, total)}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted/40 overflow-hidden">
        <div className={cn('h-full rounded-full transition-all', tone)} style={{ width: `${total ? (value / total) * 100 : 0}%` }} />
      </div>
    </div>
  );
}

export function RoletaCatalogador() {
  const { tables, isLoading: tablesLoading, reload: reloadTables } = useRoletaTables();
  const [game, setGame] = useState<'roleta' | 'bacbo'>('roleta');
  const [tableId, setTableId] = useState<string | null>(null);

  const [isSelectorOpen, setIsSelectorOpen] = useState(true);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState<number>(() => {
    const saved = Number(localStorage.getItem(LIMIT_KEY));
    return saved >= 10 && saved <= 1000 ? saved : 200;
  });
  const [limitInput, setLimitInput] = useState<string>(() => String(limit));

  useEffect(() => {
    localStorage.setItem(LIMIT_KEY, String(limit));
  }, [limit]);

  const applyLimit = (value: number) => {
    const safe = Math.max(10, Math.min(1000, Math.floor(value) || 200));
    setLimit(safe);
    setLimitInput(String(safe));
  };

  // Seleciona automaticamente a primeira roleta (mais ativa) ao carregar
  useEffect(() => {
    if (!tableId && tables.length > 0) {
      setTableId(tables[0].roleta);
      setIsSelectorOpen(false);
    }
  }, [tables, tableId]);

  const { results, isLoading } = useRoletaResults(tableId, limit);

  const filteredTables = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tables;
    return tables.filter(t => t.roleta.replace(/_/g, ' ').toLowerCase().includes(q));
  }, [tables, search]);

  const stats = useMemo(() => {
    const nums = results.map(r => r.numero);
    const total = nums.length;
    const count = (fn: (n: number) => boolean) => nums.filter(fn).length;
    const freq = new Map<number, number>();
    nums.forEach(n => freq.set(n, (freq.get(n) ?? 0) + 1));
    const sorted = [...freq.entries()].sort((a, b) => b[1] - a[1]);
    const missing = Array.from({ length: 37 }, (_, i) => i).filter(n => !freq.has(n));
    return {
      total,
      red: count(n => colorOf(n) === 'red'),
      black: count(n => colorOf(n) === 'black'),
      zero: count(n => n === 0),
      even: count(n => n !== 0 && n % 2 === 0),
      odd: count(n => n % 2 === 1),
      low: count(n => n >= 1 && n <= 18),
      high: count(n => n >= 19 && n <= 36),
      d1: count(n => n >= 1 && n <= 12),
      d2: count(n => n >= 13 && n <= 24),
      d3: count(n => n >= 25 && n <= 36),
      c1: count(n => n !== 0 && n % 3 === 1),
      c2: count(n => n !== 0 && n % 3 === 2),
      c3: count(n => n !== 0 && n % 3 === 0),
      hot: sorted.slice(0, 6),
      cold: [...missing.map(n => [n, 0] as [number, number]), ...sorted.slice().reverse()].slice(0, 6),
    };
  }, [results]);

  const lastAt = results[0]?.created_at ? new Date(results[0].created_at).toLocaleTimeString('pt-BR') : '--';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Catalogador</h2>
        <p className="text-sm text-muted-foreground">Históricos de resultados por origem. O catálogo Pragmatic da VPS é separado do fluxo antigo de apostas.</p>
      </div>

      {/* Seletor de jogo */}
      <div className="flex flex-wrap gap-2">
        {([
          { id: 'roleta', label: 'Roletas' },
          { id: 'bacbo', label: 'BacBo (Evolution)' },
        ] as const).map(g => (
          <button
            key={g.id}
            onClick={() => setGame(g.id)}
            className={cn(
              'px-4 py-2 rounded-lg text-sm font-bold border transition-colors',
              game === g.id
                ? 'border-primary/60 bg-primary/15 text-primary'
                : 'border-border bg-muted/20 text-muted-foreground hover:bg-muted/40'
            )}
          >
            {g.label}
          </button>
        ))}
      </div>

      {game === 'bacbo' ? <BacboCatalogador /> : (
      <>

      <PragmaticCatalog />
      <p className="text-xs text-muted-foreground">Abaixo: inventário e histórico da ingestão antiga (separados do novo catálogo). O novo histórico não dispara sinais ou apostas.</p>
      <VpsCatalogCard onSynced={reloadTables} />

      <StorageHealthCard />


      <div className="rounded-xl border border-border overflow-hidden">
        <button
          onClick={() => setIsSelectorOpen(prev => !prev)}
          className="w-full flex items-center justify-between px-4 py-3 bg-muted/20 hover:bg-muted/30 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-xs uppercase tracking-wider text-muted-foreground">Roleta selecionada</span>
            {tablesLoading ? (
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
            ) : tableId ? (
              <span className="text-sm font-bold text-primary truncate">
                {tables.find(t => t.roleta === tableId)?.roleta.replace(/_/g, ' ') ?? tableId.replace(/_/g, ' ')}
              </span>
            ) : (
              <span className="text-sm text-muted-foreground">Nenhuma selecionada</span>
            )}
          </div>
          <span className="flex items-center gap-1 text-xs text-muted-foreground shrink-0">
            {tablesLoading ? 'Carregando...' : `${tables.length} mesas`}
            {isSelectorOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </span>
        </button>

        {isSelectorOpen && (
          <div className="p-3 border-t border-border bg-background/50">
            {tablesLoading ? (
              <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
            ) : tables.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4 text-center">Nenhuma roleta enviando dados ainda.</p>
            ) : (
              <>
              <div className="relative mb-3">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Buscar roleta pelo nome..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-muted/20 border border-border text-sm outline-none focus:border-primary/60"
                />
              </div>
              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2 max-h-[320px] overflow-y-auto pr-1">
                {filteredTables.map(t => {
                  const isLive = t.ultimo ? Date.now() - new Date(t.ultimo).getTime() < 120000 : false;
                  return (
                  <button
                    key={t.roleta}
                    onClick={() => {
                      setTableId(t.roleta);
                      setIsSelectorOpen(false);
                    }}
                    className={cn(
                      'rounded-lg border p-3 text-left transition-all',
                      tableId === t.roleta
                        ? 'border-primary/60 bg-primary/10 text-primary'
                        : 'border-border bg-muted/20 text-muted-foreground hover:bg-muted/40'
                    )}
                  >
                    <p className="text-sm font-bold leading-tight break-words flex items-center gap-1.5">
                      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', isLive ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground/40')} />
                      {t.roleta.replace(/_/g, ' ')}
                    </p>
                    <p className="text-[10px] font-mono opacity-70 mt-1">
                      {t.total} resultados · {t.ultimo ? new Date(t.ultimo).toLocaleTimeString('pt-BR') : '--'}
                    </p>
                  </button>
                  );
                })}
                {filteredTables.length === 0 && (
                  <p className="col-span-full text-sm text-muted-foreground py-4 text-center">Nenhuma roleta encontrada.</p>
                )}
              </div>
              </>
            )}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-border p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-medium">
            <Radio className="w-4 h-4 text-green-400 animate-pulse" />
            Últimos resultados ({stats.total})
          </span>
          <span className="text-xs text-muted-foreground">Último: {lastAt}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/10 p-3">
          <span className="text-xs uppercase tracking-wider text-muted-foreground mr-1">Quantos resultados quero ver</span>
          {LIMIT_PRESETS.map(p => (
            <button
              key={p}
              onClick={() => applyLimit(p)}
              className={cn(
                'px-3 py-1.5 rounded-md text-xs font-bold border transition-colors',
                limit === p
                  ? 'border-primary/60 bg-primary/15 text-primary'
                  : 'border-border bg-muted/20 text-muted-foreground hover:bg-muted/40'
              )}
            >
              {p}
            </button>
          ))}
          <input
            type="number"
            min={10}
            max={1000}
            value={limitInput}
            onChange={e => setLimitInput(e.target.value)}
            onBlur={() => applyLimit(Number(limitInput))}
            onKeyDown={e => { if (e.key === 'Enter') applyLimit(Number(limitInput)); }}
            className="w-24 px-3 py-1.5 rounded-md bg-muted/20 border border-border text-xs font-mono outline-none focus:border-primary/60"
            placeholder="10-1000"
          />
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
        ) : stats.total === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">Nenhum resultado recebido para esta mesa ainda.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {results.map((r, i) => {
              const c = colorOf(r.numero);
              return (
                <span
                  key={r.id}
                  title={new Date(r.created_at).toLocaleString('pt-BR')}
                  className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border',
                    c === 'red' && 'bg-violet-600/80 text-white border-violet-400/50',
                    c === 'black' && 'bg-gray-900 text-gray-200 border-gray-600/60',
                    c === 'green' && 'bg-green-600/80 text-white border-green-400/50',
                    i === 0 && 'ring-2 ring-amber-400'
                  )}
                >
                  {r.numero}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {stats.total > 0 && (
        <>
          <div className="grid md:grid-cols-3 gap-4">
            <div className="rounded-xl border border-border p-4 space-y-3">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Cor / Paridade</p>
              <StatBar label="Vermelho" value={stats.red} total={stats.total} tone="bg-violet-500" />
              <StatBar label="Preto" value={stats.black} total={stats.total} tone="bg-gray-400" />
              <StatBar label="Zero" value={stats.zero} total={stats.total} tone="bg-green-500" />
              <StatBar label="Par" value={stats.even} total={stats.total} tone="bg-blue-400" />
              <StatBar label="Ímpar" value={stats.odd} total={stats.total} tone="bg-purple-400" />
            </div>
            <div className="rounded-xl border border-border p-4 space-y-3">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Dúzias / Metades</p>
              <StatBar label="1ª Dúzia (1-12)" value={stats.d1} total={stats.total} tone="bg-amber-400" />
              <StatBar label="2ª Dúzia (13-24)" value={stats.d2} total={stats.total} tone="bg-amber-500" />
              <StatBar label="3ª Dúzia (25-36)" value={stats.d3} total={stats.total} tone="bg-amber-600" />
              <StatBar label="Baixo (1-18)" value={stats.low} total={stats.total} tone="bg-cyan-400" />
              <StatBar label="Alto (19-36)" value={stats.high} total={stats.total} tone="bg-cyan-600" />
            </div>
            <div className="rounded-xl border border-border p-4 space-y-3">
              <p className="text-xs uppercase tracking-wider text-muted-foreground">Colunas</p>
              <StatBar label="1ª Coluna" value={stats.c1} total={stats.total} tone="bg-emerald-400" />
              <StatBar label="2ª Coluna" value={stats.c2} total={stats.total} tone="bg-emerald-500" />
              <StatBar label="3ª Coluna" value={stats.c3} total={stats.total} tone="bg-emerald-600" />
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-border p-4 space-y-2">
              <p className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-orange-400" /> Números quentes
              </p>
              <div className="flex flex-wrap gap-2">
                {stats.hot.map(([n, q]) => (
                  <span key={n} className="px-2 py-1 rounded-lg border border-orange-500/40 bg-orange-500/10 text-xs font-mono">
                    <b>{n}</b> · {q}x
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-xl border border-border p-4 space-y-2">
              <p className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <Snowflake className="w-3.5 h-3.5 text-sky-400" /> Números frios
              </p>
              <div className="flex flex-wrap gap-2">
                {stats.cold.map(([n, q]) => (
                  <span key={n} className="px-2 py-1 rounded-lg border border-sky-500/40 bg-sky-500/10 text-xs font-mono">
                    <b>{n}</b> · {q}x
                  </span>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
      </>
      )}
    </div>

  );
}
