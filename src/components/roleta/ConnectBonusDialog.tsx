import { useEffect, useState } from 'react';
import { Gift } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export const SEEN_KEY = (userId: string) => `operai:connect-bonus-seen:${userId}`;

/**
 * Shows once the free 30-day license the server grants when the 1win account is
 * first connected (trigger grant_operai_connect_bonus). Display only — it never grants anything.
 */
export function ConnectBonusDialog({ userId }: { userId: string | null | undefined }) {
  const [endsAt, setEndsAt] = useState<string | null>(null);
  const [bonusAt, setBonusAt] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    const check = async () => {
      const { data } = await supabase.from('operai_trials').select('ends_at, connect_bonus_at').eq('user_id', userId).maybeSingle();
      if (!active || !data?.connect_bonus_at || !data.ends_at) return;
      if (localStorage.getItem(SEEN_KEY(userId)) === data.connect_bonus_at) { active = false; return; }
      // Only celebrate a fresh grant (last 7 days), not a bonus received long ago.
      if (Date.now() - new Date(data.connect_bonus_at).getTime() > 7 * 864e5) { localStorage.setItem(SEEN_KEY(userId), data.connect_bonus_at); active = false; return; }
      setBonusAt(data.connect_bonus_at); setEndsAt(data.ends_at); active = false;
    };
    void check();
    const timer = window.setInterval(() => { if (active) void check(); }, 10_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [userId]);

  const close = () => { if (userId && bonusAt) localStorage.setItem(SEEN_KEY(userId), bonusAt); setBonusAt(null); };
  const until = endsAt ? new Date(endsAt).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' }) : '';

  return (
    <Dialog open={!!bonusAt} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent className="max-w-sm text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/15 text-success"><Gift className="h-7 w-7" /></div>
        <DialogHeader className="items-center text-center sm:text-center">
          <DialogTitle className="font-display text-xl">Acesso liberado!</DialogTitle>
          <DialogDescription>Sua conta 1win foi conectada. Seu acesso ao <b className="text-foreground">OperAI</b> está liberado.</DialogDescription>
        </DialogHeader>
        <Button onClick={close} className="w-full">Começar a usar</Button>
      </DialogContent>
    </Dialog>
  );
}
