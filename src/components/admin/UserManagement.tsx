import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Search, Filter, Send, Loader2, RefreshCw, ImageIcon } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ProductType } from './AdminLayout';
import { FollowUpConversionReport } from './FollowUpConversionReport';
import { openProof } from '@/lib/proofUrl';

interface TelegramUser {
  id: string;
  telegram_id: number;
  first_name: string | null;
  username: string | null;
  step: string;
  deposit_value: number | null;
  proof_image_url: string | null;
  created_at: string;
  updated_at: string;
}

interface FollowUpLog {
  telegram_user_id: string;
  sequence_id: string;
  status: string;
}

interface FollowUpSequence {
  id: string;
  name: string;
  target_step: string;
}

const STEP_LABELS: Record<string, string> = {
  welcome: 'Bem-vindo',
  benefits: 'Benefícios',
  instructions: 'Instruções',
  upload: 'Upload',
  approved: 'Aprovado',
  rejected: 'Rejeitado',
};

const STEP_COLORS: Record<string, string> = {
  welcome: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
  benefits: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  instructions: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  upload: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  approved: 'bg-green-500/20 text-green-400 border-green-500/30',
  rejected: 'bg-violet-500/20 text-violet-400 border-violet-500/30',
};

interface UserManagementProps {
  onSendMessage: (userId: string, telegramId: number, userName: string) => void;
  product: ProductType;
}

export function UserManagement({ onSendMessage, product }: UserManagementProps) {
  const [users, setUsers] = useState<TelegramUser[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<TelegramUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [stepFilter, setStepFilter] = useState<string>('all');
  const [followUpLogs, setFollowUpLogs] = useState<FollowUpLog[]>([]);
  const [followUpSequences, setFollowUpSequences] = useState<FollowUpSequence[]>([]);

  const tableName = 'telegram_users_roleta';

  useEffect(() => {
    fetchAll();
  }, [product]);

  useEffect(() => {
    filterUsers();
  }, [users, searchQuery, stepFilter]);

  const fetchAll = async () => {
    setIsLoading(true);
    try {
      const [usersRes, logsRes, seqRes] = await Promise.all([
        supabase.from(tableName).select('*').order('created_at', { ascending: false }),
        supabase.from('followup_logs').select('telegram_user_id, sequence_id, status').eq('product', product).eq('status', 'sent'),
        supabase.from('followup_sequences').select('id, name, target_step').eq('product', product),
      ]);

      if (usersRes.error) throw usersRes.error;
      setUsers(usersRes.data || []);
      setFollowUpLogs(logsRes.data || []);
      setFollowUpSequences(seqRes.data || []);
    } catch (err) {
      console.error('Error fetching data:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const filterUsers = () => {
    let filtered = [...users];
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        user =>
          user.first_name?.toLowerCase().includes(query) ||
          user.username?.toLowerCase().includes(query) ||
          user.telegram_id.toString().includes(query)
      );
    }
    if (stepFilter !== 'all') {
      filtered = filtered.filter(user => user.step === stepFilter);
    }
    setFilteredUsers(filtered);
  };

  // Build follow-up count per user
  const followUpCountMap = new Map<string, number>();
  followUpLogs.forEach(log => {
    followUpCountMap.set(log.telegram_user_id, (followUpCountMap.get(log.telegram_user_id) || 0) + 1);
  });

  const uniqueSteps = [...new Set(users.map(u => u.step))];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-bold text-primary text-glow-cyan">
          👥 Usuários
        </h1>
        <Button
          variant="outline"
          size="sm"
          onClick={fetchAll}
          disabled={isLoading}
          className="border-primary/30"
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Atualizar
        </Button>
      </div>

      {/* Follow-Up Conversion Report */}
      <FollowUpConversionReport
        users={users}
        logs={followUpLogs}
        sequences={followUpSequences}
      />

      {/* Filters */}
      <Card className="glass-card border-primary/30">
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome, username ou ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-input border-border"
              />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-muted-foreground" />
              <Select value={stepFilter} onValueChange={setStepFilter}>
                <SelectTrigger className="w-40 bg-input border-border">
                  <SelectValue placeholder="Filtrar step" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos os steps</SelectItem>
                  {uniqueSteps.map(step => (
                    <SelectItem key={step} value={step}>
                      {STEP_LABELS[step] || step}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-4">
            <div className="bg-primary/10 border border-primary/30 rounded-lg px-4 py-2">
              <span className="text-2xl font-bold text-primary">{filteredUsers.length}</span>
              <span className="ml-2 text-sm text-muted-foreground">
                {filteredUsers.length === 1 ? 'usuário no filtro' : 'usuários no filtro'}
              </span>
            </div>
            <span className="text-sm text-muted-foreground">
              de {users.length} {users.length === 1 ? 'cadastrado' : 'cadastrados'} no total
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Users Table */}
      <Card className="glass-card border-primary/30">
        <CardContent className="pt-6">
          {isLoading ? (
            <div className="flex items-center justify-center h-32">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-border">
                    <TableHead className="text-muted-foreground">Nome</TableHead>
                    <TableHead className="text-muted-foreground">Username</TableHead>
                    <TableHead className="text-muted-foreground">Telegram ID</TableHead>
                    <TableHead className="text-muted-foreground">Step</TableHead>
                    <TableHead className="text-muted-foreground">Follow-Up</TableHead>
                    <TableHead className="text-muted-foreground">Saldo/Depósito</TableHead>
                    <TableHead className="text-muted-foreground">Comprovante</TableHead>
                    <TableHead className="text-muted-foreground">Cadastro</TableHead>
                    <TableHead className="text-muted-foreground">Atualização</TableHead>
                    <TableHead className="text-muted-foreground">Ações</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map(user => {
                    const fuCount = followUpCountMap.get(user.id) || 0;
                    return (
                      <TableRow key={user.id} className="border-border hover:bg-muted/30">
                        <TableCell className="font-medium">
                          {user.first_name || '—'}
                        </TableCell>
                        <TableCell>
                          {user.username ? `@${user.username}` : '—'}
                        </TableCell>
                        <TableCell className="font-mono text-sm">
                          {user.telegram_id}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={STEP_COLORS[user.step] || 'bg-muted text-muted-foreground'}
                          >
                            {STEP_LABELS[user.step] || user.step}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {fuCount > 0 ? (
                            <Badge variant="outline" className="bg-purple-500/20 text-purple-400 border-purple-500/30">
                              {fuCount} {fuCount === 1 ? 'msg' : 'msgs'}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground text-xs">---</span>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-sm text-emerald-400">
                          {user.deposit_value != null ? `R$ ${user.deposit_value.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}` : '—'}
                        </TableCell>
                        <TableCell>
                          {user.proof_image_url ? (
                            <button
                              type="button"
                              onClick={() => openProof(user.proof_image_url)}
                              className="inline-flex items-center gap-1 text-primary hover:text-primary/80 transition-colors"
                              title="Ver comprovante"
                            >
                              <ImageIcon className="h-4 w-4" />
                              <span className="text-xs">Ver</span>
                            </button>
                          ) : (
                            <span className="text-muted-foreground text-xs">---</span>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {format(new Date(user.created_at), 'dd/MM/yy HH:mm', { locale: ptBR })}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {format(new Date(user.updated_at), 'dd/MM/yy HH:mm', { locale: ptBR })}
                        </TableCell>
                        <TableCell>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => onSendMessage(user.id, user.telegram_id, user.first_name || 'Usuário')}
                            className="text-primary hover:text-primary hover:bg-primary/10"
                          >
                            <Send className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
