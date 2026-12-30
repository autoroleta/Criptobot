import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, RefreshCw, Search, Users, Ban, Key, Unlink, Power, Timer, ShieldCheck, CreditCard, History, Wallet, Check, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { edgeErrorMessage } from '@/lib/edgeError';
import { recordManualOrder } from '@/lib/manualOrder';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format, endOfDay, startOfDay, addDays } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarIcon } from 'lucide-react';
import { AdminClientBalanceChart } from '@/components/admin/AdminClientBalanceChart';
import { AdminClientCrash } from '@/components/admin/AdminClientCrash';
import { RoletaUserPlays } from '@/components/admin/RoletaUserPlays';
import { useNavigate } from 'react-router-dom';

interface Client {
  id: string; email: string | null; name: string | null; phone: string | null; hasProfile: boolean;
  createdAt: string; lastSignInAt: string | null; emailConfirmed: boolean; blocked: boolean; isAdmin: boolean;
  oneWin: { username: string; onewinId?: string | null; connected: boolean; balance: number | null; confirmedAt: string | null; lastError: string | null } | null;
  realAccess: boolean; trialStartedAt: string | null; trialEndsAt: string | null; connectBonusAt?: string | null; demoOn: boolean; realOn: boolean;
  license: { id: string; plan: string; status: string; expiresAt: string | null } | null;
}
type Filter = 'all' | 'licensed' | 'trial' | 'onewin' | 'online' | 'blocked';
type Plan = 'mensal' | 'anual' | 'vitalicio';

const fmt = (d: string | null) => (d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const brl = (v: number | null | undefined) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const licensed = (c: Client) => c.license?.status === 'active';
const inTrial = (c: Client) => !licensed(c) && !!c.trialEndsAt && new Date(c.trialEndsAt).getTime() > Date.now();
const initials = (c: Client) => (c.name || c.email || '?').split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((s) => s[0]!.toUpperCase()).join('');

/** Para prova social: oculta a maior parte do nome e do e-mail, mantendo o suficiente para identificar o registro. */
function maskName(name: string | null) {
  if (!name) return '(sem nome)';
  const parts = name.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
  if (parts.length === 1) {
    const w = parts[0];
    return w.length <= 2 ? `${w[0]}.` : `${w.slice(0, 2)}${'*'.repeat(Math.max(2, w.length - 2))}`;
  }
  return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
}
function maskEmail(email: string | null) {
  if (!email) return '—';
  const [user, domain] = email.split('@');
  if (!domain) return '***';
  const visible = user.slice(0, Math.min(2, user.length));
  return `${visible}${'*'.repeat(Math.max(3, user.length - visible.length))}@${domain}`;
}
/** Mascara apenas quando o texto parece um e-mail; usado em campos que às vezes trazem outro identificador (ex.: login 1win). */
function maskIfEmail(text: string | null | undefined) {
  if (!text) return text ?? null;
  return text.includes('@') ? maskEmail(text) : text;
}

function accessBadge(c: Client) {
  if (c.blocked) return <Badge variant="destructive">Bloqueado</Badge>;
  if (licensed(c)) return <Badge className="bg-accent text-accent-foreground hover:bg-accent/90">Licença {c.license!.plan}</Badge>;
  if (inTrial(c)) return <Badge variant="secondary">Teste grátis</Badge>;
  if (c.trialStartedAt) return <Badge variant="outline">Teste expirado</Badge>;
  return <Badge variant="outline">Sem acesso</Badge>;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="flex justify-between gap-3 py-1.5 text-sm border-b border-border/50 last:border-0"><span className="text-muted-foreground shrink-0">{label}</span><span className="text-right break-all">{children}</span></div>;
}

export function OperAIClientsPanel() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const [openingWa, setOpeningWa] = useState(false);
  const openWhatsapp = async (phone: string, userId: string) => {
    if (openingWa) return;
    setOpeningWa(true);
    try {
      const { data, error } = await supabase.functions.invoke('operai-support', { body: { action: 'agent_open_whatsapp', phone, userId } });
      if (error || !data?.ticketId) { toast.error(await edgeErrorMessage(error, 'Não foi possível abrir a conversa no WhatsApp.')); return; }
      navigate(`/admin/suporte?ticket=${data.ticketId}`);
    } finally { setOpeningWa(false); }
  };
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [privacyMode, setPrivacyMode] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [plan, setPlan] = useState<Plan>('mensal');
  const [busy, setBusy] = useState<string | null>(null);
  const [plays, setPlays] = useState(false);
  const selected = clients.find((c) => c.id === selectedId) || null;

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke('admin-clients', { body: { action: 'list' } });
    setLoading(false);
    if (error) { toast.error(await edgeErrorMessage(error, 'Não foi possível carregar os clientes.')); return; }
    setClients(((data?.users || []) as Client[]).map((client) => {
      const id = client.oneWin?.onewinId;
      return id?.startsWith('login:')
        ? { ...client, oneWin: { ...client.oneWin!, onewinId: null } }
        : client;
    }));
  };
  useEffect(() => { load(); }, []);

  const counts = useMemo(() => ({
    all: clients.length,
    licensed: clients.filter(licensed).length,
    trial: clients.filter(inTrial).length,
    onewin: clients.filter((c) => c.oneWin?.connected).length,
    online: clients.filter((c) => c.realOn || c.demoOn).length,
    blocked: clients.filter((c) => c.blocked).length,
  }), [clients]);

  const totalBanca = useMemo(() => clients.reduce((sum, c) =>
    sum + (c.oneWin?.connected && Number.isFinite(c.oneWin.balance) ? Number(c.oneWin.balance) : 0), 0), [clients]);

  const filtered = useMemo(() => {
    const s = search.trim().toLowerCase();
    const digits = s.replace(/\D/g, '');
    return clients.filter((c) => {
      if (filter === 'licensed' && !licensed(c)) return false;
      if (filter === 'trial' && !inTrial(c)) return false;
      if (filter === 'onewin' && !c.oneWin?.connected) return false;
      if (filter === 'online' && !(c.realOn || c.demoOn)) return false;
      if (filter === 'blocked' && !c.blocked) return false;
      if (!s) return true;
      return (c.email || '').toLowerCase().includes(s) || (c.name || '').toLowerCase().includes(s)
        || (c.oneWin?.onewinId || '').toLowerCase().includes(s)
        || (c.oneWin?.username || '').toLowerCase().includes(s) || (!!digits && (c.phone || '').replace(/\D/g, '').includes(digits));
    });
  }, [clients, search, filter]);

  const open = (c: Client) => { setSelectedId(c.id); setPassword(''); setPlan((c.license?.plan as Plan) || 'mensal'); };

  const run = async (action: string, extra: Record<string, unknown> = {}, ok = 'Feito.', fn = 'admin-clients') => {
    if (!selected) return;
    setBusy(action);
    const { error } = await supabase.functions.invoke(fn, { body: { action, user_id: selected.id, ...extra } });
    setBusy(null);
    if (error) { toast.error(await edgeErrorMessage(error, 'Não foi possível concluir.')); return; }
    toast.success(ok);
    if (action === 'set_password') setPassword('');
    load();
  };

  const [trialDate, setTrialDate] = useState<Date | undefined>();
  const grantTrial = () => {
    if (!trialDate) return;
    run('grant_trial', { ends_at: endOfDay(trialDate).toISOString() }, `Teste liberado até ${format(trialDate, 'dd/MM/yyyy')}.`);
  };

  const grantLicense = async () => {
    if (!selected) return;
    setBusy('grant');
    try {
      let licenseId = selected.license?.id;
      if (licenseId) {
        const { error } = await supabase.from('roleta_licenses').update({ plan, status: 'pending' }).eq('id', licenseId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from('roleta_licenses')
          .insert({ phone: selected.phone, email: selected.email, auth_user_id: selected.id, plan, status: 'pending', amount_paid: 0 } as any)
          .select('id').single();
        if (error) throw error;
        licenseId = data.id;
      }
      const { error: fnErr } = await supabase.functions.invoke('roleta-activate-license-v2', { body: { license_id: licenseId } });
      if (fnErr) throw new Error(await edgeErrorMessage(fnErr, 'Erro ao liberar licença'));
      const price = await recordManualOrder({ phone: selected.phone || '', plan, licenseId, customerName: selected.name });
      toast.success(`Licença ${plan} liberada · R$ ${price.toFixed(2)} lançado no financeiro`);
      load();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao liberar licença');
    } finally { setBusy(null); }
  };

  const revokeLicense = async () => {
    if (!selected?.license?.id || !window.confirm('Revogar a licença deste cliente?')) return;
    setBusy('revoke');
    const { error } = await supabase.from('roleta_licenses').update({ status: 'expired' }).eq('id', selected.license.id);
    setBusy(null);
    if (error) { toast.error(error.message); return; }
    toast.success('Licença revogada.');
    load();
  };

  const stats: { key: Filter; label: string }[] = [
    { key: 'all', label: 'Todos' }, { key: 'licensed', label: 'Licenciados' }, { key: 'trial', label: 'Em teste' },
    { key: 'onewin', label: '1win conectada' }, { key: 'online', label: 'Sistema ligado' }, { key: 'blocked', label: 'Bloqueados' },
  ];

  return (
    <div className="ranking-commercial space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="ranking-title flex items-center gap-2 text-lg font-semibold"><Users className="h-5 w-5 text-accent" /> Gestão de clientes</h2>
          <p className="text-sm text-muted-foreground">Todas as contas da plataforma em um só lugar.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={privacyMode ? 'default' : 'outline'}
            className={privacyMode ? 'bg-accent text-accent-foreground hover:bg-accent/90' : ''}
            onClick={() => setPrivacyMode((v) => !v)}
            title="Oculta parte do nome e do e-mail dos clientes, útil antes de tirar print para prova social"
          >
            {privacyMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} {privacyMode ? 'Dados ocultos' : 'Ocultar dados'}
          </Button>
          <Button size="sm" variant="outline" onClick={load} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Atualizar
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
        {stats.map((s) => (
          <button key={s.key} onClick={() => setFilter(s.key)}
            className={cn('rounded-lg border p-3 text-left transition-colors', filter === s.key ? 'border-accent bg-accent/10' : 'border-border bg-card hover:bg-accent/5')}>
            <div className="ranking-title text-2xl font-semibold tabular-nums">{counts[s.key]}</div>
            <div className="text-xs text-muted-foreground">{s.label}</div>
          </button>
        ))}
        <div className="col-span-2 min-w-0 overflow-hidden rounded-lg border border-accent/40 bg-accent/5 p-3 text-left sm:col-span-2 lg:col-span-1">
          <div className="ranking-title truncate text-lg font-semibold tabular-nums text-accent lg:text-xl" title={brl(totalBanca)}>{brl(totalBanca)}</div>
          <div className="text-xs text-muted-foreground">Bancas 1win somadas</div>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="relative border-b border-border p-3">
          <Search className="absolute left-5 top-5 h-4 w-4 text-muted-foreground" />
          <Input className="pl-8" placeholder="Buscar por nome, e-mail, telefone, conta ou ID 1win" aria-label="Buscar clientes por nome, e-mail, telefone, conta ou ID 1win" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="hidden md:grid grid-cols-[2fr_1.2fr_1fr_1.2fr_1fr_1fr] gap-3 px-4 py-2 text-xs font-medium uppercase tracking-wide text-muted-foreground border-b border-border">
          <span>Cliente</span><span>Acesso</span><span>ID 1win</span><span>1win</span><span>Sistema</span><span>Cadastro</span>
        </div>
        <div className="max-h-[60vh] overflow-auto divide-y divide-border">
          {filtered.map((c) => (
            <button key={c.id} onClick={() => open(c)}
              className="ranking-row grid w-full grid-cols-1 gap-2 border-b border-transparent px-4 py-3 text-left transition-colors hover:border-accent/25 hover:bg-accent/5 md:grid-cols-[2fr_1.2fr_1fr_1.2fr_1fr_1fr] md:items-center md:gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-accent-foreground"
                  style={{ background: 'linear-gradient(135deg, hsl(var(--accent)), hsl(var(--accent) / 0.55))' }}
                >{initials(c)}</div>
                <div className="min-w-0">
                  <div className="truncate font-medium">{privacyMode ? maskName(c.name) : (c.name || '(sem nome)')} {c.isAdmin && <Badge variant="secondary" className="ml-1">Admin</Badge>}</div>
                  <div className="truncate text-xs text-muted-foreground">{privacyMode ? maskEmail(c.email) : c.email}{c.phone ? ` · ${privacyMode ? '****' + c.phone.slice(-2) : c.phone}` : ''}</div>
                </div>
              </div>
              <div>{accessBadge(c)}</div>
              <div className="min-w-0 break-all text-sm tabular-nums">
                <span className="text-muted-foreground md:hidden">ID 1win: </span>
                {c.oneWin?.onewinId || <span className="text-muted-foreground">Não informado</span>}
              </div>
              <div className="text-sm">{c.oneWin?.connected ? <span className="font-mono font-semibold text-accent">{brl(c.oneWin.balance)}</span> : <span className="text-muted-foreground">Não conectada</span>}</div>
              <div className="flex gap-1">
                {c.realOn && <Badge className="bg-accent text-accent-foreground hover:bg-accent/90">Real</Badge>}
                {c.demoOn && <Badge variant="secondary">Demo</Badge>}
                {!c.realOn && !c.demoOn && <span className="text-sm text-muted-foreground">Desligado</span>}
              </div>
              <div className="text-xs text-muted-foreground">{fmt(c.createdAt)}</div>
            </button>
          ))}
          {loading && clients.length === 0 && <div className="flex justify-center p-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>}
          {!loading && filtered.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Nenhum cliente encontrado.</p>}
        </div>
      </Card>

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelectedId(null)}>
        <DialogContent className="admin-scope ranking-commercial max-w-2xl max-h-[90dvh] overflow-auto border-accent/25 bg-background">
          {selected && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-full font-semibold text-accent-foreground"
                    style={{ background: 'linear-gradient(135deg, hsl(var(--accent)), hsl(var(--accent) / 0.55))' }}
                  >{initials(selected)}</div>
                  <div className="min-w-0">
                    <DialogTitle className="ranking-title truncate">{privacyMode ? maskName(selected.name) : (selected.name || selected.email)}</DialogTitle>
                    <DialogDescription className="truncate">{privacyMode ? maskEmail(selected.email) : selected.email}</DialogDescription>
                  </div>
                  <div className="ml-auto flex items-center gap-2">
                    <Button
                      size="icon" variant="ghost" className="h-8 w-8 text-muted-foreground hover:text-foreground"
                      onClick={() => setPrivacyMode((v) => !v)}
                      title="Ocultar dados do cliente para print"
                      aria-label={privacyMode ? 'Mostrar dados do cliente' : 'Ocultar dados do cliente'}
                    >
                      {privacyMode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                    {accessBadge(selected)}
                  </div>
                </div>
              </DialogHeader>

              <Tabs defaultValue="resumo">
                <TabsList className="grid w-full grid-cols-5 rounded-full bg-accent/5 p-1">
                  <TabsTrigger value="resumo" className="rounded-full data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">Resumo</TabsTrigger>
                  <TabsTrigger value="banca" className="rounded-full data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">Banca</TabsTrigger>
                  <TabsTrigger value="crash" className="rounded-full data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">AutoCrash</TabsTrigger>
                  <TabsTrigger value="licenca" className="rounded-full data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">Licença</TabsTrigger>
                  <TabsTrigger value="acoes" className="rounded-full data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">Ações</TabsTrigger>
                </TabsList>

                <TabsContent value="resumo" className="space-y-4">
                  <div>
                    <h4 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Conta</h4>
                    <Row label="Telefone">{selected.phone ? <button type="button" title="Abrir conversa no WhatsApp do suporte" className="inline-flex items-center gap-1 font-medium text-primary underline-offset-2 hover:underline disabled:opacity-60" disabled={openingWa} onClick={() => void openWhatsapp(selected.phone!, selected.id)}>{openingWa && <Loader2 className="h-3 w-3 animate-spin" />}{privacyMode ? '****' + selected.phone.slice(-2) : selected.phone}</button> : '—'}</Row>
                    <Row label="Cadastro">{fmt(selected.createdAt)}</Row>
                    <Row label="Último login">{fmt(selected.lastSignInAt)}</Row>
                    <Row label="E-mail confirmado">{selected.emailConfirmed ? 'Sim' : 'Não'}</Row>
                  </div>
                  <div>
                    <h4 className="mb-1 flex items-center gap-1 text-xs font-medium uppercase text-muted-foreground"><Wallet className="h-3.5 w-3.5" /> 1win</h4>
                    <Row label="Conta">{selected.oneWin ? `${privacyMode ? maskIfEmail(selected.oneWin.username) : selected.oneWin.username} · ${selected.oneWin.connected ? 'conectada' : 'desconectada'}` : 'Nenhuma'}</Row>
                    <Row label="ID 1win">{selected.oneWin?.onewinId || 'Não informado'}</Row>
                    <Row label="Saldo">{brl(selected.oneWin?.balance)}</Row>
                    <Row label="Saldo confirmado em">{fmt(selected.oneWin?.confirmedAt ?? null)}</Row>
                    {selected.oneWin?.lastError && <Row label="Último erro">{selected.oneWin.lastError}</Row>}
                  </div>
                  <div>
                    <h4 className="mb-1 text-xs font-medium uppercase text-muted-foreground">Sistema</h4>
                    <Row label="Modo Real">{selected.realOn ? 'Ligado' : 'Desligado'} · {selected.realAccess ? 'liberado' : 'sem liberação'}</Row>
                    <Row label="Modo Demo">{selected.demoOn ? 'Ligado' : 'Desligado'}</Row>
                    <Row label="Teste grátis">{selected.trialStartedAt ? `até ${fmt(selected.trialEndsAt)}` : 'Não começou'}</Row>
                    <Row label="Bônus conexão 1win">{selected.connectBonusAt ? `30 dias liberados em ${fmt(selected.connectBonusAt)}` : 'Não recebido'}</Row>
                  </div>
                  <Button variant="outline" className="w-full" onClick={() => setPlays(true)}><History className="h-4 w-4" /> Ver jogadas</Button>
                </TabsContent>

                <TabsContent value="banca">
                  <AdminClientBalanceChart userId={selected.id} />
                </TabsContent>

                <TabsContent value="crash">
                  <AdminClientCrash userId={selected.id} />
                </TabsContent>

                <TabsContent value="licenca" className="space-y-4">
                  <div>
                    <Row label="Plano">{selected.license?.plan || 'Nenhum'}</Row>
                    <Row label="Situação">{selected.license?.status || '—'}</Row>
                    <Row label="Válida até">{selected.license ? (selected.license.expiresAt ? fmt(selected.license.expiresAt) : 'Para sempre') : '—'}</Row>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs text-muted-foreground">Plano a liberar</label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['mensal', 'anual', 'vitalicio'] as Plan[]).map((p) => (
                        <Button key={p} type="button" variant={plan === p ? 'default' : 'outline'} onClick={() => setPlan(p)} className="capitalize">{p === 'vitalicio' ? 'Vitalício' : p}</Button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button className="flex-1" disabled={!!busy} onClick={grantLicense}>
                      {busy === 'grant' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Liberar licença
                    </Button>
                    {licensed(selected) && (
                      <Button variant="destructive" disabled={!!busy} onClick={revokeLicense}>
                        {busy === 'revoke' ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />} Revogar
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">A liberação manual é lançada no financeiro automaticamente.</p>
                  <div className="space-y-2 border-t border-border pt-4">
                    <label className="text-xs text-muted-foreground">Licença de teste (grátis, não entra no financeiro)</label>
                    <div className="flex gap-2">
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className={cn('flex-1 justify-start font-normal', !trialDate && 'text-muted-foreground')}>
                            <CalendarIcon className="h-4 w-4" /> {trialDate ? `Vence em ${format(trialDate, 'dd/MM/yyyy')}` : 'Escolher vencimento'}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar mode="single" selected={trialDate} onSelect={setTrialDate} locale={ptBR} initialFocus
                            disabled={(d) => d < startOfDay(new Date()) || d > addDays(new Date(), 365)}
                            className={cn('p-3 pointer-events-auto')} />
                        </PopoverContent>
                      </Popover>
                      <Button disabled={!trialDate || !!busy} onClick={grantTrial}>
                        {busy === 'grant_trial' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Timer className="h-4 w-4" />} Liberar teste
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">Vale até o fim do dia escolhido. Teste atual: {selected.trialEndsAt ? `até ${fmt(selected.trialEndsAt)}` : 'nenhum'}.</p>
                  </div>
                </TabsContent>

                <TabsContent value="acoes" className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-xs text-muted-foreground">Definir nova senha</label>
                    <div className="flex gap-2">
                      <Input type="text" placeholder="Mínimo de 6 caracteres" value={password} onChange={(e) => setPassword(e.target.value)} />
                      <Button disabled={password.length < 6 || !!busy} onClick={() => run('set_password', { password }, 'Senha alterada.')}>
                        {busy === 'set_password' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Key className="h-4 w-4" />} Salvar
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Button variant="outline" disabled={!!busy || (!selected.demoOn && !selected.realOn)} onClick={() => run('stop_bots', {}, 'Sistemas desligados.')}>
                      <Power className="h-4 w-4" /> Desligar sistemas
                    </Button>
                    <Button variant="outline" disabled={!!busy || !selected.trialStartedAt}
                      onClick={() => window.confirm('Dar mais 24h de teste grátis?') && run('reset_trial', {}, 'Teste grátis reiniciado.')}>
                      <Timer className="h-4 w-4" /> Reiniciar teste
                    </Button>
                    <Button variant="outline" disabled={!!busy || !selected.oneWin?.connected}
                      onClick={() => window.confirm('Desconectar a conta 1win deste cliente?') && run('disconnect', {}, 'Conta 1win desconectada.', 'admin-1win-disconnect')}>
                      <Unlink className="h-4 w-4" /> Desconectar 1win
                    </Button>
                    <Button variant={selected.blocked ? 'outline' : 'destructive'} disabled={!!busy}
                      onClick={() => window.confirm(selected.blocked ? 'Desbloquear esta conta?' : 'Bloquear esta conta? Ela não vai conseguir entrar e os sistemas serão desligados.')
                        && run(selected.blocked ? 'unblock' : 'block', {}, selected.blocked ? 'Conta desbloqueada.' : 'Conta bloqueada.')}>
                      {selected.blocked ? <ShieldCheck className="h-4 w-4" /> : <Ban className="h-4 w-4" />} {selected.blocked ? 'Desbloquear' : 'Bloquear conta'}
                    </Button>
                  </div>
                </TabsContent>
              </Tabs>
            </>
          )}
        </DialogContent>
      </Dialog>

      {selected && plays && (
        <RoletaUserPlays open={plays} onOpenChange={setPlays} phone={selected.phone || ''} name={selected.name} authUserId={selected.id} />
      )}
    </div>
  );
}
