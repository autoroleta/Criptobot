import { useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Star, StarOff, Search, Loader2, Power, PowerOff, Settings2 } from 'lucide-react';
import { toast } from 'sonner';
import { SimScriptEditor } from './SimScriptEditor';

interface SimState {
  enabled: boolean;
  balance: number;
  start_balance: number;
  profit: number;
}

const DATACOMPY = '98589cf1-9e39-4d2a-9239-78675bd8cf57';

const brl = (n: number | null | undefined) =>
  n == null ? '—' : Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

const limitLabel = (v: number | null | undefined, unit: string | null | undefined) =>
  v == null ? '—' : unit === 'percent' ? `${v}%` : brl(v);

function maskEmail(e?: string | null): string {
  if (!e) return '—';
  const [u, d] = e.split('@');
  if (!d) return e;
  return `${u.slice(0, 2)}${'•'.repeat(Math.max(1, u.length - 2))}@${d}`;
}

// Aceita "83000", "83.000", "83000,50" ou "83.000,50".
function parseBRL(raw: string): number | null {
  const s = (raw ?? '').trim();
  if (!s) return null;
  let norm = s.replace(/[^\d.,]/g, '');
  if (norm.includes('.') && norm.includes(',')) norm = norm.replace(/\./g, '').replace(',', '.');
  else if (norm.includes(',')) norm = norm.replace(',', '.');
  const n = Number(norm);
  return Number.isFinite(n) ? n : null;
}

/** Controle do modo Real simulado de uma conta (admin). */
function SimRealPanel({
  userId,
  state,
  eligible,
  onChange,
}: {
  userId: string;
  state: SimState | undefined;
  eligible: boolean;
  onChange: (s: SimState) => void;
}) {
  const [balanceInput, setBalanceInput] = useState('');
  const [profitInput, setProfitInput] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const cur = state ?? { enabled: false, balance: 0, start_balance: 0, profit: 0 };

  if (!eligible) {
    return (
      <p className="text-xs text-muted-foreground">
        Marque a conta como influencer para liberar o controle do Real simulado.
      </p>
    );
  }

  const apply = async (action: string, p_enabled: boolean, p_balance: number, p_start_balance: number) => {
    setBusy(action);
    const { data, error } = await (supabase as any).rpc('admin_set_sim_real', {
      p_user: userId,
      p_enabled,
      p_balance: Math.round(p_balance * 100) / 100,
      p_start_balance: Math.round(p_start_balance * 100) / 100,
    });
    setBusy(null);
    if (error || !(data as any)?.ok) {
      const code = error?.message || (data as any)?.error || 'erro';
      if (code.includes('open_simulated_bet'))
        toast.error('Há uma operação simulada aberta. Aguarde liquidar antes de mexer na banca.');
      else if (code.includes('target_not_eligible'))
        toast.error('A conta precisa estar marcada como influencer primeiro.');
      else if (code.includes('forbidden')) toast.error('Sem permissão de admin.');
      else toast.error(`Não foi possível salvar (${code}).`);
      return false;
    }
    const d = data as any;
    onChange({ enabled: d.enabled, balance: Number(d.balance), start_balance: Number(d.start_balance), profit: Number(d.profit) });
    return true;
  };

  const toggle = () => apply(cur.enabled ? 'disable' : 'enable', !cur.enabled, cur.balance, cur.start_balance);
  const saveBalance = async () => {
    const b = parseBRL(balanceInput);
    if (b == null || b < 0) return toast.error('Saldo inválido.');
    if (await apply('balance', cur.enabled, b, b)) setBalanceInput('');
  };
  const saveProfit = async () => {
    const l = parseBRL(profitInput);
    if (l == null) return toast.error('Lucro inválido.');
    const start = cur.balance - l;
    if (start < 0) return toast.error('Lucro maior que o saldo atual. Defina o saldo primeiro.');
    if (await apply('profit', cur.enabled, cur.balance, start)) setProfitInput('');
  };
  const resetProfit = () => apply('reset', cur.enabled, cur.balance, cur.balance);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs">
          <span className={cur.enabled ? 'text-emerald-500 font-medium' : 'text-muted-foreground font-medium'}>
            {cur.enabled ? 'Ligado' : 'Desligado'}
          </span>
          <div className="text-muted-foreground mt-0.5">
            Saldo <span className="text-foreground">{brl(cur.balance)}</span> · Lucro{' '}
            <span className={cur.profit >= 0 ? 'text-emerald-500' : 'text-destructive'}>{brl(cur.profit)}</span>
          </div>
        </div>
        <Button size="sm" variant={cur.enabled ? 'default' : 'outline'} disabled={busy !== null} onClick={toggle}>
          {busy === 'enable' || busy === 'disable' ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : cur.enabled ? (
            <>
              <PowerOff className="w-4 h-4 mr-1.5" /> Desligar
            </>
          ) : (
            <>
              <Power className="w-4 h-4 mr-1.5" /> Ligar
            </>
          )}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="flex gap-2">
          <Input placeholder="Saldo (ex: 83000)" value={balanceInput} onChange={(e) => setBalanceInput(e.target.value)} inputMode="decimal" />
          <Button size="sm" variant="outline" disabled={busy !== null} onClick={saveBalance}>
            {busy === 'balance' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Definir saldo'}
          </Button>
        </div>
        <div className="flex gap-2">
          <Input placeholder="Lucro agora (ex: 1500)" value={profitInput} onChange={(e) => setProfitInput(e.target.value)} inputMode="decimal" />
          <Button size="sm" variant="outline" disabled={busy !== null} onClick={saveProfit}>
            {busy === 'profit' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Definir lucro'}
          </Button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-muted-foreground">
          "Definir saldo" zera o lucro (base = saldo) e propaga o saldo em toda a plataforma. "Definir lucro" ajusta a base mantendo o saldo.
        </p>
        <Button size="sm" variant="ghost" disabled={busy !== null} onClick={resetProfit}>
          {busy === 'reset' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Resetar lucro'}
        </Button>
      </div>
    </div>
  );
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-medium tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{children}</h3>;
}

/** Card de configuração do influencer (admin): Real simulado + visão da configuração. */
function InfluencerConfigDialog({
  open,
  onOpenChange,
  userId,
  title,
  eligible,
  simState,
  onSimChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  userId: string | null;
  title: string;
  eligible: boolean;
  simState: SimState | undefined;
  onSimChange: (s: SimState) => void;
}) {
  const [cfg, setCfg] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const reload = async (uid: string) => {
    setLoading(true);
    const { data, error } = await (supabase as any).rpc('admin_get_influencer_config', { p_user: uid });
    if (error) toast.error('Não foi possível carregar a configuração.');
    setCfg(error ? null : data);
    setLoading(false);
  };

  useEffect(() => {
    if (open && userId) void reload(userId);
    if (!open) setCfg(null);
  }, [open, userId]);

  const real = cfg?.real_config;
  const demo = cfg?.demo_config;
  const botR = cfg?.bot_real;
  const botD = cfg?.bot_demo;
  const acc = cfg?.account;

  const mgmtGrid = (c: any) =>
    !c ? (
      <p className="text-xs text-muted-foreground">Sem configuração salva.</p>
    ) : (
      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
        <Field label="Ficha" value={brl(c.stake)} />
        <Field label="Tentativas (gale)" value={`${(c.gale_count ?? 0) + 1} (x${c.gale_multiplier ?? '—'})`} />
        <Field label="Recomeços (ciclo)" value={`${c.cycle_count ?? 0} (x${c.cycle_multiplier ?? '—'})`} />
        <Field label="Proteção zero" value={c.zero_protection ? 'Ligada' : 'Desligada'} />
        <Field label="Stop Win" value={limitLabel(c.stop_win, c.stop_limit_unit)} />
        <Field label="Stop Loss" value={limitLabel(c.stop_loss, c.stop_limit_unit)} />
        <Field label="Método" value={c.management_mode ?? '—'} />
      </dl>
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Configuração · {title}</DialogTitle>
          <DialogDescription>Controle o Real simulado e veja como a conta está configurada.</DialogDescription>
        </DialogHeader>

        {loading && !cfg ? (
          <div className="py-10 text-center text-muted-foreground">
            <Loader2 className="mx-auto h-5 w-5 animate-spin" />
          </div>
        ) : (
          <div className="space-y-5">
            <section className="rounded-lg border border-border/70 bg-background/50 p-3 space-y-3">
              <div className="flex items-center justify-between">
                <SectionTitle>Real simulado</SectionTitle>
                {eligible ? (
                  <Badge variant="secondary" className="text-[10px]">banca simulada · não envia à corretora</Badge>
                ) : null}
              </div>
              {userId && (
                <SimRealPanel userId={userId} state={simState} eligible={eligible} onChange={onSimChange} />
              )}
            </section>

            {eligible && userId && (
              <section className="rounded-lg border border-border/70 bg-background/50 p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <SectionTitle>Roteiro da operação</SectionTitle>
                  <Badge variant="secondary" className="text-[10px]">resultado de cada entrada/gale</Badge>
                </div>
                <SimScriptEditor userId={userId} variant="admin" />
              </section>
            )}

            <section className="space-y-3">
              <SectionTitle>Gestão Real (como está configurado)</SectionTitle>
              {mgmtGrid(real)}
              {real && (
                <p className="text-[11px] text-muted-foreground">
                  Estratégias automáticas: {real.auto_enabled ? 'ligadas' : 'desligadas'}
                </p>
              )}
            </section>

            <Separator />

            <section className="space-y-3">
              <SectionTitle>Gestão Demo</SectionTitle>
              {mgmtGrid(demo)}
            </section>

            <Separator />

            <section className="space-y-3">
              <SectionTitle>Estado do sistema</SectionTitle>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                <Field label="Bot Real" value={botR?.enabled ? 'Ligado' : 'Desligado'} />
                <Field label="Base da sessão Real" value={brl(botR?.starting_balance)} />
                <Field label="Parada Real" value={botR?.stop_reason ?? '—'} />
                <Field label="Bot Demo" value={botD?.enabled ? 'Ligado' : 'Desligado'} />
                <Field label="Base da sessão Demo" value={brl(botD?.starting_balance)} />
                <Field label="Parada Demo" value={botD?.stop_reason ?? '—'} />
              </dl>
            </section>

            <Separator />

            <section className="space-y-3">
              <SectionTitle>Conta conectada</SectionTitle>
              {acc ? (
                <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                  <Field label="Corretora" value="Corretora parceira" />
                  <Field label="E-mail" value={maskEmail(acc.username)} />
                  <Field label="Conectada" value={acc.connected ? 'Sim' : 'Não'} />
                  <Field label="Saldo registrado" value={brl(acc.last_balance)} />
                  <Field label="ID" value={acc.onewin_id ?? '—'} />
                  <Field label="Gateway" value={acc.gateway_connected ? 'Online' : 'Offline'} />
                </dl>
              ) : (
                <p className="text-xs text-muted-foreground">Nenhuma conta da corretora vinculada.</p>
              )}
            </section>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface Account {
  id: string;
  userId: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
  plan: string | null;
  status: string | null;
  hasLicense: boolean;
}

export function InfluencerManager() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [influencerIds, setInfluencerIds] = useState<string[]>([]);
  const [simMap, setSimMap] = useState<Record<string, SimState>>({});
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [configFor, setConfigFor] = useState<{ userId: string; title: string } | null>(null);

  const load = async () => {
    setLoading(true);
    const [{ data: licenses }, { data: roles }, { data: sim }, { data: profs }] = await Promise.all([
      (supabase.from('roleta_licenses') as any)
        .select('id, phone, plan, status, auth_user_id')
        .order('created_at', { ascending: false }),
      (supabase.from('user_roles') as any).select('user_id, role').eq('role', 'influencer'),
      (supabase as any).rpc('admin_list_sim_real'),
      (supabase.from('autoroleta_profiles') as any).select('user_id, name, email, phone'),
    ]);
    setInfluencerIds(((roles || []) as { user_id: string }[]).map((r) => r.user_id));

    // Base: toda conta com login (perfil). Depois sobrepõe a licença, se houver.
    const byUser = new Map<string, Account>();
    for (const p of ((profs as any[]) || [])) {
      if (!p.user_id) continue;
      byUser.set(p.user_id, {
        id: `u:${p.user_id}`, userId: p.user_id,
        name: p.name ?? null, email: p.email ?? null, phone: p.phone ?? null,
        plan: null, status: null, hasLicense: false,
      });
    }
    const extra: Account[] = [];
    for (const l of ((licenses as any[]) || [])) {
      const acc = l.auth_user_id ? byUser.get(l.auth_user_id) : undefined;
      if (acc) {
        acc.hasLicense = true;
        acc.plan = l.plan ?? acc.plan;
        acc.status = l.status ?? acc.status;
        if (!acc.phone) acc.phone = l.phone ?? null;
      } else {
        extra.push({
          id: `l:${l.id}`, userId: l.auth_user_id ?? null,
          name: null, email: null, phone: l.phone ?? null,
          plan: l.plan ?? null, status: l.status ?? null, hasLicense: true,
        });
      }
    }
    setAccounts([...byUser.values(), ...extra]);

    const map: Record<string, SimState> = {};
    for (const s of ((sim as any[]) || [])) {
      map[s.user_id] = {
        enabled: !!s.enabled,
        balance: Number(s.balance),
        start_balance: Number(s.start_balance),
        profit: Number(s.profit),
      };
    }
    setSimMap(map);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const toggle = async (acc: Account) => {
    if (!acc.userId) {
      toast.error('Esta conta ainda não tem login vinculado.');
      return;
    }
    setSaving(acc.id);
    const isInfluencer = influencerIds.includes(acc.userId);
    if (isInfluencer) {
      const { error } = await (supabase.from('user_roles') as any)
        .delete().eq('user_id', acc.userId).eq('role', 'influencer');
      if (error) toast.error('Não foi possível remover.');
      else {
        setInfluencerIds((prev) => prev.filter((id) => id !== acc.userId));
        toast.success('Modo influencer removido.');
      }
    } else {
      const { error } = await (supabase.from('user_roles') as any).insert({ user_id: acc.userId, role: 'influencer' });
      if (error) toast.error('Não foi possível marcar.');
      else {
        setInfluencerIds((prev) => [...prev, acc.userId!]);
        toast.success('Conta marcada como influencer.');
      }
    }
    setSaving(null);
  };

  const q = search.trim().toLowerCase();
  const filtered = accounts.filter((a) => {
    if (q) {
      return (
        (a.name || '').toLowerCase().includes(q) ||
        (a.email || '').toLowerCase().includes(q) ||
        (a.phone || '').toLowerCase().includes(q)
      );
    }
    // Sem busca: mostra só contas com licença ou já influencers (evita listar a base inteira).
    return a.hasLicense || (!!a.userId && influencerIds.includes(a.userId));
  });

  const eligibleFor = (uid: string | null) => !!uid && (uid === DATACOMPY || influencerIds.includes(uid));

  return (
    <div className="space-y-4">
      <div className="bg-muted/30 border border-border rounded-lg p-4">
        <p className="text-sm text-muted-foreground">
          Contas marcadas como influencer veem, dentro do menu da roleta, um item discreto
          para escolher manualmente os números que aparecem no sinal. Clique no nome para abrir o
          card de configuração: controle o modo <span className="font-medium text-foreground">Real simulado</span>
          {' '}(a conta opera em Real com banca simulada, sem enviar operação à corretora) e veja como está configurada.
        </p>
        <p className="text-2xl font-bold text-foreground mt-2">{influencerIds.length} influencer(s)</p>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por nome, email ou telefone (qualquer conta)..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>
      {!q && (
        <p className="text-[11px] text-muted-foreground -mt-2">
          Mostrando contas com licença e influencers. Busque para encontrar qualquer conta (ex.: suporte@autoroleta.com.br).
        </p>
      )}

      {loading ? (
        <p className="text-center text-muted-foreground py-8">Carregando...</p>
      ) : filtered.length === 0 ? (
        <p className="text-center text-muted-foreground py-8">Nenhuma conta encontrada</p>
      ) : (
        <div className="space-y-2">
          {filtered.map((acc) => {
            const active = !!acc.userId && influencerIds.includes(acc.userId);
            const title = acc.name || acc.phone || acc.email || 'Sem nome';
            const sim = acc.userId ? simMap[acc.userId] : undefined;
            return (
              <div key={acc.id} className="border border-border rounded-lg p-3">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={!acc.userId}
                    onClick={() => acc.userId && setConfigFor({ userId: acc.userId, title })}
                    className="group min-w-0 flex-1 text-left disabled:cursor-default"
                  >
                    <p className="flex items-center gap-1.5 text-sm font-medium text-foreground truncate group-hover:text-primary">
                      {title}
                      {acc.userId && <Settings2 className="w-3.5 h-3.5 opacity-0 group-hover:opacity-70 shrink-0" />}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {[acc.phone, acc.email].filter(Boolean).join(' · ')}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {acc.hasLicense ? `${acc.plan ?? 'licença'} · ${acc.status ?? ''}` : 'sem licença'}
                      {!acc.userId && ' · sem login vinculado'}
                      {sim?.enabled && ' · Real simulado ligado'}
                    </p>
                  </button>
                  <Button
                    size="sm"
                    variant={active ? 'default' : 'outline'}
                    disabled={saving === acc.id}
                    onClick={() => toggle(acc)}
                    className="shrink-0"
                  >
                    {saving === acc.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : active ? (
                      <>
                        <Star className="w-4 h-4 mr-1.5" /> Influencer
                      </>
                    ) : (
                      <>
                        <StarOff className="w-4 h-4 mr-1.5" /> Marcar
                      </>
                    )}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <InfluencerConfigDialog
        open={configFor !== null}
        onOpenChange={(o) => !o && setConfigFor(null)}
        userId={configFor?.userId ?? null}
        title={configFor?.title ?? ''}
        eligible={eligibleFor(configFor?.userId ?? null)}
        simState={configFor?.userId ? simMap[configFor.userId] : undefined}
        onSimChange={(s) =>
          configFor?.userId && setSimMap((prev) => ({ ...prev, [configFor.userId]: s }))
        }
      />
    </div>
  );
}
