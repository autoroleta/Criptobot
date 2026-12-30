import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { Loader2 } from 'lucide-react';

type Log = { id: string; target_email: string; reason: string; created_at: string };
const ERR: Record<string, string> = {
  invalid_email: 'E-mail inválido.', reason_required: 'Informe o motivo do acesso.',
  user_not_found: 'Conta não encontrada.', self: 'Esta já é a sua conta.', forbidden: 'Apenas admin.',
};

export function AdminImpersonate() {
  const { toast } = useToast();
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [logs, setLogs] = useState<Log[]>([]);

  useEffect(() => {
    supabase.from('operai_admin_impersonations').select('id,target_email,reason,created_at')
      .order('created_at', { ascending: false }).limit(20).then(({ data }) => setLogs((data as Log[]) ?? []));
  }, []);

  const [link, setLink] = useState<string | null>(null);
  const enter = async () => {
    const target = email.trim().toLowerCase();
    setBusy(true); setLink(null);
    const { data, error } = await supabase.functions.invoke('admin-impersonate', { body: { email: target, reason, redirect_to: /lovableproject\.com|id-preview--|localhost/.test(window.location.host) ? 'https://operai.lat/' : window.location.origin + '/' } });
    let c = (data as { error?: string })?.error;
    if (error || !data?.action_link) {
      try { c = c ?? (await (error as { context?: Response })?.context?.json())?.error; } catch { /* noop */ }
      setBusy(false);
      toast({ title: 'Não foi possível gerar o acesso', description: ERR[c ?? ''] ?? 'Tente novamente.', variant: 'destructive' });
      return;
    }
    setBusy(false); setLink(data.action_link);
    try { await navigator.clipboard.writeText(data.action_link); toast({ title: 'Link copiado', description: 'Cole numa janela anônima.' }); } catch { /* noop */ }
  };

  return <div className="max-w-xl space-y-4 rounded-xl border border-border bg-card p-5">
    <p className="font-semibold">Acessar conta de cliente (suporte)</p>
    <Input placeholder="E-mail do cliente" value={email} onChange={(e) => setEmail(e.target.value)} />
    <Input placeholder="Motivo (ex: analisar configuração do Real)" value={reason} onChange={(e) => setReason(e.target.value)} />
    <Button disabled={busy || !email.trim() || reason.trim().length < 5} onClick={enter}>
      {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Gerar acesso
    </Button>
    {link && <div className="space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm">
      <p className="font-semibold">Acesso pronto (vale uma vez, por pouco tempo)</p>
      <p className="text-xs text-muted-foreground">Abra numa <strong>janela anônima</strong> (Ctrl+Shift+N) ou em outro navegador. Assim o painel admin continua aberto aqui. Se abrir nesta mesma janela, você sai do admin.</p>
      <div className="flex gap-2">
        <Input readOnly value={link} onFocus={(e) => e.target.select()} />
        <Button variant="outline" onClick={() => navigator.clipboard.writeText(link).then(() => toast({ title: 'Link copiado' }))}>Copiar</Button>
      </div>
    </div>}
    <p className="text-xs text-muted-foreground">Só admins conseguem usar. Cada acesso fica registrado.</p>
    {logs.length > 0 && <div className="space-y-1 border-t border-border pt-3 text-xs">
      <p className="font-semibold">Últimos acessos</p>
      {logs.map((l) => <p key={l.id} className="text-muted-foreground">
        {new Date(l.created_at).toLocaleString('pt-BR')} — {l.target_email} — {l.reason}</p>)}
    </div>}
  </div>;
}
