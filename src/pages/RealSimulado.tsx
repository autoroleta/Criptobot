import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { ExtensionSettings } from '@/components/roleta/ExtensionSettings';

type Mode = { enabled: boolean; start_balance?: number; balance?: number; enabled_at?: string | null };
const ERRORS: Record<string, string> = {
  forbidden: 'Esta conta não pode usar este modo.', real_bot_on: 'Desligue o sistema Real antes.',
  open_real_bet: 'Há uma entrada Real em andamento. Aguarde terminar.', balance_unconfirmed: 'Não foi possível ler o saldo real da 1win agora.',
  auth_required: 'Entre na sua conta primeiro.', routing_not_deployed: 'Ainda não liberado: falta implantar a rota no servidor.',
  open_simulated_bet: 'Há uma aposta simulada aguardando resultado. Tente de novo em instantes.', sim_off: 'Ligue o modo simulado antes.', no_real_session: 'Ainda não há sessão Real para reiniciar.',
};

/** Controle privado do modo Real Simulado (só a conta autorizada; o servidor confere). */
export default function RealSimulado() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [showExtension, setShowExtension] = useState(false);
  const call = async (action: 'status' | 'enable' | 'disable' | 'reset_session') => {
    setBusy(true); setMsg(''); setDone('');
    const { data, error } = await supabase.functions.invoke('iautobet-sim-real-mode', { body: { action } });
    let code = data?.error as string | undefined;
    if (error && 'context' in error) { try { code = (await (error as { context: Response }).context.json())?.error; } catch { /* ignore */ } }
    setBusy(false);
    if (code || error) {
      setMsg(ERRORS[code ?? ''] ?? 'Não foi possível concluir.');
      return;
    }
    if (action === 'reset_session') { setDone('Sessão reiniciada. O resultado e as contagens recomeçam do zero.'); return; }
    if (action === 'status') { setMode(data.mode); setShowExtension(!!data.extension); } else call('status');
  };
  useEffect(() => { call('status'); }, []);
  return <div className="min-h-[100dvh] flex items-center justify-center bg-background p-4">
    <div className="w-full max-w-lg space-y-4 rounded-lg border border-border p-5">
      <h1 className="text-lg font-semibold">Modo Real Simulado</h1>
      <p className="text-sm text-muted-foreground">Nenhuma aposta é enviada à 1win. Resultados vêm do número real da mesa. Só a Roleta; o Crash Real fica bloqueado.</p>
      {mode && <div className="text-sm space-y-1">
        <div>Status: <b>{mode.enabled ? 'Ligado' : 'Desligado'}</b></div>
        {mode.enabled && <><div>Saldo inicial: R$ {Number(mode.start_balance).toFixed(2)}</div><div>Saldo simulado: R$ {Number(mode.balance).toFixed(2)}</div></>}
      </div>}
      {msg && <p className="text-sm text-destructive">{msg}</p>}
      <Button className="w-full" disabled={busy || !mode} onClick={() => call(mode?.enabled ? 'disable' : 'enable')}>
        {mode?.enabled ? 'Desligar modo simulado' : 'Ligar modo simulado'}
      </Button>
      {mode?.enabled && <Button variant="outline" className="w-full" disabled={busy} onClick={() => { if (window.confirm('Reiniciar o resultado da sessão? A banca e o histórico de operações não mudam; Stop Win e Stop Loss passam a contar a partir da banca atual.')) call('reset_session'); }}>Reiniciar sessão</Button>}
      {done && <p role="status" className="text-sm text-success">{done}</p>}
      {mode && showExtension && <div className="border-t border-border pt-4">
        <ExtensionSettings key={String(mode.enabled)} />
      </div>}
    </div>
  </div>;
}
