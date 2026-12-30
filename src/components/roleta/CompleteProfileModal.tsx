import { useState } from 'react';
import { Loader2, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const schema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome.').max(100, 'Nome muito longo.'),
  phone: z.string().transform((v) => v.replace(/\D/g, '')).refine((v) => v.length === 10 || v.length === 11, 'Informe um telefone válido com DDD.'),
});
const formatPhone = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

// Obrigatório: contas sem nome/telefone (ex.: criadas pelo login 1win) precisam completar o cadastro.
export function CompleteProfileModal({ userId, email, onDone }: { userId: string; email: string | null; onDone: () => void }) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const parsed = schema.safeParse({ name, phone });
    if (!parsed.success) { toast.error(parsed.error.issues[0]?.message ?? 'Confira seus dados.'); return; }
    setBusy(true);
    const { error } = await supabase.from('autoroleta_profiles').upsert(
      { user_id: userId, name: parsed.data.name, phone: parsed.data.phone, email: email?.toLowerCase() || null },
      { onConflict: 'user_id' },
    );
    if (!error) await supabase.auth.updateUser({ data: { name: parsed.data.name, phone: parsed.data.phone } });
    setBusy(false);
    if (error) { toast.error(error.code === '23505' ? 'Este telefone já está vinculado a outra conta.' : 'Não foi possível salvar. Tente novamente.'); return; }
    toast.success('Cadastro completo!');
    onDone();
  };

  return (
    <Dialog open>
      <DialogContent className="roleta-theme max-w-sm bg-card text-foreground [&>button]:hidden"
        onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()} onEscapeKeyDown={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display"><UserRound className="h-5 w-5 text-primary" />Complete seu cadastro</DialogTitle>
          <DialogDescription>Informe seu nome e telefone para continuar usando a OperAI.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div className="space-y-1.5"><Label htmlFor="cp-name">Nome</Label><Input id="cp-name" autoComplete="name" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" /></div>
          <div className="space-y-1.5"><Label htmlFor="cp-phone">Telefone</Label><Input id="cp-phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} placeholder="(11) 99999-9999" /></div>
          <Button type="submit" className="w-full" disabled={busy}>{busy && <Loader2 className="animate-spin" />}Salvar e continuar</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
