import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { formatBRL, friendlyTableName } from '@/lib/automatoFormat';
import {
  canConfirmConsent, confirmConsentThenActivate, consentBetSummary, consentConfigRows, consentStrategyCards, type RealConsentSnapshot,
} from '@/lib/realConsent';

export async function recordRealConsent(hash: string) {
  const { error } = await supabase.rpc('record_iautobet_real_consent', { p_expected_hash: hash, p_user_agent: navigator.userAgent });
  if (error) return { ok: false, changed: error.message.includes('real_consent_config_changed') };
  return { ok: true };
}

export function RealConsentPanel({ busy, activating, onActivate, onCancel, demo = false }: {
  busy: boolean; activating: boolean; onActivate: () => Promise<void>; onCancel: () => void;
  /** Lead do funil: confirmação simples de demonstração (registra o aceite técnico, sem texto de dinheiro real). */
  demo?: boolean;
}) {
  const [snapshot, setSnapshot] = useState<RealConsentSnapshot | null>(null);
  const [loadError, setLoadError] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const load = async () => {
    setSnapshot(null); setLoadError(''); setAccepted(false);
    const { data, error: e } = await supabase.rpc('get_iautobet_real_consent_preview');
    if (e || !data) { setLoadError('Não foi possível carregar a configuração Real. Tente novamente.'); return; }
    setSnapshot(data as unknown as RealConsentSnapshot);
  };
  useEffect(() => { void load(); }, []);
  const confirm = async () => {
    if (!snapshot?.hash) return;
    setSaving(true); setError('');
    const result = await confirmConsentThenActivate({ hash: snapshot.hash, record: recordRealConsent, activate: onActivate });
    setSaving(false);
    if ('message' in result) { setError(result.message); void load(); }
  };
  const strategies = snapshot ? consentStrategyCards(snapshot) : [];
  // Lead do funil: confirmação enxuta de demonstração (sem o painel de dinheiro real).
  if (demo) return <div role="dialog" aria-label="Iniciar demonstração" className="mt-4 space-y-3 rounded-xl border border-primary/40 bg-primary/10 p-4">
    <p className="font-semibold">Iniciar demonstração</p>
    <p className="text-sm text-muted-foreground">O sistema vai operar automaticamente e mostrar os resultados em tempo real. É uma demonstração — sem dinheiro real.</p>
    {loadError && <p className="text-sm text-destructive">{loadError}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex gap-2">
      <Button disabled={!snapshot?.hash || busy || activating || saving} onClick={() => void confirm()}>{saving ? 'Iniciando…' : activating ? 'Preparando…' : 'Ligar demonstração'}</Button>
      <Button variant="outline" onClick={onCancel}>Cancelar</Button>
    </div>
  </div>;
  return <div role="dialog" aria-label="Confirmar apostas reais" className="mt-4 space-y-3 border border-warning/50 bg-warning/10 p-4">
    <p className="font-semibold">Atenção: operações com dinheiro real</p>
    <p className="text-sm">Confira abaixo a configuração que será utilizada ao ativar o sistema Real. O sistema poderá executar operações automáticas conforme essas regras. Operações com dinheiro real envolvem risco de perda.</p>
    <p className="text-sm">Se a criação automática de estratégias estiver ligada, a lista abaixo é só uma foto de agora: enquanto o Real estiver ligado, a IA continua analisando os resultados e pode criar, trocar ou excluir estratégias automáticas sozinha, buscando sempre os padrões com melhor desempenho — sem pedir um novo aceite a cada troca. O valor da aposta, gales e limites deste aceite continuam os mesmos até você alterá-los.</p>
    <DemoToRealChoice disabled={busy || activating || saving} onApplied={load} />
    <div className="border border-border bg-background/60 p-3 text-sm" aria-label="Configuração real que será ativada">
      <p className="font-semibold">Configuração real que será ativada</p>
      {loadError ? <p className="mt-1 text-destructive">{loadError}</p> : !snapshot ? <p className="mt-1 text-muted-foreground">Carregando…</p> : <>
        <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
          {consentConfigRows(snapshot.config).map((row) => <div key={row.label} className="contents"><dt className="text-muted-foreground">{row.label}</dt><dd className="font-semibold">{row.value}</dd></div>)}
          <dt className="col-span-2 mt-1 text-muted-foreground">Estratégias que vão operar agora ({strategies.length}) — a IA pode trocar isso automaticamente depois</dt>
          <dd className="col-span-2 min-w-0">{strategies.length ? <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2 [touch-action:pan-x_pan-y]">
            {strategies.map((s, i) => <div key={`${s.name}-${i}`} className="w-44 shrink-0 snap-start rounded-md border border-border bg-card p-2">
              <p className="truncate font-semibold" title={s.name}>{s.name}</p>
              <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{s.tables.length ? s.tables.map(friendlyTableName).join(', ') : 'Mesa não informada'}</p>
              {(() => { const b = consentBetSummary(s.bets, snapshot.config.stake); return b.lines.length ? <div className="mt-2 space-y-0.5 text-xs" data-testid="consent-bets">
                <ul className="max-h-24 space-y-0.5 overflow-y-auto">{b.lines.map((l, j) => <li key={j}><span className="text-muted-foreground">{l.type}</span> {l.numbers} · <b>{l.chips} {l.chips === 1 ? 'ficha' : 'fichas'}</b></li>)}</ul>
                <p className="border-t border-border pt-1">{b.chips} fichas × {formatBRL(b.chipValue)} = <b>{formatBRL(b.total)}</b> por entrada inicial</p>
              </div> : null; })()}
            </div>)}
          </div> : <p className="font-semibold">Nenhuma estratégia ativa</p>}</dd>
          <dt className="text-muted-foreground">Conta</dt><dd className="font-semibold">{snapshot.account?.provider ?? '1win'}{snapshot.account?.login_masked ? ` · ${snapshot.account.login_masked}` : ''}</dd>
          {snapshot.balance?.balance != null && <><dt className="text-muted-foreground">Saldo confirmado</dt><dd className="font-semibold">{formatBRL(Number(snapshot.balance.balance))}</dd></>}
        </dl>
        <p className="mt-2 text-xs text-muted-foreground">Para mudar, use a aba {snapshot.config.masaniello ? "Masaniello" : "Gestão"} antes de ligar.</p>
      </>}
    </div>
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={accepted} disabled={!snapshot} onChange={(e) => setAccepted(e.target.checked)} />Li, conferi a configuração acima e autorizo as operações com dinheiro real usando esta gestão (valor, gales e limites). Sei que, se a criação automática estiver ligada, a IA pode criar, trocar ou excluir estratégias automáticas por conta própria enquanto o Real estiver ligado.</label>
    <p className="text-xs text-muted-foreground">Este aceite será registrado na auditoria da sua conta com data, hora e a configuração utilizada.</p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex gap-2">
      <Button disabled={!canConfirmConsent(accepted, busy || activating || saving, snapshot)} onClick={() => void confirm()}>{saving ? 'Registrando aceite…' : activating ? 'Conferindo saldo…' : 'Confirmar e ligar'}</Button>
      <Button variant="outline" onClick={onCancel}>Cancelar</Button>
    </div>
  </div>;
}

type DemoToRealInfo = { demo_count: number; real_count: number; already_same: boolean };

function DemoToRealChoice({ disabled, onApplied }: { disabled: boolean; onApplied: () => Promise<void> | void }) {
  const [info, setInfo] = useState<DemoToRealInfo | null>(null);
  const [applying, setApplying] = useState(false);
  const [msg, setMsg] = useState('');
  const [autoByMode, setAutoByMode] = useState<{ demo: boolean; real: boolean } | null>(null);
  const refresh = async () => {
    const { data } = await supabase.rpc('iautobet_demo_to_real_setup', { p_apply: false });
    setInfo((data as unknown as DemoToRealInfo) ?? null);
    // Read-only: the copy never changes this per-mode switch, so show when it differs.
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data: rows, error } = await supabase.from('iautobet_bot_settings').select('mode, automatic_strategies_enabled').eq('user_id', auth.user.id);
      if (error) return;
      const read = (mode: string) => (rows ?? []).find((row) => row.mode === mode)?.automatic_strategies_enabled !== false;
      setAutoByMode({ demo: read('demo'), real: read('real') });
    } catch { setAutoByMode(null); }
  };
  useEffect(() => { void refresh(); }, []);
  if (!info || !info.demo_count) return null;
  if (info.already_same) return <p className="border border-success/40 bg-success/10 p-3 text-sm">✓ O Real vai usar as mesmas {info.demo_count} estratégias que você testou no Demo.</p>;
  const apply = async () => {
    setApplying(true); setMsg('');
    const { error } = await supabase.rpc('iautobet_demo_to_real_setup', { p_apply: true });
    setApplying(false);
    if (error) { setMsg('Não foi possível copiar agora. Tente novamente.'); return; }
    await refresh(); await onApplied();
  };
  return <div className="space-y-2 border border-primary/50 bg-primary/10 p-3 text-sm" aria-label="Usar estratégias do Demo no Real">
    <p className="font-semibold">Quer usar no Real as mesmas estratégias do Demo?</p>
    <p className="text-muted-foreground">Hoje o Demo tem <b className="text-foreground">{info.demo_count}</b> {info.demo_count === 1 ? 'estratégia' : 'estratégias'} e o Real tem <b className="text-foreground">{info.real_count}</b>. Eles são separados.</p>
    <ul className="list-disc space-y-0.5 pl-5 text-xs text-muted-foreground">
      <li><b className="text-foreground">Usar as do Demo:</b> o Real passa a jogar exatamente as estratégias, mesas e tipos de aposta do Demo. As outras do Real ficam guardadas, sem apostar.</li>
      <li><b className="text-foreground">Manter as do Real:</b> nada muda, segue como está abaixo.</li>
      <li>O valor da aposta, gales e limites continuam os do Real (aba Gestão).</li>
    </ul>
    {autoByMode && autoByMode.demo !== autoByMode.real && <p role="note" className="border border-warning/50 bg-warning/10 p-2 text-xs">Diferença: "Usar estratégias automáticas" está <b>{autoByMode.demo ? 'ligada' : 'desligada'}</b> no Demo e <b>{autoByMode.real ? 'ligada' : 'desligada'}</b> no Real. Copiar não muda essa opção nem liga o sistema; ajuste na aba Estratégias do Real se quiser.</p>}
    <p className="text-xs text-muted-foreground">Copiar não liga nenhuma estratégia nem o sistema Real.</p>
    {msg && <p role="alert" className="text-destructive">{msg}</p>}
    <div className="flex flex-wrap gap-2">
      <Button size="sm" disabled={disabled || applying} onClick={() => void apply()}>{applying ? 'Copiando…' : 'Usar as do Demo'}</Button>
      <Button size="sm" variant="outline" disabled={applying} onClick={() => setInfo(null)}>Manter as do Real</Button>
    </div>
  </div>;
}
