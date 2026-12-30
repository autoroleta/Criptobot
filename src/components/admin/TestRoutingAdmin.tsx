import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

type Env = 'production' | 'test';
const EMAIL = 'datacompy71@gmail.com';

export function TestRoutingAdmin() {
  const { toast } = useToast();
  const [env, setEnv] = useState<Env | null>(null);
  const [pending, setPending] = useState<Env | null>(null);
  const [saving, setSaving] = useState(false);
  const [entering, setEntering] = useState(false);

  const enterAs = async () => {
    if (!window.confirm(`Entrar no OperAI como ${EMAIL}? Você sairá da conta de admin.`)) return;
    setEntering(true);
    const { data, error } = await supabase.functions.invoke('admin-impersonate-test', { body: {} });
    if (error || !data?.token_hash) {
      setEntering(false);
      toast({ title: 'Não foi possível entrar', description: error?.message ?? 'Tente novamente.', variant: 'destructive' });
      return;
    }
    await supabase.auth.signOut();
    const { error: vErr } = await supabase.auth.verifyOtp({ token_hash: data.token_hash, type: 'magiclink' });
    if (vErr) { setEntering(false); toast({ title: 'Não foi possível entrar', description: vErr.message, variant: 'destructive' }); return; }
    window.location.href = '/';
  };

  useEffect(() => {
    supabase.from('operai_test_routing').select('environment').eq('email', EMAIL).maybeSingle()
      .then(({ data }) => setEnv(((data?.environment as Env) ?? 'production')));
  }, []);

  const confirm = async () => {
    if (!pending) return;
    setSaving(true);
    const { error } = await supabase.rpc('admin_set_test_routing', { p_environment: pending });
    setSaving(false);
    if (error) { toast({ title: 'Não foi possível alterar', description: error.message, variant: 'destructive' }); }
    else { setEnv(pending); toast({ title: pending === 'test' ? 'Destino: Teste (:17037)' : 'Destino: Produção (:7037)' }); }
    setPending(null);
  };

  if (!env) return <Loader2 className="h-5 w-5 animate-spin" />;
  return <div className="max-w-xl space-y-4 rounded-xl border border-border bg-card p-5">
    <p className="font-semibold">Destino da conta de teste</p>
    <div className="space-y-1 text-sm">
      <p><span className="text-muted-foreground">Conta:</span> <code>{EMAIL}</code></p>
      <p><span className="text-muted-foreground">Destino atual:</span> <strong>{env === 'test' ? 'Teste (betsvc source-next :17037)' : 'Produção (betsvc :7037)'}</strong></p>
    </div>
    <div className="inline-flex rounded-full bg-muted p-1">
      {(['production', 'test'] as Env[]).map((v) => <Button key={v} size="sm" variant={env === v ? 'default' : 'ghost'} className="rounded-full" disabled={saving}
        onClick={() => env !== v && setPending(v)}>{v === 'production' ? 'Produção' : 'Teste'}</Button>)}
    </div>
    <p className="text-xs text-muted-foreground">Afeta somente esta conta. Todos os outros usuários continuam na produção.</p>
    <div className="space-y-2 border-t border-border pt-4">
      <Button variant="outline" disabled={entering} onClick={enterAs}>
        {entering && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Entrar como {EMAIL}
      </Button>
      <p className="text-xs text-muted-foreground">Você sai da conta de admin neste navegador e entra no OperAI com a conta de teste. Para voltar ao admin, saia e entre de novo com sua conta.</p>
    </div>
    <AlertDialog open={!!pending} onOpenChange={(o) => !o && setPending(null)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Confirmar destino</AlertDialogTitle>
          <AlertDialogDescription>{pending === 'test' ? `Deseja alterar o destino das entradas da conta ${EMAIL} para TESTE?` : `Deseja voltar a conta ${EMAIL} para PRODUÇÃO?`}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={confirm}>Confirmar</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </div>;
}
