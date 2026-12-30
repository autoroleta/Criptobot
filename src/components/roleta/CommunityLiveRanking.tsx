import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { BarChart3, Loader2, Lock, Sparkles, TrendingUp, Users } from 'lucide-react';
import { CommunityAccessModal } from '@/components/roleta/CommunityAccessModal';
import { cn } from '@/lib/utils';
import { formatBRL } from '@/lib/automatoFormat';
import { CommunityRankingLoader } from '@/components/roleta/CommunityRankingLoader';

type BetItem = { key?: string; label?: string };

type CommunityRankedStrategy = {
  signature: string;
  name: string | null;
  bet_items: BetItem[] | null;
  reading_items: BetItem[] | null;
  reading_mode: string | null;
  reading_count: number | null;
  bet_target_type: string | null;
  total_operations: number;
  distinct_users: number;
  wins: number;
  losses: number;
  draws: number;
  win_rate_pct: number | null;
  total_profit: number;
  total_staked: number;
  roi_pct: number | null;
  last_activity: string | null;
};

function itemsLabel(items: BetItem[] | null | undefined) {
  return (items ?? []).map((item) => item.label ?? item.key ?? '').filter(Boolean).join(' + ') || '—';
}

type AutofollowRow = { mode: 'demo' | 'real'; enabled: boolean; top_n: number; real_consent_accepted_at: string | null };
type RankingPreview = Pick<CommunityRankedStrategy, 'name' | 'roi_pct'>;
type RankingView = { can_use: true; rows: CommunityRankedStrategy[] } | { can_use: false; rows: RankingPreview[] };

export function CommunityLiveRanking({ userId, mode, onImported, onAutofollowChanged }: { userId: string; mode: 'demo' | 'real'; onImported: () => void; onAutofollowChanged: () => void }) {
  const [ranking, setRanking] = useState<RankingView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busySignature, setBusySignature] = useState<string | null>(null);
  const [access, setAccess] = useState<{ open: boolean; strategy: RankingPreview | null }>({ open: false, strategy: null });
  const openAccess = ({ name, roi_pct }: RankingPreview) => setAccess({ open: true, strategy: { name, roi_pct } });
  const [reloadKey, setReloadKey] = useState(0);
  const canUse = ranking?.can_use === true;
  const refreshRanking = () => setReloadKey((key) => key + 1);

  const [autofollow, setAutofollow] = useState<AutofollowRow | null>(null);
  const [autofollowBusy, setAutofollowBusy] = useState(false);
  const [showRealConsent, setShowRealConsent] = useState(false);
  const [pendingTopN, setPendingTopN] = useState(3);

  useEffect(() => {
    let current = true;
    setLoading(true);
    setError(null);
    setRanking(null);
    void supabase.rpc('get_iautobet_community_ranking_view').then(({ data, error: rpcError }) => {
      if (!current) return;
      setLoading(false);
      if (rpcError || !data || typeof data !== 'object' || Array.isArray(data) || typeof data.can_use !== 'boolean' || !Array.isArray(data.rows)) {
        setError('Não foi possível carregar o ranking da comunidade agora.');
        return;
      }
      setRanking(data as unknown as RankingView);
    });
    return () => { current = false; };
  }, [userId, reloadKey]);

  const [followReload, setFollowReload] = useState(0);
  useEffect(() => {
    if (!canUse) return;
    let current = true;
    void supabase
      .from('iautobet_ranking_autofollow')
      .select('mode, enabled, top_n, real_consent_accepted_at')
      .eq('user_id', userId)
      .eq('mode', mode)
      .maybeSingle()
      .then(({ data }) => {
        if (!current) return;
        const row = (data as AutofollowRow | null) ?? null;
        setAutofollow(row);
        setPendingTopN(row?.top_n ?? 3);
      });
    return () => { current = false; };
  }, [canUse, mode, userId, followReload]);

  const applyAutofollow = async (opts: { enabled: boolean; topN: number; realConsent?: boolean }) => {
    setAutofollowBusy(true);
    const { error: rpcError } = await supabase.rpc('set_iautobet_ranking_autofollow', {
      p_mode: mode,
      p_enabled: opts.enabled,
      p_top_n: opts.topN,
      p_real_consent: opts.realConsent ?? false,
    });
    setAutofollowBusy(false);
    if (rpcError) {
      if (rpcError.message?.includes('ranking_autofollow_consent_required')) {
        setShowRealConsent(true);
        return false;
      }
      if (rpcError.message?.includes('community_ranking_access_required')) {
        refreshRanking();
        return false;
      }
      toast.error('Não foi possível atualizar o seguir ranking automaticamente agora.');
      return false;
    }
    setFollowReload((key) => key + 1);
    onAutofollowChanged();
    return true;
  };

  const handleToggle = async (checked: boolean) => {
    if (checked && mode === 'real' && !autofollow?.real_consent_accepted_at) {
      setShowRealConsent(true);
      return;
    }
    const ok = await applyAutofollow({ enabled: checked, topN: pendingTopN });
    if (ok) toast.success(checked ? 'Agora o sistema segue o ranking da comunidade automaticamente.' : 'Seguir o ranking automaticamente foi desativado.');
  };

  const confirmRealConsentAndEnable = async () => {
    setShowRealConsent(false);
    const ok = await applyAutofollow({ enabled: true, topN: pendingTopN, realConsent: true });
    if (ok) toast.success('Agora o sistema segue o ranking da comunidade automaticamente no Real.');
  };

  const handleTopNChange = async (value: string) => {
    const n = Number(value);
    setPendingTopN(n);
    if (autofollow?.enabled) {
      await applyAutofollow({ enabled: true, topN: n });
    }
  };

  const useStrategy = async (row: CommunityRankedStrategy) => {
    setBusySignature(row.signature);
    const { error: rpcError } = await supabase.rpc('use_iautobet_community_ranked_strategy', { p_signature: row.signature, p_target_mode: mode });
    setBusySignature(null);
    if (rpcError) {
      if (rpcError.message?.includes('community_ranking_access_required')) {
        refreshRanking();
        openAccess(row);
        return;
      }
      toast.error('Não foi possível adicionar essa estratégia agora.');
      return;
    }
    toast.success('Estratégia adicionada à sua conta. Revise as configurações antes de ativar.');
    onImported();
  };

  return (
    <section className="space-y-4">
      <CommunityAccessModal open={access.open} strategy={access.strategy} onOpenChange={(open) => setAccess((current) => ({ ...current, open }))} />
      <div>
        <h2 className="font-display text-xl font-semibold tracking-tight">Ranking ao vivo da comunidade</h2>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">O ranking reúne estratégias com retorno positivo no histórico combinado do Demo e do Real. O ROI é o resultado líquido em relação ao valor apostado.</p>
        <p className="mt-2 text-xs font-medium text-muted-foreground">Resultados passados não garantem resultados futuros.</p>
      </div>
      {canUse && <div className="rounded-xl border border-primary/40 bg-primary/5 p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div>
              <p className="text-sm font-semibold">Seguir o ranking automaticamente</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Ativado, o sistema adota os melhores padrões do ranking como estratégias automáticas e troca sozinho sempre que o ranking mudar{mode === 'real' ? ' (também no Real)' : ''}.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <Select value={String(pendingTopN)} onValueChange={handleTopNChange} disabled={autofollowBusy}>
              <SelectTrigger className="h-9 w-[84px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <SelectItem key={n} value={String(n)}>Top {n}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Switch checked={!!autofollow?.enabled} disabled={autofollowBusy} onCheckedChange={(checked) => void handleToggle(checked)} />
          </div>
        </div>
      </div>}

      <AlertDialog open={canUse && showRealConsent} onOpenChange={setShowRealConsent}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ativar no modo Real</AlertDialogTitle>
            <AlertDialogDescription>
              Ao confirmar, o sistema passa a criar e trocar estratégias no seu modo Real sozinho, seguindo os melhores padrões do ranking da comunidade, sem pedir confirmação a cada troca. As estratégias criadas usam a mesma gestão de risco (valor, gale, limites) já configurada para suas estratégias automáticas no Real, e só operam nas mesas em que você já tem um gerador Real habilitado. Você pode desativar essa opção a qualquer momento.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmRealConsentAndEnable()}>Confirmar e ativar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <div className="rounded-[var(--radius-card)] bg-surface p-4 sm:p-6">
        {loading && <CommunityRankingLoader />}
        {!loading && error && <div className="space-y-3 py-6 text-center"><p className="text-sm text-destructive" role="alert">{error}</p><Button size="sm" variant="outline" onClick={refreshRanking}>Tentar novamente</Button></div>}
        {!loading && ranking?.rows.length === 0 && (
          <div className="flex flex-col items-center justify-center px-6 py-10 text-center">
            <BarChart3 className="h-5 w-5 text-muted-foreground" />
            <p className="mt-3 text-sm font-medium">Ainda não há estratégias com amostra suficiente.</p>
            <p className="mt-1 text-xs text-muted-foreground">O ranking só mostra combinações testadas por pelo menos 2 usuários, com um mínimo de operações, e que deram lucro no total.</p>
          </div>
        )}
        {!loading && ranking?.can_use === false && ranking.rows.length > 0 && (
          <div className="grid gap-3 lg:grid-cols-2">
            {ranking.rows.map((row, index) => (
              <article key={`${index}-${row.name}`} className={cn('rounded-xl border border-border/60 bg-card/60 p-4', index === 0 && 'border-primary/60 bg-primary/5')}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">#{index + 1} no ranking</p>
                    <h3 className="mt-1 break-words text-sm font-semibold sm:text-base">{row.name || 'Estratégia da comunidade'}</h3>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">ROI histórico</p>
                    <p className="mt-1 font-display text-lg font-semibold tabular-nums text-success">{row.roi_pct == null ? '—' : `${row.roi_pct > 0 ? '+' : ''}${row.roi_pct.toLocaleString('pt-BR')}%`}</p>
                  </div>
                </div>
                <div aria-hidden="true" className="my-3 space-y-2 rounded-lg border border-border/50 bg-background/50 p-3">
                  <div className="h-2 w-3/4 rounded-full bg-muted-foreground/30 blur-[3px]" />
                  <div className="flex gap-3">
                    <span className="h-2 w-10 rounded-full bg-muted-foreground/25 blur-[3px]" />
                    <span className="h-2 w-16 rounded-full bg-muted-foreground/25 blur-[3px]" />
                    <span className="h-2 w-12 rounded-full bg-muted-foreground/25 blur-[3px]" />
                  </div>
                </div>
                <Button size="sm" className="w-full sm:w-auto" onClick={() => openAccess(row)}><Lock aria-hidden="true" />Usar estratégia</Button>
              </article>
            ))}
          </div>
        )}
        {!loading && ranking?.can_use === true && ranking.rows.length > 0 && (
          <div className="animate-in fade-in slide-in-from-top-2 space-y-3 duration-500">
            {ranking.rows.map((row, index) => (
              <article key={row.signature} className={cn('rounded-xl border border-border/60 bg-card/60 p-4', index === 0 && 'border-primary/60 bg-primary/5')}>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {index === 0 && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-primary">Melhor</span>}
                      <h3 className="truncate font-semibold">{row.name || 'Estratégia da comunidade'}</h3>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Entra em <span className="font-medium text-foreground">{itemsLabel(row.bet_items)}</span>.
                    </p>
                  </div>
                  <Button size="sm" disabled={busySignature === row.signature} onClick={() => void useStrategy(row)} className="shrink-0">
                    {busySignature === row.signature ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Usar esta estratégia'}
                  </Button>
                </div>
                <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Retorno sobre risco</dt>
                    <dd className="mt-0.5 flex items-center gap-1 font-semibold tabular-nums text-success"><TrendingUp className="h-3.5 w-3.5" />{row.roi_pct != null ? `+${row.roi_pct}%` : '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Acerto</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums">{row.win_rate_pct != null ? `${row.win_rate_pct}%` : '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Operações</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums">{row.total_operations}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] uppercase tracking-wide text-muted-foreground">Usuários</dt>
                    <dd className="mt-0.5 flex items-center gap-1 font-semibold tabular-nums"><Users className="h-3.5 w-3.5 text-muted-foreground" />{row.distinct_users}</dd>
                  </div>
                </dl>
                <p className="mt-2 text-[11px] text-muted-foreground">Resultado financeiro agregado: {formatBRL(row.total_profit)} · Resultados passados não garantem resultados futuros.</p>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
