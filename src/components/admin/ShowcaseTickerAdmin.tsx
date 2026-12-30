import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

const DEFAULT_TEXT = 'ESTRATÉGIA ATIVA • GESTÃO AUTOMATIZADA • CONTA REAL CORRETORA • AO VIVO';

export function ShowcaseTickerAdmin() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [text, setText] = useState(DEFAULT_TEXT);
  const [savedText, setSavedText] = useState(DEFAULT_TEXT);

  useEffect(() => {
    supabase.from('operai_showcase_settings').select('ticker_text').maybeSingle().then(({ data }) => {
      if (data?.ticker_text) { setText(data.ticker_text); setSavedText(data.ticker_text); }
      setLoading(false);
    });
  }, []);

  const save = async () => {
    setSaving(true);
    const { error } = await supabase.rpc('admin_set_showcase_ticker', { p_text: text });
    setSaving(false);
    if (error) { toast({ title: 'Não foi possível salvar', description: error.message, variant: 'destructive' }); return; }
    setSavedText(text);
    toast({ title: 'Faixa de ticker atualizada' });
  };

  if (loading) return <Loader2 className="h-5 w-5 animate-spin" />;
  const dirty = text.trim() !== savedText.trim();
  return <div className="max-w-xl space-y-4 rounded-xl border border-border bg-card p-5">
    <div>
      <p className="font-semibold">Vitrine ao vivo · faixa de ticker</p>
      <p className="text-sm text-muted-foreground">Texto que rola no topo da tela de vitrine (ícone de olho na Visão geral). Separe os itens com • — o texto se repete em loop.</p>
    </div>
    <div className="space-y-2">
      <label className="text-sm">Texto da faixa</label>
      <Textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} />
    </div>
    <div className="flex items-center gap-3">
      <Button disabled={saving || !dirty || !text.trim()} onClick={() => void save()}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}Salvar texto</Button>
      {dirty && <Button variant="ghost" disabled={saving} onClick={() => setText(savedText)}>Descartar</Button>}
    </div>
  </div>;
}
