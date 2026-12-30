import { useBacboResults, type BacboOutcome } from '@/hooks/useBacboResults';
import { useAdmin } from '@/hooks/useAdmin';
import { canUseBacboLab } from '@/lib/adminFeatures';
import { BacboBacktestLab } from './BacboBacktestLab';
import { cn } from '@/lib/utils';
import { Loader2, Radio, Flame, Layers } from 'lucide-react';

const TONE: Record<BacboOutcome, { bubble: string; bar: string; label: string }> = {
  Banker: { bubble: 'bg-violet-600/85 text-white border-violet-400/50', bar: 'bg-violet-500', label: 'Banker' },
  Player: { bubble: 'bg-blue-600/85 text-white border-blue-400/50', bar: 'bg-blue-500', label: 'Player' },
  Tie: { bubble: 'bg-green-600/85 text-white border-green-400/50', bar: 'bg-green-500', label: 'Tie' },
};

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

export function BacboCatalogador() {
  const { results, stats, isLoading } = useBacboResults(2000);
  const { user } = useAdmin();
  const showLab = canUseBacboLab(user?.id);

  const lastAt = results[0]?.created_at ? new Date(results[0].created_at).toLocaleTimeString('pt-BR') : '--';

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="rounded-xl border border-border p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Total registrado</p>
          <p className="text-2xl font-bold font-mono">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-border p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <Flame className="w-3 h-3 text-orange-400" /> Sequência atual
          </p>
          <p className="text-2xl font-bold font-mono">
            {stats.streak > 0 ? `${stats.streak}x` : '--'}{' '}
            {stats.streakSide && (
              <span className={cn('text-sm', stats.streakSide === 'Banker' ? 'text-violet-400' : 'text-blue-400')}>
                {stats.streakSide}
              </span>
            )}
          </p>
        </div>
        <div className="rounded-xl border border-border p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Banker</p>
          <p className="text-2xl font-bold font-mono text-violet-400">{pct(stats.banker, stats.total)}%</p>
        </div>
        <div className="rounded-xl border border-border p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Player</p>
          <p className="text-2xl font-bold font-mono text-blue-400">{pct(stats.player, stats.total)}%</p>
        </div>
        <div className="rounded-xl border border-border p-4">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Empate</p>
          <p className="text-2xl font-bold font-mono text-green-400">{pct(stats.tie, stats.total)}%</p>
        </div>
      </div>

      <div className="rounded-xl border border-border p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="flex items-center gap-2 text-sm font-medium">
            <Radio className="w-4 h-4 text-green-400 animate-pulse" />
            Últimos resultados ({stats.total})
          </span>
          <span className="text-xs text-muted-foreground">Último: {lastAt}</span>
        </div>

        {isLoading ? (
          <div className="flex justify-center py-8"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
        ) : stats.total === 0 ? (
          <p className="text-sm text-muted-foreground py-6 text-center">Nenhum resultado recebido do BacBo ainda.</p>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5 max-h-[260px] overflow-y-auto pr-1">
              {results.map((r, i) => (
                <span
                  key={r.id}
                  title={`${r.resultado} · ${new Date(r.created_at).toLocaleString('pt-BR')}`}
                  className={cn(
                    'w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold border',
                    TONE[r.resultado].bubble,
                    i === 0 && 'ring-2 ring-amber-400',
                  )}
                >
                  {r.resultado === 'Banker' ? 'B' : r.resultado === 'Player' ? 'P' : 'T'}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-full bg-violet-600 inline-block" /> Banker</span>
              <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" /> Player</span>
              <span className="flex items-center gap-1.5"><i className="w-2.5 h-2.5 rounded-full bg-green-600 inline-block" /> Tie</span>
            </div>
          </>
        )}
      </div>

      {stats.total > 0 && (
        <div className="rounded-xl border border-border p-4 space-y-3">
          <p className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-1">
            <Layers className="w-3.5 h-3.5" /> Percentual de vitórias (últimos {stats.total} registros)
          </p>
          <StatBar label="Banker" value={stats.banker} total={stats.total} tone={TONE.Banker.bar} />
          <StatBar label="Player" value={stats.player} total={stats.total} tone={TONE.Player.bar} />
          <StatBar label="Tie" value={stats.tie} total={stats.total} tone={TONE.Tie.bar} />
        </div>
      )}

      {showLab && <BacboBacktestLab results={results} />}
    </div>
  );
}
