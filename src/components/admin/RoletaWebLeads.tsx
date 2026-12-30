import { useState, useEffect } from 'react';
import { fetchAdminUsage } from '@/lib/adminUsage';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Search, Users, AlertTriangle } from 'lucide-react';

interface Lead {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  signals_used: number;
  created_at: string;
}

export function RoletaWebLeads() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLeads = async () => {
      setLoading(true);
      const data = await fetchAdminUsage();
      setLeads(data as unknown as Lead[]);
      setLoading(false);
    };
    fetchLeads();
  }, []);

  const filtered = leads.filter((l) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return (l.name?.toLowerCase().includes(s)) || (l.phone?.includes(s)) || (l.email?.toLowerCase().includes(s));
  });

  const totalLeads = leads.length;
  const exhaustedTrials = leads.filter((l) => l.signals_used >= 5).length;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-muted/30 border border-border rounded-lg p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
            <Users className="w-4 h-4" />
            Total de Leads Web
          </div>
          <p className="text-2xl font-bold text-foreground">{totalLeads}</p>
        </div>
        <div className="bg-muted/30 border border-border rounded-lg p-4">
          <div className="flex items-center gap-2 text-muted-foreground text-sm mb-1">
            <AlertTriangle className="w-4 h-4" />
            Jogadas esgotadas
          </div>
          <p className="text-2xl font-bold text-foreground">{exhaustedTrials}</p>
          <p className="text-xs text-muted-foreground">Usaram 5/5 jogadas grátis</p>
        </div>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Buscar por nome, e-mail ou telefone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {loading ? (
        <p className="text-center text-muted-foreground py-8">Carregando...</p>
      ) : filtered.length === 0 ? (
        <p className="text-center text-muted-foreground py-8">Nenhum lead encontrado</p>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>E-mail</TableHead>
                <TableHead>Telefone</TableHead>
                <TableHead className="text-center">Jogadas</TableHead>
                <TableHead>Cadastro</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((lead) => (
                <TableRow key={lead.id}>
                  <TableCell className="font-medium">{lead.name || '—'}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{lead.email || '—'}</TableCell>
                  <TableCell className="font-mono text-sm">{lead.phone || '—'}</TableCell>
                  <TableCell className="text-center">
                    <span className={lead.signals_used >= 5 ? 'text-destructive font-bold' : ''}>
                      {lead.signals_used}/5
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {new Date(lead.created_at).toLocaleDateString('pt-BR')}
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
