import { useCallback, useEffect, useState } from 'react';
import { Loader2, Send } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from 'sonner';

type Prefs = Record<'real' | 'demo' | 'results' | 'stops' | 'bot' | 'support', boolean>;
const DEFAULT: Prefs = { real: true, demo: true, results: true, stops: true, bot: true, support: true };
const LABELS: [keyof Prefs, string][] = [
  ['results', 'Cada entrada e resultado'],
  ['stops', 'Stop Win / Stop Loss'],
  ['bot', 'Robô ligado / desligado'],
  ['support', 'Respostas do suporte'],
  ['real', 'Avisos do modo Real'],
  ['demo', 'Avisos do modo Demo'],
];

export function TelegramNotifyDialog({ open, onOpenChange, userId }: { open: boolean; onOpenChange: (o: boolean) => void; userId: string }) {
  const [loading, setLoading] = useState(true);
  const [linked, setLinked] = useState(false);
  const [username, setUsername] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data } = await (supabase as any).from('operai_telegram_links').select('chat_id, telegram_username, prefs').eq('user_id', userId).maybeSingle();
    setLinked(!!data?.chat_id);
    setUsername(data?.telegram_username ?? null);
    setPrefs({ ...DEFAULT, ...(data?.prefs ?? {}) });
    setLoading(false);
  }, [userId]);

  useEffect(() => { if (open) { setLoading(true); void load(); } }, [open, load]);
  // enquanto espera o vínculo, confere a cada 3s
  useEffect(() => {
    if (!open || linked) return;
    const t = setInterval(() => void load(), 3000);
    return () => clearInterval(t);
  }, [open, linked, load]);

  const connect = async () => {
    setBusy(true);
    const popup = window.open('', '_blank');
    try {
      const [{ data: code, error }, info] = await Promise.all([
        (supabase as any).rpc('operai_telegram_link_start'),
        supabase.functions.invoke('operai-telegram-notify?action=info'),
      ]);
      const bot = (info.data as any)?.username;
      if (error || !code || !bot) throw new Error('fail');
      const url = `https://t.me/${bot}?start=${code}`;
      if (popup) popup.location.href = url; else window.location.href = url;
      toast.message('No Telegram, toque em "Iniciar" para concluir.');
    } catch {
      popup?.close();
      toast.error('Não foi possível gerar o link do Telegram. Tente de novo.');
    } finally { setBusy(false); }
  };

  const toggle = async (k: keyof Prefs, v: boolean) => {
    setPrefs((p) => ({ ...p, [k]: v }));
    const { error } = await (supabase as any).rpc('operai_telegram_set_prefs', { p_prefs: { [k]: v } });
    if (error) { toast.error('Não foi possível salvar.'); setPrefs((p) => ({ ...p, [k]: !v })); }
  };

  const unlink = async () => {
    setBusy(true);
    await (supabase as any).rpc('operai_telegram_unlink');
    await load();
    setBusy(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="roleta-theme w-[calc(100%-24px)] max-w-md border-primary/35 bg-background text-foreground">
        <DialogHeader>
          <DialogTitle className="font-display text-xl">Avisos no Telegram</DialogTitle>
          <DialogDescription>Receba no Telegram tudo o que o robô faz.</DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="flex min-h-32 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : !linked ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Toque no botão, abra o Telegram e toque em <b>Iniciar</b>. Esta tela atualiza sozinha quando conectar.</p>
            <Button className="w-full" onClick={() => void connect()} disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : <Send />} Conectar Telegram
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-primary">✅ Conectado{username ? ` como @${username}` : ''}</p>
            <div className="space-y-2">
              {LABELS.map(([k, label]) => (
                <label key={k} className="flex items-center justify-between rounded-md border border-border p-2.5 text-sm">
                  {label}
                  <Switch checked={prefs[k]} onCheckedChange={(v) => void toggle(k, v)} />
                </label>
              ))}
            </div>
            <Button variant="outline" className="w-full" onClick={() => void unlink()} disabled={busy}>Desconectar Telegram</Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
