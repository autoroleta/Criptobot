import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { fetchAdminUsage } from '@/lib/adminUsage';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownRight,
  ArrowUpRight,
  BadgeCheck,
  DollarSign,
  Loader2,
  MousePointerClick,
  Percent,
  RefreshCw,
  Ticket,
  UserPlus,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Order = {
  amount: number;
  status: string;
  plan: string | null;
  paid_at: string | null;
  created_at: string;
  customer_name: string | null;
  customer_phone: string | null;
};

type Row = { created_at: string };

const PLAN_LABEL: Record<string, string> = {
  mensal: 'Mensal',
  anual: 'Anual',
  vitalicio: 'Vitalício',
};

const STATUS_LABEL: Record<string, string> = {
  paid: 'Pago',
  pending: 'Aguardando',
  refunded: 'Reembolsado',
  chargeback: 'Chargeback',
  canceled: 'Cancelado',
};

const PLAN_COLORS = ['hsl(217 91% 60%)', 'hsl(158 74% 44%)', 'hsl(43 96% 56%)', 'hsl(280 70% 62%)'];

const brl = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

const dayKeys = (days: number) =>
  [...Array(days)]
    .map((_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - i);
      return d.toISOString().slice(0, 10);
    })
    .reverse();

function Kpi({
  label,
  value,
  hint,
  icon: Icon,
  trend,
  accent = 'primary',
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ElementType;
  trend?: number | null;
  accent?: 'primary' | 'accent' | 'warning';
}) {
  const accentClass =
    accent === 'accent'
      ? 'bg-accent/10 text-accent'
      : accent === 'warning'
        ? 'bg-amber-500/10 text-amber-400'
        : 'bg-primary/10 text-primary';

  return (
    <div className="admin-panel p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">{value}</p>
          {hint && <p className="mt-1 text-xs text-muted-foreground truncate">{hint}</p>}
        </div>
        <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', accentClass)}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      {typeof trend === 'number' && (
        <div
          className={cn(
            'mt-3 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium',
            trend >= 0 ? 'bg-accent/10 text-accent' : 'bg-destructive/10 text-destructive',
          )}
        >
          {trend >= 0 ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
          {Math.abs(trend).toFixed(0)}% vs. 30 dias anteriores
        </div>
      )}
    </div>
  );
}

function ChartCard({
  title,
  subtitle,
  children,
  className,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('admin-panel p-4 sm:p-5', className)}>
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}

const tooltipStyle = {
  backgroundColor: 'hsl(222 24% 10%)',
  border: '1px solid hsl(220 16% 22%)',
  borderRadius: 10,
  fontSize: 12,
  color: 'hsl(214 28% 92%)',
} as const;

export function RoletaDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [leads, setLeads] = useState<Row[]>([]);
  const [visits, setVisits] = useState<Row[]>([]);
  const [licensesActive, setLicensesActive] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    const since = new Date();
    since.setDate(since.getDate() - 60);
    const sinceIso = since.toISOString();

    const [o, leadRows, v, lic] = await Promise.all([
      supabase
        .from('cakto_orders')
        .select('amount,status,plan,paid_at,created_at,customer_name,customer_phone')
        .eq('product', 'roleta')
        .order('created_at', { ascending: false })
        .limit(2000),
      fetchAdminUsage({ since: sinceIso, limit: 5000 }),
      supabase.from('page_visits_roleta').select('created_at').gte('created_at', sinceIso).limit(20000),
      supabase.from('roleta_licenses').select('id', { count: 'exact', head: true }).eq('status', 'active'),
    ]);

    setOrders((o.data as Order[]) ?? []);
    setLeads((leadRows as unknown as Row[]) ?? []);
    setVisits((v.data as Row[]) ?? []);
    setLicensesActive(lic.count ?? 0);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const m = useMemo(() => {
    const paid = orders.filter((o) => o.status === 'paid');
    const keys30 = dayKeys(30);
    const start30 = keys30[0];
    const start60 = dayKeys(60)[0];

    const dateOf = (o: Order) => (o.paid_at ?? o.created_at).slice(0, 10);

    const revenueTotal = paid.reduce((s, o) => s + 0, 0);
    const paid30 = paid.filter((o) => dateOf(o) >= start30);
    const paidPrev = paid.filter((o) => dateOf(o) >= start60 && dateOf(o) < start30);
    const revenue30 = paid30.reduce((s, o) => s + 0, 0);
    const revenuePrev = paidPrev.reduce((s, o) => s + 0, 0);
    const revTrend = revenuePrev > 0 ? ((revenue30 - revenuePrev) / revenuePrev) * 100 : null;

    const leads30 = leads.filter((r) => r.created_at.slice(0, 10) >= start30).length;
    const leadsPrev = leads.filter((r) => {
      const d = r.created_at.slice(0, 10);
      return d >= start60 && d < start30;
    }).length;
    const leadsTrend = leadsPrev > 0 ? ((leads30 - leadsPrev) / leadsPrev) * 100 : null;

    const visits30 = visits.filter((r) => r.created_at.slice(0, 10) >= start30).length;

    const revenueSeries = keys30.map((k) => ({
      day: k.slice(8) + '/' + k.slice(5, 7),
      receita: paid.filter((o) => dateOf(o) === k).reduce((s, o) => s + 0, 0),
      vendas: paid.filter((o) => dateOf(o) === k).length,
    }));

    const funnelSeries = keys30.map((k) => ({
      day: k.slice(8) + '/' + k.slice(5, 7),
      visitas: visits.filter((r) => r.created_at.slice(0, 10) === k).length,
      leads: leads.filter((r) => r.created_at.slice(0, 10) === k).length,
      vendas: paid.filter((o) => dateOf(o) === k).length,
    }));

    const planMap: Record<string, number> = {};
    paid.forEach((o) => {
      const key = o.plan ?? 'outros';
      planMap[key] = (planMap[key] || 0) + 0;
    });
    const planSeries = Object.entries(planMap).map(([plan, value]) => ({
      name: PLAN_LABEL[plan] ?? plan,
      value,
    }));

    const pending = orders.filter((o) => o.status === 'pending').length;
    const refunded = orders.filter((o) => o.status === 'refunded' || o.status === 'chargeback').length;

    return {
      revenueTotal,
      revenue30,
      revTrend,
      paidCount: paid.length,
      ticket: paid.length ? revenueTotal / paid.length : 0,
      leads30,
      leadsTrend,
      visits30,
      convLeadSale: leads30 > 0 ? (paid30.length / leads30) * 100 : 0,
      convVisitLead: visits30 > 0 ? (leads30 / visits30) * 100 : 0,
      revenueSeries,
      funnelSeries,
      planSeries,
      pending,
      refunded,
      recent: orders.slice(0, 8),
    };
  }, [orders, leads, visits]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-foreground">Visão geral</h2>
          <p className="text-xs text-muted-foreground">Faturamento, leads e conversões dos últimos 30 dias</p>
        </div>
        <Button variant="outline" size="sm" onClick={load} className="gap-2">
          <RefreshCw className="h-3.5 w-3.5" />
          Atualizar
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Faturamento 30 dias"
          value={brl(m.revenue30)}
          hint={`Total acumulado ${brl(m.revenueTotal)}`}
          icon={DollarSign}
          trend={m.revTrend}
          accent="accent"
        />
        <Kpi
          label="Vendas aprovadas"
          value={String(m.paidCount)}
          hint={`${m.pending} aguardando · ${m.refunded} reembolso`}
          icon={BadgeCheck}
        />
        <Kpi label="Ticket médio" value={brl(m.ticket)} hint="Por venda aprovada" icon={Ticket} />
        <Kpi
          label="Licenças ativas"
          value={String(licensesActive)}
          hint="Clientes com acesso liberado"
          icon={Users}
          accent="accent"
        />
        <Kpi
          label="Novos leads 30 dias"
          value={String(m.leads30)}
          hint="Cadastros na plataforma"
          icon={UserPlus}
          trend={m.leadsTrend}
        />
        <Kpi label="Visitas 30 dias" value={String(m.visits30)} hint="Sessões nas páginas" icon={MousePointerClick} />
        <Kpi
          label="Visita → lead"
          value={`${m.convVisitLead.toFixed(1)}%`}
          hint="Taxa de captura"
          icon={Percent}
          accent="warning"
        />
        <Kpi
          label="Lead → venda"
          value={`${m.convLeadSale.toFixed(1)}%`}
          hint="Taxa de conversão comercial"
          icon={Percent}
          accent="accent"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard title="Faturamento diário" subtitle="Receita aprovada por dia" className="xl:col-span-2">
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={m.revenueSeries} margin={{ left: -12, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(217 91% 60%)" stopOpacity={0.45} />
                    <stop offset="100%" stopColor="hsl(217 91% 60%)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(220 16% 20%)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'hsl(217 12% 62%)' }} interval={4} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'hsl(217 12% 62%)' }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  formatter={(value: number, name) => (name === 'receita' ? brl(Number(value)) : value)}
                />
                <Area
                  type="monotone"
                  dataKey="receita"
                  stroke="hsl(217 91% 60%)"
                  strokeWidth={2}
                  fill="url(#revGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Receita por plano" subtitle="Distribuição do faturamento aprovado">
          <div className="h-72">
            {m.planSeries.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Sem vendas registradas
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={m.planSeries} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                    {m.planSeries.map((_, i) => (
                      <Cell key={i} fill={PLAN_COLORS[i % PLAN_COLORS.length]} stroke="transparent" />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => brl(Number(v))} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </ChartCard>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <ChartCard title="Funil de aquisição" subtitle="Visitas, leads e vendas por dia" className="xl:col-span-2">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={m.funnelSeries} margin={{ left: -12, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(220 16% 20%)" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'hsl(217 12% 62%)' }} interval={4} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11, fill: 'hsl(217 12% 62%)' }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="visitas" fill="hsl(220 14% 34%)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="leads" fill="hsl(217 91% 60%)" radius={[3, 3, 0, 0]} />
                <Bar dataKey="vendas" fill="hsl(158 74% 44%)" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>

        <ChartCard title="Últimos pedidos" subtitle="Movimentação mais recente">
          <div className="space-y-2">
            {m.recent.length === 0 && <p className="text-sm text-muted-foreground">Nenhum pedido ainda.</p>}
            {m.recent.map((o, i) => (
              <div key={i} className="flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">{o.customer_name || 'Sem nome'}</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {PLAN_LABEL[o.plan ?? ''] ?? o.plan ?? '—'} · {o.customer_phone || '—'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-foreground">{brl(0)}</p>
                  <p
                    className={cn(
                      'text-[11px] font-medium',
                      o.status === 'paid'
                        ? 'text-accent'
                        : o.status === 'pending'
                          ? 'text-amber-400'
                          : 'text-muted-foreground',
                    )}
                  >
                    {STATUS_LABEL[o.status] ?? o.status}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>
    </div>
  );
}
