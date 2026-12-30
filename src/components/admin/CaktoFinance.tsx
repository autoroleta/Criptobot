import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Search, DollarSign, RotateCcw, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { GerenciBonusQueue } from '@/components/admin/GerenciBonusQueue';

interface Order {
  id: string;
  cakto_id: string | null;
  plan: string | null;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  amount: number;
  payment_method: string | null;
  status: string;
  refund_requested: boolean;
  paid_at: string | null;
  refunded_at: string | null;
  created_at: string;
  notes: string | null;
  /** 'stripe' = compra internacional (somente leitura) */
  source?: 'cakto' | 'stripe';
  currency?: string | null;
}

const PLAN_LABEL: Record<string, string> = {
  mensal: 'Mensal',
  anual: 'Anual',
  vitalicio: 'Vitalício',
  upgrade_mensal: 'Upgrade mensal → vitalício',
  upgrade_anual: 'Upgrade anual → vitalício',
  upgrade_mensal_anual: 'Upgrade mensal → anual',
};

const STATUS: Record<string, { label: string; className: string }> = {
  paid: { label: 'Pago', className: 'border-green-500/50 text-green-400' },
  pending: { label: 'Aguardando', className: 'border-amber-500/50 text-amber-400' },
  abandoned: { label: 'Carrinho abandonado', className: 'border-sky-500/50 text-sky-400' },
  expired: { label: 'Expirado', className: 'border-muted-foreground/50 text-muted-foreground' },
  refunded: { label: 'Reembolsado', className: 'border-orange-500/50 text-orange-400' },
  chargeback: { label: 'Chargeback', className: 'border-violet-500/50 text-violet-400' },
  canceled: { label: 'Cancelado', className: 'border-muted-foreground/50 text-muted-foreground' },
  pending_review: { label: 'Revisão manual (upgrade)', className: 'border-purple-500/50 text-purple-400' },
};

type FinanceFilter = 'all' | 'paid' | 'pending' | 'refunded' | 'chargeback' | 'canceled' | 'abandoned' | 'expired' | 'pending_review';

const FILTERS: { value: FinanceFilter; label: string }[] = [
  { value: 'all', label: 'Vendas' },
  { value: 'paid', label: 'Pago' },
  { value: 'pending', label: 'Aguardando' },
  { value: 'refunded', label: 'Reembolsado' },
  { value: 'chargeback', label: 'Chargeback' },
  { value: 'canceled', label: 'Cancelado' },
  { value: 'abandoned', label: 'Carrinhos abandonados' },
  { value: 'expired', label: 'Expirados' },
  { value: 'pending_review', label: 'Revisão manual' },
];

export function CaktoFinance() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FinanceFilter>('all');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const fetchAll = async () => {
    setLoading(true);
    let q = supabase.from('cakto_orders').select('*').eq('product', 'roleta').order('created_at', { ascending: false }).limit(300);
    // A visão principal mostra apenas vendas reais: abandonos/expirados só nos filtros próprios.
    if (filter === 'all') q = q.not('status', 'in', '("abandoned","expired")');
    else q = q.eq('status', filter);
    if (search) q = q.or(`customer_phone.ilike.%${search}%,customer_name.ilike.%${search}%,customer_email.ilike.%${search}%`);

    // Compras internacionais (Stripe) entram na mesma lista, somente leitura.
    let qs = supabase.from('stripe_orders').select('*').order('created_at', { ascending: false }).limit(300);
    if (search) qs = qs.or(`customer_phone.ilike.%${search}%,customer_email.ilike.%${search}%`);

    const [{ data: ord }, { data: str }] = await Promise.all([q, qs]);

    const mapStripeStatus = (s: string): string => {
      if (s === 'paid' || s === 'active') return 'paid';
      if (s === 'refunded') return 'refunded';
      if (s === 'disputed') return 'chargeback';
      if (s === 'canceled') return 'canceled';
      return 'pending';
    };

    const intl: Order[] = ((str as Record<string, unknown>[]) || []).map((s) => ({
      id: String(s.id),
      cakto_id: null,
      plan: (s.plan as string) ?? null,
      customer_name: null,
      customer_email: (s.customer_email as string) ?? null,
      customer_phone: (s.customer_phone as string) ?? null,
      amount: Number(s.amount ?? 0),
      payment_method: 'Stripe (internacional)',
      status: mapStripeStatus(String(s.status ?? '')),
      refund_requested: false,
      paid_at: (s.paid_at as string) ?? null,
      refunded_at: (s.refunded_at as string) ?? null,
      created_at: String(s.created_at),
      notes: null,
      source: 'stripe' as const,
      currency: (s.currency as string) ?? null,
    })).filter((o) => (filter === 'all' ? o.status !== 'abandoned' && o.status !== 'expired' : o.status === filter));

    const merged = [...(((ord as Order[]) || []).map((o) => ({ ...o, source: 'cakto' as const }))), ...intl]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    setOrders(merged);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [filter, search]);


  const stats = useMemo(() => {
    const paid = orders.filter((o) => o.status === 'paid');
    const refunded = orders.filter((o) => o.status === 'refunded' || o.status === 'chargeback');
    const gross = paid.reduce((s, o) => s + 0, 0);
    const lost = refunded.reduce((s, o) => s + 0, 0);
    return { count: paid.length, gross, lost, refunds: refunded.length, net: gross - lost };
  }, [orders]);

  const markStatus = async (order: Order, status: string) => {
    setBusy(order.id);
    const patch: Record<string, unknown> = { status };
    if (status === 'refunded') patch.refunded_at = new Date().toISOString();
    const { error } = await supabase.from('cakto_orders').update(patch).eq('id', order.id);

    if (!error && (status === 'refunded' || status === 'chargeback') && order.customer_phone) {
      await supabase.from('roleta_licenses').update({ status: 'expired' })
        .eq('phone', order.customer_phone).eq('status', 'active');
    }
    setBusy(null);
    if (error) toast.error('Erro ao atualizar venda');
    else { toast.success('Venda atualizada'); fetchAll(); }
  };

  const toggleRefundRequest = async (order: Order) => {
    setBusy(order.id);
    await supabase.from('cakto_orders').update({ refund_requested: !order.refund_requested }).eq('id', order.id);
    setBusy(null);
    fetchAll();
  };

  return (
    <div className="space-y-4">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Vendas pagas', value: stats.count.toString() },
          { label: 'Faturamento', value: `R$ ${stats.gross.toFixed(2)}` },
          { label: 'Estornos', value: `${stats.refunds} • R$ ${stats.lost.toFixed(2)}` },
          { label: 'Líquido', value: `R$ ${stats.net.toFixed(2)}` },
        ].map((s) => (
          <Card key={s.label} className="bg-card border-border">
            <CardContent className="p-4">
              <p className="text-[11px] text-muted-foreground">{s.label}</p>
              <p className="text-xl font-bold text-foreground">{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Orders */}
      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <DollarSign className="w-5 h-5 text-green-400" /> Vendas e pedidos
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2 items-center">
            {FILTERS.map((f) => (
              <Button key={f.value} size="sm" variant={filter === f.value ? 'default' : 'outline'} onClick={() => setFilter(f.value)} className="text-xs">
                {f.label}
              </Button>
            ))}
            <Button size="sm" variant="outline" onClick={fetchAll} className="text-xs">
              <RefreshCw className="w-3 h-3 mr-1" /> Atualizar
            </Button>
            <div className="flex-1 min-w-[200px] relative">
              <Search className="absolute left-2 top-2.5 w-4 h-4 text-muted-foreground" />
              <Input placeholder="Buscar nome, telefone ou e-mail..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8 h-9" />
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
          ) : orders.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nenhuma venda encontrada</p>
          ) : (
            <div className="space-y-3">
              {orders.map((o) => {
                const st = STATUS[o.status] || { label: o.status, className: '' };
                return (
                  <div key={o.id} className={cn('p-4 rounded-lg border', o.status === 'paid' ? 'border-green-500/30 bg-green-500/5' : o.refund_requested ? 'border-orange-500/40 bg-orange-500/5' : 'border-border')}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm">{o.customer_name || o.customer_email || 'Sem nome'}</span>
                          <Badge variant="outline" className={st.className}>{st.label}</Badge>
                          {o.source === 'stripe' && (
                            <Badge variant="outline" className="border-sky-500/50 text-sky-400">Internacional</Badge>
                          )}
                          {o.refund_requested && <Badge variant="outline" className="border-orange-500/50 text-orange-400">Estorno solicitado</Badge>}
                          {(o.notes || '').toLowerCase().includes('duplicad') && (
                            <Badge variant="outline" className="border-yellow-500/50 text-yellow-400">Duplicado</Badge>
                          )}
                          {(o.payment_method === 'manual' || (o.notes || '').toLowerCase().includes('manual')) && (
                            <Badge variant="outline" className="border-primary/50 text-primary">Liberada manualmente</Badge>
                          )}
                        </div>
                        <div className="flex gap-3 flex-wrap text-xs text-muted-foreground">
                          <span className="font-mono">{o.customer_phone || '—'}</span>
                          <span>{o.customer_email || '—'}</span>
                          <span>Plano: <strong className="text-foreground">{PLAN_LABEL[o.plan || ''] || o.plan || '—'}</strong></span>
                          <span>Valor: <strong className="text-foreground">R$ 0.00</strong></span>
                          <span>{o.payment_method || '—'}</span>
                          <span>{new Date(o.created_at).toLocaleString('pt-BR')}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {o.source === 'stripe' && (
                          <span className="text-[11px] text-muted-foreground">Gerenciada na Stripe</span>
                        )}
                        {o.source !== 'stripe' && o.status !== 'abandoned' && o.status !== 'expired' && (
                          <Button size="sm" variant="outline" className="text-xs" disabled={busy === o.id} onClick={() => toggleRefundRequest(o)}>
                            {o.refund_requested ? 'Remover pedido de estorno' : 'Marcar pedido de estorno'}
                          </Button>
                        )}
                        {o.source !== 'stripe' && o.status !== 'refunded' && o.status !== 'abandoned' && o.status !== 'expired' && (
                          <Button size="sm" variant="outline" className="text-xs border-orange-500/40 text-orange-400" disabled={busy === o.id} onClick={() => markStatus(o, 'refunded')}>
                            <RotateCcw className="w-3 h-3 mr-1" /> Estornar e bloquear
                          </Button>
                        )}
                        {o.source !== 'stripe' && o.status !== 'paid' && (
                          <Button size="sm" className="text-xs bg-green-600 hover:bg-green-500 text-white" disabled={busy === o.id} onClick={() => markStatus(o, 'paid')}>
                            Marcar como pago
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <GerenciBonusQueue />
    </div>
  );
}
