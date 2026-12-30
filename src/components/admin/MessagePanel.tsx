import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAdmin } from '@/hooks/useAdmin';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { Send, Users, User, Loader2, AlertCircle, History } from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { ProductType } from './AdminLayout';

interface MessagePanelProps {
  selectedUser?: {
    id: string;
    telegramId: number;
    name: string;
  } | null;
  onClearSelectedUser: () => void;
  product: ProductType;
}

interface MessageLog {
  id: string;
  message_text: string;
  is_broadcast: boolean;
  sent_at: string;
  telegram_user_id: string | null;
}

const STEP_LABELS: Record<string, string> = {
  welcome: 'Bem-vindo',
  benefits: 'Benefícios',
  instructions: 'Instruções',
  upload: 'Upload',
  approved: 'Aprovado',
  rejected: 'Rejeitado',
};

export function MessagePanel({ selectedUser, onClearSelectedUser, product }: MessagePanelProps) {
  const { toast } = useToast();
  
  const usersTable = 'telegram_users_roleta';
  const messagesTable = 'bot_messages_roleta';
  
  // Broadcast state
  const [broadcastMessage, setBroadcastMessage] = useState('');
  const [broadcastFilter, setBroadcastFilter] = useState<string>('all');
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);
  const [recipientCount, setRecipientCount] = useState(0);
  
  // Individual state
  const [individualMessage, setIndividualMessage] = useState('');
  const [isSendingIndividual, setIsSendingIndividual] = useState(false);
  
  // Message history
  const [messageHistory, setMessageHistory] = useState<MessageLog[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  
  // Available steps for filtering
  const [availableSteps, setAvailableSteps] = useState<string[]>([]);

  useEffect(() => {
    fetchRecipientCount();
    fetchAvailableSteps();
    fetchMessageHistory();
  }, [broadcastFilter, product]);

  const fetchAvailableSteps = async () => {
    try {
      const { data, error } = await supabase
        .from(usersTable)
        .select('step');
      
      if (error) throw error;
      
      const steps = [...new Set(data?.map(u => u.step) || [])];
      setAvailableSteps(steps);
    } catch (err) {
      console.error('Error fetching steps:', err);
    }
  };

  const fetchRecipientCount = async () => {
    try {
      let query = supabase.from(usersTable).select('id', { count: 'exact' });
      
      if (broadcastFilter !== 'all') {
        query = query.eq('step', broadcastFilter);
      }
      
      const { count, error } = await query;
      if (error) throw error;
      
      setRecipientCount(count || 0);
    } catch (err) {
      console.error('Error fetching recipient count:', err);
    }
  };

  const fetchMessageHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const { data, error } = await supabase
        .from(messagesTable)
        .select('*')
        .order('sent_at', { ascending: false })
        .limit(50);
      
      if (error) throw error;
      setMessageHistory(data || []);
    } catch (err) {
      console.error('Error fetching message history:', err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const handleSendBroadcast = async () => {
    if (!broadcastMessage.trim()) {
      toast({
        title: 'Erro',
        description: 'Digite uma mensagem para enviar.',
        variant: 'destructive',
      });
      return;
    }

    setIsSendingBroadcast(true);
    try {
      // Fetch telegram IDs based on filter
      let query = supabase.from(usersTable).select('telegram_id');
      if (broadcastFilter !== 'all') {
        query = query.eq('step', broadcastFilter);
      }
      
      const { data: users, error: fetchError } = await query;
      if (fetchError) throw fetchError;

      const telegramIds = users?.map(u => u.telegram_id) || [];
      
      if (telegramIds.length === 0) {
        toast({
          title: 'Nenhum destinatário',
          description: 'Não há usuários para enviar a mensagem.',
          variant: 'destructive',
        });
        return;
      }

      // Call edge function
      const { error: sendError } = await supabase.functions.invoke('admin-send-message', {
        body: {
          telegram_ids: telegramIds,
          message: broadcastMessage,
          is_broadcast: true,
          product,
        },
      });

      if (sendError) throw sendError;

      toast({
        title: 'Broadcast enviado!',
        description: `Mensagem enviada para ${telegramIds.length} usuários.`,
      });

      setBroadcastMessage('');
      fetchMessageHistory();
    } catch (err) {
      console.error('Error sending broadcast:', err);
      toast({
        title: 'Erro ao enviar',
        description: 'Não foi possível enviar a mensagem. Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  const handleSendIndividual = async () => {
    if (!selectedUser) {
      toast({
        title: 'Erro',
        description: 'Selecione um usuário na aba Usuários.',
        variant: 'destructive',
      });
      return;
    }

    if (!individualMessage.trim()) {
      toast({
        title: 'Erro',
        description: 'Digite uma mensagem para enviar.',
        variant: 'destructive',
      });
      return;
    }

    setIsSendingIndividual(true);
    try {
      const { error } = await supabase.functions.invoke('admin-send-message', {
        body: {
          telegram_ids: [selectedUser.telegramId],
          message: individualMessage,
          is_broadcast: false,
          telegram_user_id: selectedUser.id,
          product,
        },
      });

      if (error) throw error;

      toast({
        title: 'Mensagem enviada!',
        description: `Mensagem enviada para ${selectedUser.name}.`,
      });

      setIndividualMessage('');
      onClearSelectedUser();
      fetchMessageHistory();
    } catch (err) {
      console.error('Error sending individual message:', err);
      toast({
        title: 'Erro ao enviar',
        description: 'Não foi possível enviar a mensagem. Tente novamente.',
        variant: 'destructive',
      });
    } finally {
      setIsSendingIndividual(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-primary text-glow-cyan">
        📤 Mensagens
      </h1>

      <Tabs defaultValue="broadcast" className="space-y-6">
        <TabsList className="bg-muted w-full sm:w-auto overflow-x-auto">
          <TabsTrigger value="broadcast" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <Users className="h-4 w-4 mr-2" />
            Broadcast
          </TabsTrigger>
          <TabsTrigger value="individual" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <User className="h-4 w-4 mr-2" />
            Individual
          </TabsTrigger>
          <TabsTrigger value="history" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
            <History className="h-4 w-4 mr-2" />
            Histórico
          </TabsTrigger>
        </TabsList>

        {/* Broadcast Tab */}
        <TabsContent value="broadcast">
          <Card className="glass-card border-primary/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary" />
                Enviar para Todos
              </CardTitle>
              <CardDescription>
                Envie uma mensagem para múltiplos usuários do bot
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 sm:gap-4">
                <span className="text-sm text-muted-foreground">Filtrar por:</span>
                <Select value={broadcastFilter} onValueChange={setBroadcastFilter}>
                  <SelectTrigger className="w-48 bg-input border-border">
                    <SelectValue placeholder="Todos os usuários" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os usuários</SelectItem>
                    {availableSteps.map(step => (
                      <SelectItem key={step} value={step}>
                        {STEP_LABELS[step] || step}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Badge variant="outline" className="bg-primary/10 border-primary/30">
                  {recipientCount} destinatários
                </Badge>
              </div>

              <Textarea
                placeholder="Digite sua mensagem aqui..."
                value={broadcastMessage}
                onChange={(e) => setBroadcastMessage(e.target.value)}
                className="min-h-32 bg-input border-border"
              />

              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>A mensagem será enviada para {recipientCount} usuários</span>
                </div>
                <Button
                  onClick={handleSendBroadcast}
                  disabled={isSendingBroadcast || !broadcastMessage.trim()}
                  className="bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {isSendingBroadcast ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <Send className="h-4 w-4 mr-2" />
                  )}
                  Enviar Broadcast
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Individual Tab */}
        <TabsContent value="individual">
          <Card className="glass-card border-primary/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <User className="h-5 w-5 text-primary" />
                Mensagem Individual
              </CardTitle>
              <CardDescription>
                Envie uma mensagem para um usuário específico
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {selectedUser ? (
                <>
                  <div className="p-4 bg-muted rounded-lg flex items-center justify-between">
                    <div>
                      <div className="font-medium">{selectedUser.name}</div>
                      <div className="text-sm text-muted-foreground">
                        ID: {selectedUser.telegramId}
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={onClearSelectedUser}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      Limpar
                    </Button>
                  </div>

                  <Textarea
                    placeholder="Digite sua mensagem aqui..."
                    value={individualMessage}
                    onChange={(e) => setIndividualMessage(e.target.value)}
                    className="min-h-32 bg-input border-border"
                  />

                  <div className="flex justify-end">
                    <Button
                      onClick={handleSendIndividual}
                      disabled={isSendingIndividual || !individualMessage.trim()}
                      className="bg-primary text-primary-foreground hover:bg-primary/90"
                    >
                      {isSendingIndividual ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <Send className="h-4 w-4 mr-2" />
                      )}
                      Enviar Mensagem
                    </Button>
                  </div>
                </>
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <User className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Nenhum usuário selecionado.</p>
                  <p className="text-sm">Vá para a aba "Usuários" e clique no botão de enviar.</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* History Tab */}
        <TabsContent value="history">
          <Card className="glass-card border-primary/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5 text-primary" />
                Histórico de Mensagens
              </CardTitle>
              <CardDescription>
                Últimas 50 mensagens enviadas pelo admin
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoadingHistory ? (
                <div className="flex items-center justify-center h-32">
                  <Loader2 className="h-8 w-8 animate-spin text-primary" />
                </div>
              ) : messageHistory.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <History className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Nenhuma mensagem enviada ainda.</p>
                </div>
              ) : (
              <div className="overflow-x-auto">
              <Table>
                  <TableHeader>
                    <TableRow className="border-border">
                      <TableHead className="text-muted-foreground">Data</TableHead>
                      <TableHead className="text-muted-foreground">Tipo</TableHead>
                      <TableHead className="text-muted-foreground">Mensagem</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {messageHistory.map(msg => (
                      <TableRow key={msg.id} className="border-border">
                        <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                          {format(new Date(msg.sent_at), 'dd/MM/yy HH:mm', { locale: ptBR })}
                        </TableCell>
                        <TableCell>
                          <Badge 
                            variant="outline" 
                            className={msg.is_broadcast 
                              ? 'bg-purple-500/20 text-purple-400 border-purple-500/30' 
                              : 'bg-blue-500/20 text-blue-400 border-blue-500/30'
                            }
                          >
                            {msg.is_broadcast ? 'Broadcast' : 'Individual'}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-md truncate">
                          {msg.message_text}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
