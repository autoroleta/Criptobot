import { useEffect, useState } from 'react';
import { Loader2, MessageCircle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { syncWhatsappSupportOptIn, whatsappOptInSignupMetadata } from '@/lib/whatsappSupportOptIn';

const dismissKey = (userId: string) => `operai:wa-optin-prompt-dismissed:${userId}`;

/** Pede, uma vez, a autorização de WhatsApp a quem já tem conta e nunca respondeu. Caixa começa desmarcada; nada é enviado. */
export function WhatsAppOptInPrompt({ userId }: { userId: string | null }) {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId) { setOpen(false); return; }
    let cancelled = false;
    (async () => {
      try { if (localStorage.getItem(dismissKey(userId))) return; } catch { /* ignore */ }
      const { data: auth } = await supabase.auth.getUser();
      if (auth.user?.user_metadata?.whatsapp_support_opt_in === true) return;
      const { data: profile } = await supabase.from('autoroleta_profiles')
        .select('whatsapp_support_opt_in_at, whatsapp_support_opt_out_at, phone')
        .eq('user_id', userId).maybeSingle();
      if (cancelled || !profile || !profile.phone) return;
      if (profile.whatsapp_support_opt_in_at || profile.whatsapp_support_opt_out_at) return;
      setTimeout(() => { if (!cancelled) setOpen(true); }, 1500);
    })();
    return () => { cancelled = true; };
  }, [userId]);

  const close = () => {
    if (userId) { try { localStorage.setItem(dismissKey(userId), new Date().toISOString()); } catch { /* ignore */ } }
    setOpen(false);
  };

  const save = async () => {
    if (!checked) { close(); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ data: whatsappOptInSignupMetadata(true) });
    if (!error) await syncWhatsappSupportOptIn();
    setBusy(false);
    close();
  };

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) close(); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><MessageCircle className="h-5 w-5 text-primary" />Suporte pelo WhatsApp</DialogTitle>
          <DialogDescription>Se quiser, o suporte do OPERAI pode falar com você pelo WhatsApp. É opcional.</DialogDescription>
        </DialogHeader>
        <div className="flex items-start gap-2.5">
          <Checkbox id="existing-whatsapp-opt-in" checked={checked} onCheckedChange={(v) => setChecked(v === true)} disabled={busy} className="mt-0.5" />
          <div className="space-y-0.5">
            <Label htmlFor="existing-whatsapp-opt-in" className="cursor-pointer text-xs font-normal leading-5">Quero receber pelo WhatsApp mensagens de suporte, atendimento e avisos importantes sobre minha conta no OPERAI.</Label>
            <p className="text-[11px] leading-4 text-muted-foreground">Você pode sair a qualquer momento respondendo SAIR.</p>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close} disabled={busy}>Agora não</Button>
          <Button onClick={save} disabled={busy || !checked}>{busy && <Loader2 className="animate-spin" />}Salvar</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
