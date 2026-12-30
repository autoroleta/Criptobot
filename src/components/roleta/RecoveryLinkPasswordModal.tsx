import { PasswordInput } from '@/components/ui/password-input';
import { useEffect, useState } from 'react';
import { KeyRound, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

// Abre quando a pessoa chega pelo link de recuperação de senha do e-mail.
// Só libera o acesso depois que a nova senha é salva; fechar encerra a sessão.
export function RecoveryLinkPasswordModal() {
  const [open, setOpen] = useState(() => /type=recovery/.test(window.location.hash + window.location.search));
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setOpen(true);
    });
    return () => subscription.unsubscribe();
  }, []);

  const reset = () => { setPassword(''); setConfirm(''); window.history.replaceState(null, '', window.location.pathname); };

  const cancel = async () => {
    setBusy(true);
    await supabase.auth.signOut();
    setBusy(false);
    setOpen(false);
    reset();
    toast('Senha não alterada. Entre novamente quando quiser.');
    window.location.assign('/autoroleta?login=1');
  };

  const save = async () => {
    if (password.length < 6) { toast.error('A nova senha precisa ter pelo menos 6 caracteres.'); return; }
    if (password !== confirm) { toast.error('As senhas não conferem. Digite a mesma senha nos dois campos.'); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { toast.error('Link expirado ou inválido. Peça um novo em "Esqueci minha senha".'); return; }
    toast.success('Senha trocada. Você já está dentro!');
    setOpen(false);
    reset();
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v && !busy) void cancel(); }}>
      <DialogContent
        className="roleta-theme max-w-sm bg-card text-foreground"
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-display"><KeyRound className="h-5 w-5 text-primary" />Crie sua nova senha</DialogTitle>
          <DialogDescription>Digite a nova senha duas vezes para confirmar.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void save(); }}>
          <div className="space-y-1.5"><Label htmlFor="recovery-new-password">Nova senha</Label><PasswordInput id="recovery-new-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo de 6 caracteres" /></div>
          <div className="space-y-1.5"><Label htmlFor="recovery-confirm-password">Confirme a nova senha</Label><PasswordInput id="recovery-confirm-password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repita a senha" />
            {confirm && password !== confirm && <p className="text-xs text-destructive">As senhas não conferem.</p>}
          </div>
          <Button type="submit" className="w-full" disabled={busy || !password || password !== confirm}>{busy && <Loader2 className="animate-spin" />}Salvar nova senha</Button>
          <Button type="button" variant="ghost" className="w-full" disabled={busy} onClick={() => void cancel()}>Cancelar</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
