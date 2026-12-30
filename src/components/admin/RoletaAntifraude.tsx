import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Loader2, RefreshCw, ShieldAlert, ShieldCheck, Search } from 'lucide-react';
import { toast } from 'sonner';

/* eslint-disable @typescript-eslint/no-explicit-any */
const db = supabase as any;

interface Group {
  kind: 'conexao' | 'email' | 'telefone' | 'nome';
  chave: string;
  rotulo: string;
  cadastros: number;
  telefones: number;
  sinais: number;
  bloqueados: number;
  primeiro: string;
  ultimo: string;
}

const KIND_LABEL: Record<Group['kind'], string> = {
  conexao: 'Mesma conexão',
  email: 'Mesmo e-mail',
  telefone: 'Mesmo telefone',
  nome: 'Mesmo nome',
};

const PERIODS = [7, 30, 90];

function risco(g: Group): { label: string; className: string; score: number } {
  const score = g.cadastros * 2 + g.sinais;
  if (g.cadastros >= 5 || score >= 20) return { label: 'Alto', className: 'border-violet-500/50 text-violet-400', score };
  if (g.cadastros >= 3 || score >= 10) return { label: 'Médio', className: 'border-amber-500/50 text-amber-400', score };
  return { label: 'Baixo', className: 'border-muted-foreground/40 text-muted-foreground', score };
}

export function RoletaAntifraude() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(false);
  const [days, setDays] = useState(30);
  const [search, setSearch] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await db.rpc('get_roleta_antifraude', { _days: days });
    if (error) toast.error('Não foi possível carregar a auditoria');
    setGroups(((data as Group[]) || []).map((g) => ({ ...g, cadastros: Number(g.cadastros), telefones: Number(g.telefones), sinais: Number(g.sinais), bloqueados: Number(g.bloqueados) })));
    setLoading(false);
  }, [days]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = q ? groups.filter((g) => g.rotulo.toLowerCase().includes(q) || g.chave.toLowerCase().includes(q)) : groups;
    return [...rows].sort((a, b) => risco(b).score - risco(a).score);
  }, [groups, search]);

  const resumo = useMemo(() => {
    const cadastrosExtras = groups.reduce((s, g) => s + Math.max(0, g.cadastros - 1), 0);
    const sinais = groups.reduce((s, g) => s + g.sinais, 0);
    const altos = groups.filter((g) => risco(g).label === 'Alto').length;
    return { grupos: groups.length, cadastrosExtras, sinais, altos };
  }, [groups]);

  const toggleBlock = async (g: Group, blocked: boolean) => {
    const key = `${g.kind}:${g.chave}`;
    setBusyKey(key);
    const { data, error } = await db.rpc('set_roleta_antifraude_block', {
      _kind: g.kind,
      _chave: g.chave,
      _blocked: blocked,
    });
    setBusyKey(null);
    if (error) {
      toast.error(error.message || 'Não foi possível aplicar o bloqueio');
      return;
    }
    toast.success(`${blocked ? 'Bloqueados' : 'Liberados'} ${data ?? 0} cadastro(s)`);
    load();
  };

  // Liberação permanente: entra na lista de confiança e nunca mais é bloqueado automaticamente.
  const allowForever = async (g: Group) => {
    const key = `allow:${g.kind}:${g.chave}`;
    setBusyKey(key);
    const row: Record<string, string> = { note: `liberado no painel (${KIND_LABEL[g.kind]})` };
    if (g.kind === 'email') row.email = g.chave;
    else if (g.kind === 'telefone') row.phone = g.chave;
    else row.device_id = g.chave;

    const { error } = await db.from('roleta_trial_allowlist').insert(row);
    if (!error) {
      await db.rpc('set_roleta_antifraude_block', { _kind: g.kind, _chave: g.chave, _blocked: false });
    }
    setBusyKey(null);
    if (error) {
      toast.error(error.message || 'Não foi possível liberar');
      return;
    }
    toast.success('Liberado permanentemente');
    load();
  };


  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Grupos suspeitos" value={resumo.grupos} />
        <Stat label="Cadastros extras" value={resumo.cadastrosExtras} className="text-amber-400" />
        <Stat label="Operações grátis envolvidas" value={resumo.sinais} className="text-violet-400" />
        <Stat label="Risco alto" value={resumo.altos} className="text-violet-400" />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => (
          <Button key={p} size="sm" variant={days === p ? 'default' : 'outline'} onClick={() => setDays(p)}>
            {p} dias
          </Button>
        ))}
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar nome, e-mail ou telefone" className="pl-8" />
        </div>
        <Button size="sm" variant="outline" onClick={load} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Atualizar
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">Nenhum grupo suspeito no período</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Grupo</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead className="text-center">Cadastros</TableHead>
                <TableHead className="text-center">Telefones</TableHead>
                <TableHead className="text-center">Operações grátis</TableHead>
                <TableHead className="text-center">Risco</TableHead>
                <TableHead>Período</TableHead>
                <TableHead className="text-right">Ação</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((g) => {
                const r = risco(g);
                const key = `${g.kind}:${g.chave}`;
                const isBlocked = g.bloqueados > 0;
                return (
                  <TableRow key={key}>
                    <TableCell className="max-w-[240px] truncate text-xs font-medium">{g.rotulo}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{KIND_LABEL[g.kind]}</TableCell>
                    <TableCell className="text-center text-sm font-semibold">{g.cadastros}</TableCell>
                    <TableCell className="text-center text-sm">{g.telefones}</TableCell>
                    <TableCell className="text-center text-sm">{g.sinais}</TableCell>
                    <TableCell className="text-center">
                      <Badge variant="outline" className={r.className}>{r.label}</Badge>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-[11px] text-muted-foreground">
                      {new Date(g.primeiro).toLocaleDateString('pt-BR')} → {new Date(g.ultimo).toLocaleDateString('pt-BR')}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant={isBlocked ? 'outline' : 'destructive'}
                          disabled={busyKey === key}
                          onClick={() => toggleBlock(g, !isBlocked)}
                        >
                          {busyKey === key ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : isBlocked ? (
                            <>
                              <ShieldCheck className="mr-1.5 h-4 w-4" /> Liberar
                            </>
                          ) : (
                            <>
                              <ShieldAlert className="mr-1.5 h-4 w-4" /> Bloquear
                            </>
                          )}
                        </Button>
                        {g.kind !== 'nome' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Nunca bloquear automaticamente (cliente de confiança)"
                            disabled={busyKey === `allow:${key}`}
                            onClick={() => allowForever(g)}
                          >
                            {busyKey === `allow:${key}` ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <>
                                <ShieldCheck className="mr-1.5 h-4 w-4" /> Confiar
                              </>
                            )}
                          </Button>
                        )}
                      </div>
                    </TableCell>

                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, className }: { label: string; value: number; className?: string }) {
  return (
    <Card className="p-3">
      <p className="text-[11px] text-muted-foreground">{label}</p>
      <p className={`text-xl font-bold ${className || ''}`}>{value}</p>
    </Card>
  );
}
