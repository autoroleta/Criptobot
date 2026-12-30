import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { 
  MessageSquare, Plus, Edit, Trash2, Loader2, Clock, Image, Video, 
  ChevronDown, ChevronUp, Play, Pause
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { ProductType } from './AdminLayout';

const STEP_LABELS: Record<string, string> = {
  welcome: '🟡 Welcome (não respondeu)',
  benefits: '🟠 Benefits (mostrou interesse)',
  instructions: '🔵 Instructions (sabe como funciona)',
  upload: '🟢 Upload (tem conta, falta print)',
  rejected: '🔴 Rejected (print reprovado)',
  approved: '✅ Approved (acesso liberado)',
};

const STEP_ORDER = ['welcome', 'benefits', 'instructions', 'upload', 'rejected', 'approved'];

interface Sequence {
  id: string;
  name: string;
  target_step: string;
  message_text: string;
  delay_hours: number;
  media_url: string | null;
  media_type: string | null;
  is_active: boolean;
  sort_order: number;
  product: string;
  channel?: string;
  is_promotional?: boolean;
}

interface FollowUpManagerProps {
  product: ProductType;
}

export function FollowUpManager({ product }: FollowUpManagerProps) {
  const [sequences, setSequences] = useState<Sequence[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingSeq, setEditingSeq] = useState<Sequence | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [expandedSteps, setExpandedSteps] = useState<Set<string>>(new Set(STEP_ORDER));
  const [processing, setProcessing] = useState(false);
  const { toast } = useToast();

  // Form state
  const [formName, setFormName] = useState('');
  const [formStep, setFormStep] = useState('welcome');
  const [formMessage, setFormMessage] = useState('');
  const [formDelay, setFormDelay] = useState('1');
  const [formMediaUrl, setFormMediaUrl] = useState('');
  const [formMediaType, setFormMediaType] = useState('');
  const [formActive, setFormActive] = useState(true);
  const [formChannel, setFormChannel] = useState('telegram');
  const [formPromo, setFormPromo] = useState(true);

  useEffect(() => { fetchSequences(); }, [product]);

  const fetchSequences = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('followup_sequences')
      .select('*')
      .eq('product', product)
      .order('target_step')
      .order('sort_order');
    
    if (!error) setSequences(data || []);
    setLoading(false);
  };

  const openCreate = () => {
    setEditingSeq(null);
    setFormName('');
    setFormStep('welcome');
    setFormMessage('');
    setFormDelay('1');
    setFormMediaUrl('');
    setFormMediaType('');
    setFormActive(true);
    setFormChannel('telegram');
    setFormPromo(true);
    setIsDialogOpen(true);
  };

  const openEdit = (seq: Sequence) => {
    setEditingSeq(seq);
    setFormName(seq.name);
    setFormStep(seq.target_step);
    setFormMessage(seq.message_text);
    setFormDelay(seq.delay_hours.toString());
    setFormMediaUrl(seq.media_url || '');
    setFormMediaType(seq.media_type || '');
    setFormActive(seq.is_active);
    setFormChannel(seq.channel ?? 'telegram');
    setFormPromo(seq.is_promotional ?? true);
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!formName || !formMessage) {
      toast({ title: 'Nome e mensagem são obrigatórios', variant: 'destructive' });
      return;
    }

    setSaving(true);
    const payload = {
      name: formName,
      target_step: formStep,
      message_text: formMessage,
      delay_hours: parseInt(formDelay) || 1,
      media_url: formMediaUrl || null,
      media_type: formMediaType || null,
      is_active: formActive,
      channel: formChannel,
      is_promotional: formPromo,
      product,
    };

    if (editingSeq) {
      const { error } = await supabase.from('followup_sequences').update(payload).eq('id', editingSeq.id);
      if (error) toast({ title: 'Erro ao salvar', variant: 'destructive' });
      else toast({ title: 'Sequência atualizada!' });
    } else {
      const maxOrder = sequences.filter(s => s.target_step === formStep).reduce((max, s) => Math.max(max, s.sort_order), -1);
      const { error } = await supabase.from('followup_sequences').insert({ ...payload, sort_order: maxOrder + 1 });
      if (error) toast({ title: 'Erro ao criar', variant: 'destructive' });
      else toast({ title: 'Sequência criada!' });
    }

    setSaving(false);
    setIsDialogOpen(false);
    fetchSequences();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from('followup_sequences').delete().eq('id', id);
    if (!error) {
      setSequences(prev => prev.filter(s => s.id !== id));
      toast({ title: 'Sequência removida' });
    }
  };

  const toggleActive = async (seq: Sequence) => {
    await supabase.from('followup_sequences').update({ is_active: !seq.is_active }).eq('id', seq.id);
    setSequences(prev => prev.map(s => s.id === seq.id ? { ...s, is_active: !s.is_active } : s));
  };

  const toggleStep = (step: string) => {
    setExpandedSteps(prev => {
      const next = new Set(prev);
      if (next.has(step)) next.delete(step); else next.add(step);
      return next;
    });
  };

  const handleProcessFollowups = async () => {
    setProcessing(true);
    try {
      const res = await supabase.functions.invoke('process-followups', { body: { product } });
      if (res.error) throw res.error;
      const wa = res.data?.whatsapp;
      toast({ title: 'Follow-ups processados!', description: `Telegram: ${res.data?.telegram ?? 0} · WhatsApp (${wa?.mode === 'live' ? 'produção' : wa?.mode === 'dry_run' ? 'teste, nada enviado' : 'desligado'}): ${wa?.mode === 'dry_run' ? wa?.dry_run ?? 0 : wa?.sent ?? 0}` });
    } catch {
      toast({ title: 'Erro ao processar', variant: 'destructive' });
    }
    setProcessing(false);
  };

  const groupedByStep = STEP_ORDER.reduce((acc, step) => {
    acc[step] = sequences.filter(s => s.target_step === step);
    return acc;
  }, {} as Record<string, Sequence[]>);

  if (loading) {
    return <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }

  return (
    <div className="space-y-6">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground">Sequências de Follow-Up</h2>
          <p className="text-sm text-muted-foreground">Mensagens automáticas via Telegram e WhatsApp. WhatsApp só envia com consentimento e sem opt-out.</p>
        </div>
        <div className="flex gap-2">
          <Button onClick={handleProcessFollowups} disabled={processing} variant="outline" className="border-primary/30" size="sm">
            {processing ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Play className="h-4 w-4 mr-2" />}
            Processar
          </Button>
          <Button onClick={openCreate} size="sm">
            <Plus className="h-4 w-4 mr-2" /> Nova
          </Button>
        </div>
      </div>

      {/* Grouped Sequences */}
      {STEP_ORDER.map(step => {
        const seqs = groupedByStep[step] || [];
        const isExpanded = expandedSteps.has(step);
        
        return (
          <Card key={step} className="glass-card border-primary/30">
            <CardHeader className="cursor-pointer py-3" onClick={() => toggleStep(step)}>
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm flex items-center gap-2">
                  {STEP_LABELS[step] || step}
                  <span className="text-xs bg-muted px-2 py-0.5 rounded-full">{seqs.length}</span>
                </CardTitle>
                {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </div>
            </CardHeader>
            {isExpanded && (
              <CardContent className="pt-0 space-y-2">
                {seqs.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">Nenhuma sequência nesta etapa</p>
                ) : (
                  seqs.map(seq => (
                    <div key={seq.id} className="flex items-start justify-between bg-background/50 rounded-lg p-3 border border-border">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-sm text-foreground">{seq.name}</span>
                          <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded">{seq.channel === 'whatsapp' ? 'WhatsApp' : seq.channel === 'both' ? 'Telegram + WhatsApp' : 'Telegram'}</span>
                          {!seq.is_active && <span className="text-[10px] bg-destructive/20 text-destructive px-1.5 py-0.5 rounded">Inativo</span>}
                          {seq.media_type === 'image' && <Image className="h-3 w-3 text-muted-foreground" />}
                          {seq.media_type === 'video' && <Video className="h-3 w-3 text-muted-foreground" />}
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-2">{seq.message_text}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <span className="text-[10px] text-muted-foreground">{seq.delay_hours}h após entrar na etapa</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 ml-2">
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => toggleActive(seq)}>
                          {seq.is_active ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => openEdit(seq)}>
                          <Edit className="h-3 w-3" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => handleDelete(seq.id)}>
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            )}
          </Card>
        );
      })}

      {/* Edit/Create Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg max-w-[95vw] sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingSeq ? 'Editar Sequência' : 'Nova Sequência'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nome *</Label>
                <Input value={formName} onChange={e => setFormName(e.target.value)} placeholder="Ex: Lembrete 1h" />
              </div>
              <div className="space-y-2">
                <Label>Etapa do Funil</Label>
                <Select value={formStep} onValueChange={setFormStep}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STEP_ORDER.map(s => (
                      <SelectItem key={s} value={s}>{STEP_LABELS[s]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Mensagem *</Label>
              <Textarea 
                value={formMessage} 
                onChange={e => setFormMessage(e.target.value)} 
                placeholder="Texto da mensagem (suporta *negrito* do Telegram)"
                rows={5}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Delay (horas)</Label>
                <Input type="number" value={formDelay} onChange={e => setFormDelay(e.target.value)} min="0" step="0.5" />
              </div>
              <div className="space-y-2">
                <Label>Tipo de Mídia</Label>
                <Select value={formMediaType} onValueChange={setFormMediaType}>
                  <SelectTrigger><SelectValue placeholder="Nenhuma" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Nenhuma</SelectItem>
                    <SelectItem value="image">Imagem</SelectItem>
                    <SelectItem value="video">Vídeo</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            {formMediaType && formMediaType !== 'none' && (
              <div className="space-y-2">
                <Label>URL da Mídia</Label>
                <Input 
                  value={formMediaUrl} 
                  onChange={e => setFormMediaUrl(e.target.value)} 
                  placeholder="https://... (URL pública da imagem/vídeo)"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Canal</Label>
                <Select value={formChannel} onValueChange={setFormChannel}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="telegram">Telegram</SelectItem>
                    <SelectItem value="whatsapp">WhatsApp</SelectItem>
                    <SelectItem value="both">Ambos</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2 pt-6">
                <Switch checked={formPromo} onCheckedChange={setFormPromo} />
                <Label>Promocional</Label>
              </div>
            </div>
            {formChannel !== 'telegram' && <p className="text-xs text-muted-foreground">No WhatsApp a etapa do funil não se aplica: a mensagem vai para contatos com consentimento, após o atraso contado da última mensagem do cliente, uma única vez por contato.</p>}

            <div className="flex items-center gap-2">
              <Switch checked={formActive} onCheckedChange={setFormActive} />
              <Label>Ativo</Label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              {editingSeq ? 'Salvar' : 'Criar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
