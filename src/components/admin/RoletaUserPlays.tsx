import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, RefreshCw, Copy, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { phoneVariants } from '@/lib/phone';
import { AutoRoletaWagerAudit } from '@/components/admin/AutoRoletaWagerAudit';
import { RealConsentAudit } from '@/components/admin/RealConsentAudit';
import { ClientOperationsView } from '@/components/admin/ClientOperationsView';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

/* eslint-disable @typescript-eslint/no-explicit-any */
const db = supabase as any;

const BET_AREA_LABEL: Record<string, string> = {
  meia_mesa: 'Meia mesa',
  duzia_coluna_seca: 'Dúzia/coluna seca',
  duzia_coluna_dupla: 'Dúzia/coluna dupla',
  numeros_exatos_vizinhos: 'Números exatos + vizinhos',
};

interface Play {
  id: string;
  created_at: string;
  table_name: string | null;
  numbers: number[];
  bet_area: string | null;
  bet_label: string | null;
  chip_count: number | null;
  confidence: number | null;
  is_trial: boolean | null;
  status: string | null;
  result: string | null;
  attempt: number | null;
  hit_number: number | null;
  observed_numbers: number[] | null;
  closed_early: boolean | null;
  audit_result: string | null;
  audit_attempt: number | null;
  audit_number: number | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  phone: string;
  name: string | null;
  authUserId: string | null;
}

function LegacyPlays({ phone, name, authUserId }: Omit<Props,'open'|'onOpenChange'>) {
  const open = true;
  const [plays, setPlays] = useState<Play[]>([]);
  const [loading, setLoading] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [limit, setLimit] = useState(15);

  const fetchPlays = useCallback(async () => {
    setLoading(true);
    let query = db
      .from('roleta_signal_history')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    const variants = phoneVariants(phone);
    if (authUserId) {
      query = query.or(
        `user_id.eq.${authUserId},phone.in.(${variants.map((v) => `"${v}"`).join(',')})`,
      );
    } else {
      query = query.in('phone', variants);
    }

    const { data, error } = await query;
    if (error) toast.error('Não foi possível carregar as jogadas');
    setPlays((data as Play[]) || []);
    setLoading(false);
  }, [phone, authUserId, limit]);

  useEffect(() => {
    if (open) fetchPlays();
  }, [open, fetchPlays]);

  const runAudit = async () => {
    setAuditing(true);
    try {
      const { data, error } = await supabase.functions.invoke('roleta-audit-history');
      if (error) throw error;
      toast.success(`Auditoria concluída · ${(data as any)?.audited ?? 0} jogadas conferidas`);
      await fetchPlays();
    } catch (e: any) {
      toast.error(e.message || 'Erro na auditoria');
    } finally {
      setAuditing(false);
    }
  };

  const stats = useMemo(() => {
    const green = plays.filter((p) => p.status === 'green').length;
    const red = plays.filter((p) => p.status === 'red').length;
    const abandoned = plays.filter((p) => p.status === 'abandonada' || p.status === 'pendente').length;
    const auditGreen = plays.filter((p) => p.audit_result === 'green').length;
    const closed = green + red;
    const acc = closed ? Math.round((green / closed) * 100) : 0;
    const withAuditTotal = closed + plays.filter((p) => p.audit_result).length;
    const accAudit = withAuditTotal ? Math.round(((green + auditGreen) / withAuditTotal) * 100) : 0;
    return { green, red, abandoned, acc, accAudit, total: plays.length };
  }, [plays]);

  const copyPlay = (p: Play) => {
    const lines = [
      `Jogada de ${name || phone} — ${new Date(p.created_at).toLocaleString('pt-BR')}`,
      `Mesa: ${p.table_name || '—'}`,
      `Tipo de aposta: ${p.bet_area ? BET_AREA_LABEL[p.bet_area] || p.bet_area : '—'}${p.bet_label ? ` (${p.bet_label})` : ''}`,
      `Fichas: ${p.chip_count ?? '—'} · Chance exibida: ${p.confidence != null ? `${p.confidence}%` : '—'}`,
      `Números indicados: ${(p.numbers || []).join(', ')}`,
      `Rodadas que saíram: ${(p.observed_numbers || []).join(', ') || '—'}`,
      `Resultado: ${resultText(p)}`,
      p.audit_result
        ? `Auditoria: ${p.audit_result === 'green' ? `teria dado GREEN na ${p.audit_attempt}ª rodada (número ${p.audit_number})` : 'não teria dado green nas 3 rodadas'}`
        : '',
    ].filter(Boolean);
    navigator.clipboard.writeText(lines.join('\n'));
    toast.success('Extrato copiado');
  };

  return (
    <div className="space-y-3">
        <p className="text-xs text-muted-foreground">Sinais do IA Roleta antigo (sem apostas automáticas).</p>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={fetchPlays} disabled={loading}>
            <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} /> Atualizar
          </Button>
          <Button size="sm" variant="outline" onClick={runAudit} disabled={auditing}>
            {auditing ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <ShieldCheck className="w-4 h-4 mr-2" />}
            Atualizar auditoria
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setLimit((l) => l + 15)}>Carregar mais</Button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
          <Box label="Jogadas" value={stats.total} />
          <Box label="Green" value={stats.green} className="text-green-400" />
          <Box label="Red" value={stats.red} className="text-violet-400" />
          <Box label="Abandonadas" value={stats.abandoned} className="text-amber-400" />
          <Box label="Assertividade" value={`${stats.acc}%`} sub={`${stats.accAudit}% com auditoria`} />
        </div>

        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
        ) : plays.length === 0 ? (
          <p className="text-center text-muted-foreground py-8">Nenhuma jogada registrada para este usuário</p>
        ) : (
          <div className="border border-border rounded-lg overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Mesa</TableHead>
                  <TableHead>Aposta</TableHead>
                  <TableHead className="text-center">Fichas</TableHead>
                  <TableHead className="text-center">Chance</TableHead>
                  <TableHead>Rodadas</TableHead>
                  <TableHead>Resultado</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {plays.map((p) => (
                  <TableRow key={p.id} className="align-top">
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {new Date(p.created_at).toLocaleString('pt-BR')}
                      {p.is_trial && <div><Badge variant="outline" className="mt-1 text-[10px]">grátis</Badge></div>}
                    </TableCell>
                    <TableCell className="text-xs">{p.table_name || '—'}</TableCell>
                    <TableCell className="text-xs max-w-[220px]">
                      <div className="font-medium">{p.bet_area ? BET_AREA_LABEL[p.bet_area] || p.bet_area : '—'}</div>
                      <div className="text-muted-foreground">{p.bet_label || ''}</div>
                      <div className="text-muted-foreground font-mono">{(p.numbers || []).join(', ')}</div>
                    </TableCell>
                    <TableCell className="text-center text-xs">{p.chip_count ?? '—'}</TableCell>
                    <TableCell className="text-center text-xs">{p.confidence != null ? `${p.confidence}%` : '—'}</TableCell>
                    <TableCell className="text-xs font-mono">{(p.observed_numbers || []).join(' · ') || '—'}</TableCell>
                    <TableCell className="text-xs">
                      {statusBadge(p)}
                      {p.audit_result && (
                        <div className="mt-1 text-[11px] text-muted-foreground">
                          {p.audit_result === 'green'
                            ? `Fechou antes — teria dado GREEN na ${p.audit_attempt}ª rodada (nº ${p.audit_number})`
                            : 'Fechou antes — não teria dado green em 3 rodadas'}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Button size="icon" variant="ghost" onClick={() => copyPlay(p)}>
                        <Copy className="w-4 h-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
    </div>
  );
}

function resultText(p: Play) {
  if (p.status === 'green') return `GREEN na ${p.attempt}ª rodada (número ${p.hit_number})`;
  if (p.status === 'red') return 'RED nas 3 rodadas';
  return 'Fechou antes de completar as 3 rodadas';
}

function statusBadge(p: Play) {
  if (p.status === 'green')
    return <Badge variant="outline" className="border-green-500/50 text-green-400">GREEN {p.attempt ? `· ${p.attempt}ª` : ''}</Badge>;
  if (p.status === 'red')
    return <Badge variant="outline" className="border-violet-500/50 text-violet-400">RED</Badge>;
  return <Badge variant="outline" className="border-amber-500/50 text-amber-400">Fechou antes</Badge>;
}

function Box({ label, value, sub, className }: { label: string; value: string | number; sub?: string; className?: string }) {
  return (
    <div className="rounded-lg border border-border p-2">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={`text-lg font-bold ${className || ''}`}>{value}</p>
      {sub && <p className="text-[10px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

export function RoletaUserPlays({ open, onOpenChange, phone, name, authUserId }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-6xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>Jogadas de {name || phone}</DialogTitle></DialogHeader>
        {!authUserId ? <LegacyPlays phone={phone} name={name} authUserId={authUserId} /> : (
          <Tabs defaultValue="status">
            <TabsList className="flex h-auto flex-wrap">
              <TabsTrigger value="status">Situação agora</TabsTrigger>
              <TabsTrigger value="roleta_real">Roleta Real</TabsTrigger>
              <TabsTrigger value="roleta_demo">Roleta Demo</TabsTrigger>
              <TabsTrigger value="crash_real">AutoCrash Real</TabsTrigger>
              <TabsTrigger value="crash_demo">AutoCrash Demo</TabsTrigger>
              <TabsTrigger value="audit">Aceites e auditoria</TabsTrigger>
              <TabsTrigger value="legacy">IA Roleta antigo</TabsTrigger>
            </TabsList>
            {(['status','roleta_real','roleta_demo','crash_real','crash_demo'] as const).map((src) => (
              <TabsContent key={src} value={src}><ClientOperationsView userId={authUserId} source={src} /></TabsContent>
            ))}
            <TabsContent value="audit"><RealConsentAudit userId={authUserId} /><AutoRoletaWagerAudit userId={authUserId} customer={name || phone} /></TabsContent>
            <TabsContent value="legacy"><LegacyPlays phone={phone} name={name} authUserId={authUserId} /></TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
