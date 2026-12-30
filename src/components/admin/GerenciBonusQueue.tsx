import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Gift, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

interface BonusRow {
  id: string;
  email: string | null;
  name: string | null;
  phone: string | null;
  source_provider: string;
  source_order_id: string;
  source_payment_id: string | null;
  status: string;
  attempts: number;
  next_retry_at: string | null;
  last_error: string | null;
  gerenci_grant_id: string | null;
  gerenci_effective_end: string | null;
  delivered_at: string | null;
  created_at: string;
}

const STATUS: Record<string, { label: string; className: string }> = {
  delivered: { label: 'Entregue', className: 'border-green-500/50 text-green-400' },
  pending: { label: 'Na fila', className: 'border-amber-500/50 text-amber-400' },
  processing: { label: 'Processando', className: 'border-sky-500/50 text-sky-400' },
  retry: { label: 'Nova tentativa', className: 'border-orange-500/50 text-orange-400' },
  failed: { label: 'Com falha', className: 'border-violet-500/50 text-violet-400' },
  failed_missing_email: { label: 'Sem e-mail', className: 'border-violet-500/50 text-violet-400' },
};

export function GerenciBonusQueue() {
  const [rows, setRows] = useState<BonusRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [emails, setEmails] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from('gerenci_bonus_deliveries')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    setRows((data as BonusRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const retry = async (row: BonusRow) => {
    const override = (emails[row.id] ?? '').trim();
    if (override && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(override)) {
      toast.error('E-mail inválido');
      return;
    }
    setBusy(row.id);
    try {
      const { data, error } = await supabase.functions.invoke('process-gerenci-bonus-queue', {
        body: { retry_id: row.id, ...(override ? { email: override } : {}) },
      });
      if (error) throw error;
      const ok = (data as { result?: { ok?: boolean } })?.result?.ok;
      toast[ok ? 'success' : 'error'](ok ? 'Bônus entregue no Gerenci.App' : 'Ainda não foi possível entregar');
      await load();
    } catch {
      toast.error('Falha ao reprocessar');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="border-border bg-muted/10">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          <Gift className="w-4 h-4 text-primary" /> Bônus Gerenci.App (30 dias · vitalício)
        </CardTitle>
        <Button size="sm" variant="outline" className="text-xs" onClick={() => void load()}>
          <RefreshCw className="w-3 h-3 mr-1" /> Atualizar
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-muted-foreground" /></div>
        ) : rows.length === 0 ? (
          <p className="text-center text-muted-foreground py-6 text-sm">Nenhum bônus registrado ainda</p>
        ) : (
          <div className="space-y-2">
            {rows.map((r) => {
              const st = STATUS[r.status] ?? { label: r.status, className: '' };
              const canRetry = r.status !== 'delivered';
              return (
                <div key={r.id} className="p-3 rounded-lg border border-border flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold truncate">{r.name || 'Sem nome'}</span>
                      <Badge variant="outline" className={st.className}>{st.label}</Badge>
                      <Badge variant="outline" className="text-[10px] uppercase">{r.source_provider}</Badge>
                    </div>
                    <div className="flex gap-3 flex-wrap text-xs text-muted-foreground">
                      <span>{r.email || 'sem e-mail'}</span>
                      <span className="font-mono">{r.phone || '—'}</span>
                      <span className="font-mono truncate max-w-[220px]">Pedido: {r.source_order_id}</span>
                      <span className="font-mono">Tentativas: {r.attempts}</span>
                      <span>{new Date(r.created_at).toLocaleString('pt-BR')}</span>
                      {r.delivered_at && <span className="text-green-400">Entregue: {new Date(r.delivered_at).toLocaleString('pt-BR')}</span>}
                      {r.gerenci_effective_end && <span>Validade: {new Date(r.gerenci_effective_end).toLocaleDateString('pt-BR')}</span>}
                    </div>
                    {r.last_error && <p className="text-xs text-violet-400 break-words">{r.last_error}</p>}
                  </div>
                  {canRetry && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <Input
                        type="email"
                        placeholder={r.email || 'e-mail do cliente'}
                        value={emails[r.id] ?? ''}
                        onChange={(e) => setEmails((p) => ({ ...p, [r.id]: e.target.value }))}
                        className="h-8 w-[220px] text-xs"
                      />
                      <Button size="sm" variant="outline" className="text-xs" disabled={busy === r.id} onClick={() => void retry(r)}>
                        {busy === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : (emails[r.id]?.trim() ? 'Salvar e reenviar' : 'Reprocessar')}
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
