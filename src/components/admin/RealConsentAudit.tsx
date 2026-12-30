import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { formatBRL } from '@/lib/automatoFormat';
import { consentStrategyLines, type RealConsentConfig, type RealConsentSnapshot } from '@/lib/realConsent';

type Row = {
  id: string; accepted_at: string; consent_version: string; snapshot_hash: string;
  config_snapshot: RealConsentConfig; strategies_snapshot: RealConsentSnapshot['strategies']; account_snapshot: RealConsentSnapshot['account'];
  balance_snapshot: RealConsentSnapshot['balance']; user_agent: string | null;
};

export function RealConsentAudit({ userId }: { userId: string }) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    void supabase.from('iautobet_real_consents').select('id, accepted_at, consent_version, snapshot_hash, config_snapshot, strategies_snapshot, account_snapshot, balance_snapshot, user_agent')
      .eq('user_id', userId).order('accepted_at', { ascending: false }).limit(20)
      .then(({ data }) => setRows((data ?? []) as unknown as Row[]));
  }, [userId]);
  return <section className="mt-5 space-y-2" aria-label="Aceites do Sistema Real">
    <h3 className="text-sm font-semibold">Aceites do Sistema Real</h3>
    {rows == null ? <p className="text-xs text-muted-foreground">Carregando…</p> : rows.length === 0 ? <p className="text-xs text-muted-foreground">Nenhum aceite registrado.</p> : rows.map((r) => {
      const c = r.config_snapshot ?? {};
      const recovery = c.management_mode === 'real_loss_recovery';
      const strategies = consentStrategyLines({ config: c, strategies: r.strategies_snapshot });
      return <div key={r.id} className="rounded-md border border-border p-3 text-xs">
        <p className="font-semibold">Aceite do Sistema Real · {new Date(r.accepted_at).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' })}</p>
        <p className="mt-1 text-muted-foreground">
          {recovery ? 'Recuperação por Prejuízo Real' : 'Multiplicador Fixo'} · Ficha {formatBRL(Number(c.stake ?? 0))} · Gales {c.gale_count ?? 0} · Ciclos {c.cycle_count ?? 0}
          {recovery ? ` · Meta ${formatBRL(Number(c.recovery_target_profit ?? 0))}` : ''} · Stop Win {Number(c.stop_win ?? 0) > 0 ? formatBRL(Number(c.stop_win)) : 'Desligado'} · Stop Loss {Number(c.stop_loss ?? 0) > 0 ? formatBRL(Number(c.stop_loss)) : 'Desligado'} · Zero {c.zero_protection ? 'Ligada' : 'Desligada'}
        </p>
        <p className="mt-1">Estratégias/mesas: {strategies.length ? strategies.join(' · ') : 'Nenhuma'}</p>
        <p className="mt-1 text-muted-foreground">Casa: {r.account_snapshot?.provider ?? '—'} · Aviso: {r.consent_version}</p>
        <button type="button" className="mt-1 text-primary underline" onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? 'Ocultar snapshot' : 'Ver snapshot completo'}</button>
        {open === r.id && <pre className="mt-2 max-h-64 overflow-auto rounded bg-muted p-2 text-[11px]">{JSON.stringify({ config: r.config_snapshot, strategies: r.strategies_snapshot, account: r.account_snapshot, balance: r.balance_snapshot, user_agent: r.user_agent, hash: r.snapshot_hash }, null, 2)}</pre>}
      </div>;
    })}
  </section>;
}
