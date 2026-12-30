import { ArrowLeft, Heart, Eye, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { BtManagement, BtResult } from '@/lib/communityBacktest';
import { CommunityLiveRanking } from '@/components/roleta/CommunityLiveRanking';
import { formatBRL as brl } from '@/lib/automatoFormat';

type Snapshot = { reading_mode?: string; reading_count?: number; reading_items?: unknown[]; bet_items?: { key?: string; label?: string; chips?: number }[]; config?: Record<string, unknown>; house?: string };
export type CommunityStrategy = {
  id: string; strategy_id: string | null; creator_id: string; creator_name: string; name: string; description: string; strategy_type: string; table_names: string[];
  snapshot: Snapshot; status: string; hidden: boolean; views_count: number; imports_count: number; favorites_count: number; last_import_at: string | null; created_at: string; updated_at: string;
  recommended_management?: BtManagement | null; backtest_at?: string | null; backtest_rounds_limit?: number;
  admin_managed: boolean; public_title: string; public_description: string; cover_url: string | null; display_order: number; featured: boolean; category: string; is_active: boolean; provider: string;
};
export type CommunityStats = Omit<BtResult, 'financial' | 'sample'> & { financial?: BtResult['financial']; sample?: BtResult['sample']; analyzed_at?: string };
export const MGMT_LABEL: Record<string, string> = { fixed_multiplier: 'Valor com multiplicador de gale/ciclo', real_loss_recovery: 'Recuperação por Prejuízo Real', masaniello: 'Masaniello', strategy: 'Gestão da própria estratégia' };
export function mgmtLines(m?: BtManagement | null): string[] {
  if (!m) return [];
  if (m.type === 'masaniello') return [`Banca do plano: ${brl(m.initial_bank)}`, `Entradas do plano: ${m.total_entries}`, `Meta de acertos: ${m.target_wins}`, `Gales: ${m.gale_count} · Ciclos: ${m.cycle_count}`, `Aposta mínima: ${brl(m.min_stake)}${m.max_stake ? ` · máxima: ${brl(m.max_stake)}` : ''}`];
  if (m.type === 'real_loss_recovery') return [`Ficha inicial: ${brl(m.stake)}`, `Meta de lucro por ciclo: ${brl(m.recovery_target_profit)}`, `Gales: ${m.gale_count} · Ciclos: ${m.cycle_count}`];
  return [`Entrada: ${brl(m.stake)}`, `Gales: ${m.gale_count} (×${m.gale_multiplier})`, `Ciclos: ${m.cycle_count} (×${m.cycle_multiplier})`];
}

export const DISCLAIMER = 'Resultados históricos não garantem resultados futuros.';
export const MIN_OPS_FOR_RATE = 20;
export const CATEGORIES: Record<string, string> = { destaque: 'Em destaque', mais_usadas: 'Mais usadas', novas: 'Novas', conservadoras: 'Conservadoras', avancadas: 'Avançadas' };
const fmtDate = (d: string) => new Date(d).toLocaleDateString('pt-BR');
const guessProvider = (t: string) => (/mega|pragmatic|auto|brasileira|speed/i.test(t) ? 'Pragmatic' : /evolution|lightning|immersive/i.test(t) ? 'Evolution' : 'Outros');
export const providerOf = (i: CommunityStrategy) => i.provider || [...new Set(i.table_names.map(guessProvider))].join(', ') || '—';
export const typeLabel = (t: string) => (t === 'inside' ? 'Números' : t === 'mixed' ? 'Mista' : 'Externas');
export const titleOf = (i: CommunityStrategy) => i.public_title || i.name;
export const rateOf = (s?: CommunityStats | null) => (s && s.hit_rate != null && s.greens + s.losses >= MIN_OPS_FOR_RATE ? `${s.hit_rate.toLocaleString('pt-BR')}%` : 'Poucos dados');
const n = (v: number | undefined) => (v ?? 0).toLocaleString('pt-BR');
const tablesOf = (i: CommunityStrategy) => (i.table_names.length ? i.table_names.join(', ') : 'Todas');

export function CommunityStrategies({ userId, mode, onImported, onAutofollowChanged }: { userId: string; mode: 'demo' | 'real'; onImported: () => void; onAutofollowChanged: () => void }) {
  return <section className="mx-auto max-w-6xl space-y-6">
    <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">Estratégias da Comunidade</h1>
    <CommunityLiveRanking key={`${userId}:${mode}`} userId={userId} mode={mode} onImported={onImported} onAutofollowChanged={onAutofollowChanged} />
  </section>;
}

export function CommunityStrategyDetail({ item, stats, fav, busy, onBack, onFav, onImport }: { item: CommunityStrategy; stats?: CommunityStats; fav: boolean; busy: boolean; onBack: () => void; onFav?: () => void; onImport?: () => void }) {
  const c = (item.snapshot.config ?? {}) as Record<string, unknown>;
  const row = (l: string, v: React.ReactNode) => <div className="flex justify-between gap-4 border-b border-border/40 py-2 text-sm"><span className="text-muted-foreground">{l}</span><span className="text-right font-medium">{v}</span></div>;
  return <section className="mx-auto max-w-3xl space-y-5">
    <Button variant="ghost" size="sm" onClick={onBack}><ArrowLeft className="mr-1 h-4 w-4" />Voltar</Button>
    {item.cover_url && <img src={item.cover_url} alt="" className="h-44 w-full rounded-xl object-cover" />}
    <div className="flex items-start justify-between gap-3"><div><h1 className="font-display text-2xl font-semibold">{titleOf(item)}</h1><p className="text-sm text-muted-foreground">{CATEGORIES[item.category] ?? ''}</p></div>{onFav && <Button variant="ghost" size="icon" aria-label="Favoritar" onClick={onFav}><Heart className={cn('h-5 w-5', fav ? 'fill-primary text-primary' : '')} /></Button>}</div>
    {item.public_description && <p className="text-sm">{item.public_description}</p>}
    <div className="rounded-xl border border-border/60 bg-card/60 p-4">
      <p className="mb-2 font-semibold">Funcionamento</p>
      {row('Tipo', typeLabel(item.strategy_type))}
      {row('Mesa', tablesOf(item))}
      {row('Provedor', providerOf(item))}
      {row('Condição de entrada', `${item.snapshot.reading_mode ?? '—'} · ${item.snapshot.reading_count ?? 1} leitura(s)`)}
      {row('Entradas', (item.snapshot.bet_items ?? []).map((b) => b.label ?? b.key).join(', ') || '—')}
      {row('Gales / ciclos', `${Number(c.gale_count ?? 0)} / ${Number(c.cycle_count ?? 0)}`)}
    </div>
    <div className="rounded-xl border border-border/60 bg-card/60 p-4">
      <p className="mb-2 font-semibold">Resultado do backtest</p>
      {stats ? <>{row('Rodadas analisadas', n(stats.rounds))}{row('Entradas encontradas', n(stats.entries))}{row('Greens', n(stats.greens))}{row('Losses', n(stats.losses))}{stats.draws > 0 && row('Empates (sem ganho nem perda)', n(stats.draws))}{row('Acerto histórico', rateOf(stats))}
        {stats.by_gale.map((g, idx) => <div key={idx}>{row(`G${idx}`, n(g))}</div>)}
        {row('Maior sequência de greens', stats.max_green_streak)}{row('Maior sequência de losses', stats.max_loss_streak)}
        {row('Análise feita em', fmtDate(stats.analyzed_at ?? item.updated_at))}</> : <p className="text-sm text-muted-foreground">Análise em atualização.</p>}
      <p className="mt-2 flex items-center gap-1 text-xs text-muted-foreground"><Eye className="h-3 w-3" />{item.imports_count} usuários adicionaram</p>
    </div>
    {item.recommended_management && <div className="rounded-xl border border-border/60 bg-card/60 p-4"><p className="font-semibold">Gerenciamento sugerido</p><p className="mt-1 text-lg font-semibold text-primary">{MGMT_LABEL[item.recommended_management.type]}</p><ul className="mt-1 text-sm text-muted-foreground">{mgmtLines(item.recommended_management).map((l) => <li key={l}>{l}</li>)}</ul><p className="mt-2 text-xs text-muted-foreground">Configuração utilizada no backtest desta estratégia.</p>{item.recommended_management.type === 'masaniello' && <p className="mt-1 text-xs text-muted-foreground">O Masaniello é um plano único da sua conta para todas as estratégias. Para usá-lo, configure estes valores na aba Masaniello.</p>}</div>}
    <div className="rounded-xl border border-primary/50 bg-primary/10 p-4 text-sm"><p className="flex items-center gap-2 font-semibold"><Info className="h-4 w-4" />Sobre esta estratégia</p><p className="mt-1 text-muted-foreground">Ao adicionar, você recebe uma cópia independente e desligada na sua conta. Revise as configurações antes de ativar.</p><p className="mt-2 font-medium">{DISCLAIMER}</p></div>
    <Button className="h-auto min-h-11 w-full whitespace-normal py-2.5 text-center leading-snug" size="lg" disabled={busy || !onImport} onClick={onImport}>Adicionar às minhas estratégias</Button>
  </section>;
}
