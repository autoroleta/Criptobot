import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

const DEFAULT_MSG = 'OperAi em Manutenção para melhorias e correções, voltamos rapidamente!!!';

export function MaintenanceAdmin() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [title, setTitle] = useState('OPERAI EM MANUTENÇÃO');
  const [message, setMessage] = useState(DEFAULT_MSG);
  const [eta, setEta] = useState('');

  useEffect(() => {
    supabase.from('operai_maintenance' as any).select('*').maybeSingle().then(({ data }: any) => {
      if (data) { setEnabled(!!data.enabled); setTitle(data.title ?? ''); setMessage(data.message || DEFAULT_MSG); setEta(data.eta ?? ''); }
      setLoading(false);
    });
  }, []);

  const save = async (next: boolean) => {
    setSaving(true);
    const { error } = await (supabase.rpc as any)('admin_set_maintenance', { p_enabled: next, p_title: title, p_message: message, p_eta: eta || null });
    setSaving(false);
    if (error) { toast({ title: 'Não foi possível salvar', description: error.message, variant: 'destructive' }); return; }
    setEnabled(next);
    toast({ title: next ? 'Manutenção ativada' : 'Manutenção desativada' });
  };

  if (loading) return <Loader2 className="h-5 w-5 animate-spin" />;
  return <div className="max-w-xl space-y-4 rounded-xl border border-border bg-card p-5">
    <div className="flex items-center justify-between gap-4">
      <div><p className="font-semibold">Modo manutenção</p><p className="text-sm text-muted-foreground">Usuários veem a tela de manutenção; novas entradas ficam pausadas e as operações em andamento terminam normalmente. Admins continuam entrando.</p></div>
      <Switch checked={enabled} disabled={saving} onCheckedChange={save} />
    </div>
    <div className="space-y-2"><label className="text-sm">Título</label><Input value={title} onChange={(e) => setTitle(e.target.value)} /></div>
    <div className="space-y-2"><label className="text-sm">Mensagem</label><Textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} /></div>
    <div className="space-y-2"><label className="text-sm">Previsão de retorno (opcional)</label><Input value={eta} placeholder="Ex: hoje às 15h" onChange={(e) => setEta(e.target.value)} /></div>
    <Button disabled={saving} onClick={() => save(enabled)}>Salvar texto</Button>
  </div>;
}
