import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';
import { baccaratErrorText, getBaccaratPatterns, refreshBaccaratPatterns } from '@/lib/baccaratApi';

/** Padrões minerados no histórico. Somente descritivo. */
type Sym = 'player' | 'banker' | 'tie';
const SHORT: Record<Sym, string> = { player: 'J', banker: 'B', tie: 'E' };
const BG: Record<Sym, string> = { player: 'bg-bac-player', banker: 'bg-bac-banker', tie: 'bg-muted-foreground' };
const KEY = 'operai.baccarat.autoPatterns';

const pct = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? `${(v * 100).toFixed(1).replace('.', ',')}%` : '—');
const fmt = (s: unknown) => {
  if (typeof s !== 'number') return '—';
  const d = new Date(s * 1000); const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
};

function Dot({ s }: { s: string }) {
  const k = (['player', 'banker', 'tie'].includes(s) ? s : 'tie') as Sym;
  return <span className={cn('flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-bac-ink', BG[k])}>{SHORT[k]}</span>;
}

export function BaccaratPatterns() {
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);
  const [notice, setNotice] = useState(false);
  const [enabled, setEnabled] = useState(() => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } });

  const load = useCallback(async () => {
    try { setData(await getBaccaratPatterns()); setErr(null); } catch (e) { setErr((e as Error).message); }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 60_000); return () => clearInterval(t); }, [load]);

  const toggle = (v: boolean) => { setEnabled(v); try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* ignore */ } };
  const refresh = () => {
    setNotice(true); setTimeout(() => setNotice(false), 3000);
    refreshBaccaratPatterns().catch((e) => setErr((e as Error).message));
  };

  const patterns: any[] = Array.isArray(data?.patterns) ? data.patterns : [];
  const status = data?.miner_status ?? {};

  return <section className="rounded-[var(--radius-card)] bg-surface p-5 sm:p-6 space-y-4">
    <p className="text-xs text-muted-foreground">Padrões são calculados sobre o histórico observado e não garantem resultados futuros. Assertividade passada não é garantia de assertividade futura.</p>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-xl font-semibold tracking-tight">Padrões automáticos</h2>
      <div className="flex items-center gap-4">
        <label className="flex items-center gap-2 text-sm"><Switch checked={enabled} onCheckedChange={toggle} />Usar padrões automáticos</label>
        <Button size="sm" variant="outline" onClick={refresh}><RefreshCw className="mr-1 h-4 w-4" />Atualizar agora</Button>
      </div>
    </div>
    {notice && <p className="text-sm text-success">Mineração iniciada em background</p>}
    {err && <p className="text-sm text-destructive">{baccaratErrorText(err)}</p>}
    {data && status.last_run_at == null && <p className="text-sm text-muted-foreground">Primeira mineração ainda não concluída.</p>}
    {data && status.last_run_at != null && patterns.length === 0 && <p className="text-sm text-muted-foreground">Nenhum padrão encontrado ainda. O minerador roda a cada hora conforme o histórico cresce. Com mais rodadas coletadas, padrões válidos aparecerão aqui.</p>}
    {patterns.length > 0 && <ul className="space-y-3">{patterns.map((p) => {
      const rec = p.accuracy_recent;
      const warn = typeof rec === 'number' && rec >= 0.5 && rec <= 0.52;
      return <li key={p.pattern_key} className="rounded-xl bg-surface-muted/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {(p.sequence ?? []).map((s: string, i: number) => <Dot key={i} s={s} />)}
            <ArrowRight className="mx-1 h-4 w-4 text-muted-foreground" /><Dot s={p.target} />
          </div>
          <span className={cn('text-xs font-medium', p.active ? 'text-success' : 'text-muted-foreground')}>{p.active ? '● Ativo' : '○ Inativo'}</span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-3 text-xs sm:grid-cols-5">
          <div><dt className="text-muted-foreground">Treino</dt><dd className="font-semibold tabular-nums">{pct(p.accuracy_train)}</dd></div>
          <div><dt className="text-muted-foreground">Validação</dt><dd className="font-semibold tabular-nums">{pct(p.accuracy_val)}</dd></div>
          <div><dt className="text-muted-foreground">Recente</dt><dd className={cn('flex items-center gap-1 font-semibold tabular-nums', warn && 'text-warning')}>{warn && <AlertTriangle className="h-3 w-3" />}{pct(rec)}</dd></div>
          <div><dt className="text-muted-foreground">Ocorrências</dt><dd className="font-semibold tabular-nums">{p.occurrences ?? '—'}</dd></div>
          <div><dt className="text-muted-foreground">Atualizado</dt><dd className="font-semibold tabular-nums">{fmt(p.updated_at)}</dd></div>
        </dl>
      </li>;
    })}</ul>}
  </section>;
}
