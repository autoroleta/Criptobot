import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, ClipboardCheck, Pencil, CircleDollarSign, Layers3, Loader2, Repeat, RotateCcw, Save, ShieldCheck, WalletCards, Info } from 'lucide-react';
import type { AutomatoConfig } from '@/hooks/useAutomato';
import { buildManagementPreview, effectiveZeroStake } from '@/lib/autoRoletaManagement';
import { formatBRL } from '@/lib/automatoFormat';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import type { AutoRoletaBotSession } from '@/lib/autoRoletaBotSession';
import { botSessionLimits } from '@/lib/autoRoletaBotSession';

type Props = {
  config: AutomatoConfig;
  balance: number | null;
  mode: 'demo' | 'real';
  scope: 'global' | 'individual';
  strategyName?: string | null;
  mainUnits?: number;
  betChoices?: string[];
  disabled?: boolean;
  saving?: boolean;
  botSession?: AutoRoletaBotSession | null;
  globalStopWin?: number;
  globalStopLoss?: number;
  onChange: <K extends keyof AutomatoConfig>(key: K, value: AutomatoConfig[K]) => void;
  onSave: () => void;
  opportunity?: React.ReactNode;
};

function NumericField({ label, value, min = 0, max = 100000, step = 1, disabled, onChange }: { label: string; value: number; min?: number; max?: number; step?: number; disabled?: boolean; onChange: (value: number) => void }) {
  const shown = Number.isFinite(value) ? value : min;
  const [text, setText] = useState<string | null>(null);
  const clamp = (n: number) => Math.min(max, Math.max(min, n));
  const parse = (s: string) => Number(s.replace(',', '.'));
  const commit = () => {
    if (text == null) return;
    const n = parse(text);
    onChange(text.trim() === '' || !Number.isFinite(n) ? clamp(shown) : clamp(n));
    setText(null);
  };
  return <div className="space-y-1.5"><Label className="text-xs text-muted-foreground">{label}</Label><Input type="text" inputMode="decimal" disabled={disabled} value={text ?? String(shown).replace('.', ',')}
    onFocus={(e) => { setText(String(shown).replace('.', ',')); e.currentTarget.select(); }}
    onChange={(event) => { const s = event.target.value.replace(/[^0-9.,]/g, ''); setText(s); const n = parse(s); if (s.trim() !== '' && Number.isFinite(n) && n >= min && n <= max) onChange(n); }}
    onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
    className="font-mono tabular-nums" /></div>;
}

export function AutoRoletaManagement({ config, balance, mode, scope, strategyName, mainUnits = 1, betChoices, disabled = false, saving = false, botSession, globalStopWin, globalStopLoss, onChange, onSave, opportunity }: Props) {
  // 1win live roulette refuses bet spots below R$ 0,50 (server blocks them too).
  const belowRealMin = mode === 'real' && !(Number(config.stake) >= 0.5);
  const preview = useMemo(() => buildManagementPreview(config, mainUnits, betChoices), [config, mainUnits, betChoices]);
  const [reviewOpen, setReviewOpen] = useState(false);
  const zeroStake = effectiveZeroStake(config);
  const balanceShare = balance && balance > 0 ? (preview.projectedExposure / balance) * 100 : null;
  const stopUnit = config.stop_limit_unit === 'percent' ? 'percent' : 'value';
  const pctBase = botSession?.enabled && botSession.startingBalance != null ? botSession.startingBalance : balance != null && balance > 0 ? balance : null;
  const toAmount = (v: number) => stopUnit === 'percent' ? (pctBase == null ? 0 : Math.round(pctBase * v) / 100) : v;
  const effectiveStopWin = toAmount(config.stop_win);
  const effectiveStopLoss = toAmount(config.stop_loss);
  void globalStopWin; void globalStopLoss;
  const sessionLimits = botSessionLimits(botSession ?? null, effectiveStopWin, effectiveStopLoss, balance);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const lastGales = useRef(config.gale_count > 0 ? config.gale_count : 1);
  const lastCycles = useRef(config.cycle_count > 0 ? config.cycle_count : 1);
  if (config.gale_count > 0) lastGales.current = config.gale_count;
  if (config.cycle_count > 0) lastCycles.current = config.cycle_count;
  const recoveryOn = config.management_mode === 'real_loss_recovery';
  const galesOn = config.gale_count > 0;
  const cyclesOn = config.cycle_count > 0;
  const fmtX = (v: number) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}x`;
  const stopScope = `o Bot inteiro no modo ${mode === 'demo' ? 'Demo' : 'Real'}, independentemente da estratégia`;
  const directLimitsSet = (config.direct_rounds ?? 0) > 0 || (config.direct_stop_wins ?? 0) > 0 || (config.direct_stop_losses ?? 0) > 0;
  const directSummary = !config.direct_enabled ? 'Desativada' : !directLimitsSet ? 'Sem limite definido' : [
    (config.direct_rounds ?? 0) > 0 ? `${config.direct_rounds} rodadas` : null,
    (config.direct_stop_wins ?? 0) > 0 ? `${config.direct_stop_wins} wins` : null,
    (config.direct_stop_losses ?? 0) > 0 ? `${config.direct_stop_losses} losses` : null,
    config.direct_continue_on_strategic_win_negative_pnl ? 'continua após WIN com P&L negativo' : null,
  ].filter(Boolean).join(' · ');

  const sharePct = balanceShare == null ? null : balanceShare.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  const riskPos = balanceShare == null ? null : Math.min(100, Math.max(0, (balanceShare / 30) * 100));
  const pctTxt = (v: number) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
  const stopWinLabel = config.stop_win <= 0 ? 'Desativado' : stopUnit === 'percent' ? `+${pctTxt(config.stop_win)}${effectiveStopWin > 0 ? ` (${formatBRL(effectiveStopWin)})` : ''}` : `+${formatBRL(effectiveStopWin)}`;
  const stopLossLabel = config.stop_loss <= 0 ? 'Desativado' : stopUnit === 'percent' ? `−${pctTxt(config.stop_loss)}${effectiveStopLoss > 0 ? ` (${formatBRL(effectiveStopLoss)})` : ''}` : `−${formatBRL(effectiveStopLoss)}`;
  const card = 'rounded-[var(--radius-card)] bg-surface p-5 sm:p-6';
  const item = 'rounded-[var(--radius-card)] border-0 bg-surface px-5 sm:px-6';
  const sectionTitle = (title: string, desc?: string) => <div className="mb-4"><h2 className="font-display text-xl font-semibold tracking-tight">{title}</h2>{desc && <p className="mt-1 text-sm text-muted-foreground">{desc}</p>}</div>;

  return <div className="space-y-10 font-sans">
    <section>
      {sectionTitle('Visão patrimonial')}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className={card}><p className="flex items-center gap-2 text-xs text-muted-foreground"><WalletCards className="h-4 w-4" />{mode === 'demo' ? 'Banca atual' : 'Banca atual (1win)'}</p><p className="mt-3 truncate font-display text-3xl font-semibold tabular-nums tracking-tight">{balance == null ? 'Não informado' : formatBRL(balance)}</p></div>
        <div className={card}><p className="text-xs text-muted-foreground">Ficha principal</p><p className="mt-3 truncate font-display text-3xl font-semibold tabular-nums tracking-tight">{formatBRL(config.stake)}</p></div>
        <div className={card}><p className="text-xs text-muted-foreground">Limites da sessão</p><dl className="mt-3 space-y-1.5 text-sm"><div className="flex justify-between gap-2"><dt className="text-muted-foreground">Stop Win</dt><dd className={cn('font-semibold tabular-nums', effectiveStopWin > 0 ? 'text-success/90' : 'text-muted-foreground')}>{stopWinLabel}</dd></div><div className="flex justify-between gap-2"><dt className="text-muted-foreground">Stop Loss</dt><dd className={cn('font-semibold tabular-nums', effectiveStopLoss > 0 ? 'text-destructive/90' : 'text-muted-foreground')}>{stopLossLabel}</dd></div></dl></div>
        <div className={card}><p className="flex items-center gap-2 text-xs text-muted-foreground"><CircleDollarSign className="h-4 w-4" />Exposição máxima projetada</p><p className="mt-3 truncate font-display text-3xl font-semibold tabular-nums tracking-tight text-warning/90">{formatBRL(preview.projectedExposure)}</p><p className="mt-1 text-xs text-muted-foreground">{mainUnits} {mainUnits === 1 ? 'unidade principal' : 'unidades principais'}</p></div>
      </div>
    </section>

    <section>
      {sectionTitle('Perfil de risco')}
      <div className={card}>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-5">
          <div><dt className="text-xs text-muted-foreground">Banca atual</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{balance == null ? '—' : formatBRL(balance)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Exposição máxima</dt><dd className="mt-1 text-lg font-semibold tabular-nums text-warning/90">{formatBRL(preview.projectedExposure)}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Percentual da banca</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{sharePct == null ? '—' : `${sharePct}%`}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Stop Win</dt><dd className={cn('mt-1 text-lg font-semibold tabular-nums', effectiveStopWin > 0 ? 'text-success/90' : 'text-muted-foreground')}>{stopWinLabel}</dd></div>
          <div><dt className="text-xs text-muted-foreground">Stop Loss</dt><dd className={cn('mt-1 text-lg font-semibold tabular-nums', effectiveStopLoss > 0 ? 'text-destructive/90' : 'text-muted-foreground')}>{stopLossLabel}</dd></div>
        </dl>
        <div className="mt-6 border-t border-border/40 pt-5">
          <p className="text-xs text-muted-foreground">Exposição relativa</p>
          {riskPos == null ? <p className="mt-2 text-sm text-muted-foreground">{mode === 'real' ? 'Sem saldo Real recebido para calcular.' : 'Saldo indisponível para calcular.'}</p> : <>
            <p className="mt-1 text-sm">Exposição atual: <strong className="tabular-nums">{sharePct}% da banca</strong></p>
            <div className="relative mt-4 h-1.5 rounded-full bg-gradient-to-r from-success/40 via-warning/40 to-destructive/40"><span className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background bg-foreground" style={{ left: `${riskPos}%` }} aria-hidden="true" /></div>
            <div className="mt-2 flex justify-between text-[11px] text-muted-foreground"><span>Baixo</span><span>Moderado</span><span>Alto</span></div>
          </>}
        </div>
      </div>
    </section>

    {disabled && <Alert className="border-warning/40 bg-warning/10"><AlertTriangle className="h-4 w-4 text-warning" /><AlertDescription>O Bot está ligado ou esta estratégia segue a gestão global. Desligue o Bot ou mude a opção para editar.</AlertDescription></Alert>}

    <fieldset disabled={disabled} className="space-y-10 disabled:opacity-70">
      <section>
        {sectionTitle('Limites da sessão', 'Defina os limites financeiros que controlam a operação.')}
        <div className={cn(card, 'grid gap-6 md:grid-cols-3')}>
          <div className="space-y-2"><NumericField label="Ficha principal" value={config.stake} min={0.1} step={0.1} onChange={(value) => onChange('stake', value)} /><p className="text-xs text-muted-foreground">Valor base utilizado nas entradas.</p>{belowRealMin && <p role="alert" className="text-xs font-medium text-destructive">A 1win só aceita apostas a partir de R$ 0,50. Aumente a ficha para salvar.</p>}</div>
          <div className="space-y-3 md:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2"><Label className="text-xs text-muted-foreground">{scope === 'global' ? 'Stop Win / Stop Loss da sessão' : 'Stop Win / Stop Loss desta estratégia'}</Label>
              <div className="inline-flex rounded-md border border-border/60 p-0.5" role="group" aria-label="Unidade dos limites">
                {(['value', 'percent'] as const).map((unit) => <Button key={unit} type="button" size="sm" variant="ghost" className={cn('h-7 px-3 text-xs', stopUnit === unit && 'bg-primary/15 text-primary')} onClick={() => onChange('stop_limit_unit', unit)}>{unit === 'value' ? 'R$' : '% da banca'}</Button>)}
              </div></div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2"><NumericField label={stopUnit === 'percent' ? 'Stop Win (%)' : 'Stop Win (R$)'} value={config.stop_win} max={stopUnit === 'percent' ? 1000 : 1000000} step={stopUnit === 'percent' ? 0.5 : 1} onChange={(value) => onChange('stop_win', value)} />{stopUnit === 'percent' && config.stop_win > 0 && <p className="text-xs text-success/90 tabular-nums">{pctBase == null ? 'Calculado sobre a banca ao ligar' : `≈ +${formatBRL(Math.round(pctBase * config.stop_win) / 100)} sobre ${formatBRL(pctBase)}`}</p>}</div>
              <div className="space-y-2"><NumericField label={stopUnit === 'percent' ? 'Stop Loss (%)' : 'Stop Loss (R$)'} value={config.stop_loss} max={stopUnit === 'percent' ? 100 : 1000000} step={stopUnit === 'percent' ? 0.5 : 1} onChange={(value) => onChange('stop_loss', value)} />{stopUnit === 'percent' && config.stop_loss > 0 && <p className="text-xs text-destructive/90 tabular-nums">{pctBase == null ? 'Calculado sobre a banca ao ligar' : `≈ −${formatBRL(Math.round(pctBase * config.stop_loss) / 100)} sobre ${formatBRL(pctBase)}`}</p>}</div>
            </div>
            <p className="text-xs text-muted-foreground">{scope === 'global'
              ? (stopUnit === 'percent' ? 'O percentual é calculado sobre a banca no momento em que o sistema é ligado e desliga o Bot inteiro ao ser atingido. Use 0 para desativar.' : 'O sistema encerra a sessão ao atingir estes limites. Use 0 para desativar.')
              : (stopUnit === 'percent' ? 'O percentual é calculado sobre a banca no momento em que esta estratégia (ou o Bot) é ligada. Ao atingir, somente esta estratégia é pausada. Os limites globais continuam valendo.' : 'Ao atingir o resultado desta estratégia, somente ela é pausada. Os limites globais continuam valendo. Use 0 para desativar.')}</p>
          </div>
          {scope === 'global' && <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border/40 pt-4 text-sm md:col-span-3">
            <span className="flex items-center gap-1.5 text-muted-foreground">{sessionLimits.preview ? 'Base da próxima sessão' : 'Base da sessão'}<span title="A banca existente no momento em que o sistema é ligado é utilizada como referência para os limites da sessão." aria-label="A banca existente no momento em que o sistema é ligado é utilizada como referência para os limites da sessão." className="cursor-help"><Info className="h-3.5 w-3.5" /></span><strong className="text-foreground tabular-nums">{sessionLimits.base == null ? 'Capturada ao ligar' : formatBRL(sessionLimits.base)}</strong></span>
            {sessionLimits.base != null && <><span className="text-muted-foreground">Meta <strong className="text-success/90 tabular-nums">{sessionLimits.winTarget == null ? 'Desativada' : formatBRL(sessionLimits.winTarget)}</strong></span><span className="text-muted-foreground">Piso <strong className="text-destructive/90 tabular-nums">{sessionLimits.lossFloor == null ? 'Desativado' : formatBRL(sessionLimits.lossFloor)}</strong></span></>}
          </div>}
        </div>
      </section>

      <section>
        {sectionTitle('Controles operacionais')}
        <Accordion type="multiple" className="space-y-3">
          <AccordionItem value="attempts" className={item}><AccordionTrigger className="py-5 hover:no-underline"><span className="flex min-w-0 items-center gap-3 text-left"><Layers3 className="h-4 w-4 shrink-0 text-primary" /><span><span className="block font-semibold">Tentativas (Gales)</span><span className="mt-0.5 block text-xs font-normal text-muted-foreground">{galesOn ? `${config.gale_count} gales · aumento ${fmtX(config.gale_multiplier)}` : 'Desativados'}</span></span></span></AccordionTrigger><AccordionContent><div className="mb-4 flex items-center justify-between gap-3 rounded-md bg-background/45 p-3"><div><p className="text-sm font-semibold">Usar gales</p><p className="mt-1 text-xs text-muted-foreground">Desligado: o Bot faz só a entrada, sem repetir após perder.</p></div><Switch checked={galesOn} onCheckedChange={(on) => onChange('gale_count', on ? lastGales.current : 0)} aria-label="Ativar gales" /></div>{galesOn && <div className="grid gap-4 sm:grid-cols-2"><NumericField label="Quantidade de gales (até 50)" value={config.gale_count} min={1} max={50} onChange={(value) => onChange('gale_count', Math.floor(value))} /><NumericField label="Multiplicador do gale (ex.: 1,27)" disabled={recoveryOn && !!config.recovery_auto_multiplier} value={config.gale_multiplier} min={1} max={20} step={0.01} onChange={(value) => onChange('gale_multiplier', value)} /></div>}{recoveryOn && config.recovery_auto_multiplier && <p className="mt-2 text-xs text-muted-foreground">Com "Calcular multiplicador automático" ativo (em Recuperação por Prejuízo Real), este multiplicador é ignorado: o sistema calcula o valor certo a partir do payout de cada aposta.</p>}</AccordionContent></AccordionItem>
        <AccordionItem value="cycles" className={item}><AccordionTrigger className="py-5 hover:no-underline"><span className="flex min-w-0 items-center gap-3 text-left"><RotateCcw className="h-4 w-4 shrink-0 text-primary" /><span><span className="block font-semibold">Ciclos</span><span className="mt-0.5 block text-xs font-normal text-muted-foreground">{cyclesOn ? `${config.cycle_count} ciclos · aumento ${fmtX(config.cycle_multiplier)} · ${config.cycle_scope === 'global' ? 'Global' : 'Por estratégia'}` : 'Desativados'}</span></span></span></AccordionTrigger><AccordionContent><div className="mb-4 flex items-center justify-between gap-3 rounded-md bg-background/45 p-3"><div><p className="text-sm font-semibold">Usar ciclos</p><p className="mt-1 text-xs text-muted-foreground">Desligado: depois de perder tudo, a próxima entrada volta à ficha inicial.</p></div><Switch checked={cyclesOn} onCheckedChange={(on) => onChange('cycle_count', on ? lastCycles.current : 0)} aria-label="Ativar ciclos" /></div>{cyclesOn && <div className="space-y-4"><div><Label>Continuidade do recomeço</Label><div className="mt-2 grid gap-2 sm:grid-cols-2"><Button type="button" variant="outline" className={cn('h-auto min-h-20 justify-start whitespace-normal p-3 text-left', config.cycle_scope !== 'global' && 'border-primary bg-primary/10 text-primary')} onClick={() => onChange('cycle_scope', 'strategy')}><span><strong className="block">Por estratégia</strong><span className="mt-1 block text-xs font-normal text-muted-foreground">Cada estratégia continua sua própria sequência.</span></span></Button><Button type="button" variant="outline" className={cn('h-auto min-h-20 justify-start whitespace-normal p-3 text-left', config.cycle_scope === 'global' && 'border-primary bg-primary/10 text-primary')} onClick={() => onChange('cycle_scope', 'global')}><span><strong className="block">Global</strong><span className="mt-1 block text-xs font-normal text-muted-foreground">A próxima operação continua a sequência, mesmo em outra estratégia.</span></span></Button></div></div><div className="grid gap-4 sm:grid-cols-2"><NumericField label="Quantidade de ciclos (até 50)" value={config.cycle_count} min={1} max={50} onChange={(value) => onChange('cycle_count', Math.floor(value))} /><NumericField label="Multiplicador do ciclo (ex.: 1,27)" disabled={recoveryOn} value={config.cycle_multiplier} min={1} max={20} step={0.01} onChange={(value) => onChange('cycle_multiplier', value)} /></div>{config.cycle_scope === 'global' && <p className="rounded-md border border-primary/25 bg-primary/5 p-3 text-xs text-muted-foreground">A progressão usa a gestão global do modo {mode === 'demo' ? 'Demo' : 'Real'}. Um ganho em qualquer estratégia zera o recomeço Global.</p>}{config.cycle_scope === 'global' && Number(config.cycle_level ?? 0) > 0 && <p className="text-sm font-semibold text-warning">Próxima operação: recomeço Global {config.cycle_level} de {config.cycle_count}{config.cycle_base_stake ? ` · ficha ${formatBRL(config.cycle_base_stake)}` : ''}.</p>}</div>}</AccordionContent></AccordionItem>
        <AccordionItem value="zero" className={item}><AccordionTrigger className="py-5 hover:no-underline"><span className="flex min-w-0 items-center gap-3 text-left"><ShieldCheck className="h-4 w-4 shrink-0 text-primary" /><span><span className="block font-semibold">Proteção no zero</span><span className="mt-0.5 block text-xs font-normal text-muted-foreground">{config.zero_protection ? `Ativa · ${formatBRL(zeroStake)} por entrada inicial` : 'Desativada'}</span></span></span></AccordionTrigger><AccordionContent><div className="flex items-center justify-between gap-3 rounded-md bg-background/45 p-3"><div><p className="text-sm font-semibold">Adicionar entrada separada no zero</p><p className="mt-1 text-xs text-muted-foreground">O custo aparece separado na prévia.</p></div><Switch checked={config.zero_protection} onCheckedChange={(value) => onChange('zero_protection', value)} aria-label="Ativar proteção no zero" /></div>{config.zero_protection && <div className="mt-4 grid gap-4 sm:grid-cols-3"><NumericField label="Ficha no zero" value={zeroStake} min={0.1} step={0.1} onChange={(value) => onChange('zero_stake', value)} /><NumericField label="Multiplicador no gale" value={config.zero_gale_multiplier} min={1} max={20} step={0.01} onChange={(value) => onChange('zero_gale_multiplier', value)} /><NumericField label="Multiplicador no ciclo" value={config.zero_cycle_multiplier} min={1} max={20} step={0.01} onChange={(value) => onChange('zero_cycle_multiplier', value)} /></div>}</AccordionContent></AccordionItem>
        <AccordionItem value="recovery" className={item}><AccordionTrigger className="py-5 hover:no-underline"><span className="flex min-w-0 items-center gap-3 text-left"><CircleDollarSign className="h-4 w-4 shrink-0 text-primary" /><span><span className="block font-semibold">Recuperação por Prejuízo Real</span><span className="mt-0.5 block text-xs font-normal text-muted-foreground">{recoveryOn ? (config.recovery_equal_split ? 'Ativa · parcelas iguais' : `Ativa · meta ${formatBRL(config.recovery_target_profit ?? 1)} por ciclo`) : 'Desativada'}</span></span></span></AccordionTrigger><AccordionContent><div className="mb-4 flex items-center justify-between gap-3 rounded-md bg-background/45 p-3"><div><p className="text-sm font-semibold">Recuperação por Prejuízo Real</p><p className="mt-1 text-xs text-muted-foreground">Calcula automaticamente a próxima ficha com base no prejuízo financeiro realmente ocorrido, buscando recuperar o acumulado e atingir a meta líquida configurada.</p></div><Switch checked={recoveryOn} onCheckedChange={(on) => onChange('management_mode', on ? 'real_loss_recovery' : 'fixed_multiplier')} aria-label="Ativar Recuperação por Prejuízo Real" /></div>{recoveryOn && <div className="space-y-3"><div className="grid gap-4 sm:grid-cols-2"><NumericField label="Meta de lucro por ciclo" disabled={!!config.recovery_equal_split} value={config.recovery_target_profit ?? 1} min={0.01} step={0.01} onChange={(value) => onChange('recovery_target_profit', value)} /><NumericField label="Recuperar em quantas vitórias" value={config.recovery_installments ?? 1} min={1} max={10} step={1} onChange={(value) => onChange('recovery_installments', Math.round(value))} /></div><div className="flex items-center justify-between gap-3 rounded-md bg-background/45 p-3"><div><p className="text-sm font-semibold">Dividir em parcelas iguais</p><p className="mt-1 text-xs text-muted-foreground">Ignora a meta de lucro e a ficha configurada: pega o prejuízo real, divide pela quantidade de vitórias e calcula a ficha exata (pelo payout da aposta) para que cada vitória recupere a mesma fatia — sem nenhum lucro extra somado.</p></div><Switch checked={!!config.recovery_equal_split} onCheckedChange={(on) => onChange('recovery_equal_split', on)} aria-label="Dividir recuperação em parcelas iguais" /></div><p className="text-xs text-muted-foreground">{(config.recovery_installments ?? 1) > 1 ? `Em vez de recuperar o prejuízo inteiro na próxima vitória, ele é dividido em ${config.recovery_installments} vitórias — fichas bem menores a cada tentativa, mas a quitação do prejuízo demora mais vitórias para se completar.` : 'Com 1 vitória, o prejuízo acumulado é recuperado por inteiro na próxima vitória (ficha maior, quitação imediata).'}</p><div className="flex items-center justify-between gap-3 rounded-md bg-background/45 p-3"><div><p className="text-sm font-semibold">Calcular multiplicador automático</p><p className="mt-1 text-xs text-muted-foreground">Dentro de uma mesma operação, em vez de usar o multiplicador do gale configurado em "Tentativas (Gales)", o sistema olha o payout da aposta escolhida e calcula sozinho o multiplicador certo para que um acerto em qualquer gale recupere o prejuízo da operação mais um lucro proporcional — qualquer que seja o payout (2x, 3x, 6x, etc).</p></div><Switch checked={!!config.recovery_auto_multiplier} onCheckedChange={(on) => onChange('recovery_auto_multiplier', on)} aria-label="Calcular multiplicador automático" /></div><p className="text-xs text-muted-foreground">Essa conta vale só para os gales dentro da mesma operação. A ficha da primeira entrada de cada operação nova é quem decide a recuperação entre operações (meta/parcelas acima); multiplicador de ciclo (recomeço) continua separado e não é afetado.</p><div className="flex items-center justify-between gap-3 rounded-md bg-background/45 p-3"><div><p className="text-sm font-semibold">Ao perder de novo em recuperação</p><p className="mt-1 text-xs text-muted-foreground">Enquanto o prejuízo anterior ainda não foi quitado, o que fazer quando entra uma NOVA derrota: somar essa derrota ao prejuízo pendente (fica maior), ou manter o prejuízo/parcelas como estavam, ignorando o valor desta derrota.</p></div><Switch checked={config.recovery_loss_mode === 'manter'} onCheckedChange={(on) => onChange('recovery_loss_mode', on ? 'manter' : 'somar')} aria-label="Manter recuperação anterior em vez de somar a nova derrota" /></div><p className="text-xs text-muted-foreground">{config.recovery_loss_mode === 'manter' ? 'Manter: uma nova derrota durante a recuperação não aumenta o prejuízo acumulado — só consome uma parcela, mantendo o valor de antes.' : 'Somar (padrão): cada nova derrota durante a recuperação se soma ao prejuízo pendente, aumentando o total a recuperar.'}</p><div className="rounded-md border border-primary/20 bg-background/45 p-3"><p className="text-sm font-semibold">Gale e ciclo só durante a recuperação</p><p className="mt-1 text-xs text-muted-foreground">Opcional. Enquanto não há prejuízo a recuperar, vale o gale/ciclo normal (acima, em "Tentativas" e "Ciclos"). Assim que a recuperação entrar em ação (carry negativo ou parcela pendente), as entradas passam a usar os valores abaixo em vez dos normais. Deixe em 0 para não usar.</p><div className="mt-3 grid gap-4 sm:grid-cols-2"><NumericField label="Gales na recuperação (0 = usar o normal)" value={config.recovery_gale_count ?? 0} min={0} max={50} onChange={(value) => onChange('recovery_gale_count', value > 0 ? Math.floor(value) : null)} /><NumericField label="Multiplicador do gale na recuperação" value={config.recovery_gale_multiplier ?? config.gale_multiplier} min={1} max={20} step={0.01} onChange={(value) => onChange('recovery_gale_multiplier', value)} /><NumericField label="Ciclos na recuperação (0 = usar o normal)" value={config.recovery_cycle_count ?? 0} min={0} max={50} onChange={(value) => onChange('recovery_cycle_count', value > 0 ? Math.floor(value) : null)} /><NumericField label="Multiplicador do ciclo na recuperação" value={config.recovery_cycle_multiplier ?? config.cycle_multiplier} min={1} max={20} step={0.01} onChange={(value) => onChange('recovery_cycle_multiplier', value)} /></div></div>{preview.unavailable && <p className="text-xs font-semibold text-warning">Não foi possível calcular o lucro desta aposta. Nenhuma entrada será enviada neste modo.</p>}{!preview.unavailable && preview.factor != null && <p className="text-xs text-muted-foreground">Lucro líquido por ficha no pior acerto: {preview.factor}x · maior ficha {formatBRL(preview.maxChip ?? 0)} · maior entrada {formatBRL(preview.maxEntry ?? 0)}.</p>}</div>}</AccordionContent></AccordionItem>
        <AccordionItem value="direct" className={item}><AccordionTrigger className="py-5 hover:no-underline"><span className="flex min-w-0 items-center gap-3 text-left"><Repeat className="h-4 w-4 shrink-0 text-primary" /><span><span className="block font-semibold">Aposta Direta</span><span className="mt-0.5 block text-xs font-normal text-muted-foreground">{directSummary}</span></span></span></AccordionTrigger><AccordionContent><div className="mb-4 flex items-center justify-between gap-3 rounded-md bg-background/45 p-3"><div><p className="text-sm font-semibold">Continuar apostando após o padrão</p><p className="mt-1 text-xs text-muted-foreground">Depois da primeira entrada, o Bot aposta em todas as rodadas seguintes da mesma mesa até atingir um dos limites abaixo. Depois volta a esperar o próximo padrão.</p></div><Switch checked={Boolean(config.direct_enabled)} onCheckedChange={(on) => { onChange('direct_enabled', on); if (on && !directLimitsSet) onChange('direct_rounds', 5); }} aria-label="Ativar Aposta Direta" /></div>{config.direct_enabled && <div className="space-y-3"><div className="grid gap-4 sm:grid-cols-3"><NumericField label="Quantidade de rodadas" value={config.direct_rounds ?? 0} max={1000} onChange={(value) => onChange('direct_rounds', Math.floor(value))} /><NumericField label="Parar após X wins" value={config.direct_stop_wins ?? 0} max={1000} onChange={(value) => onChange('direct_stop_wins', Math.floor(value))} /><NumericField label="Parar após X losses" value={config.direct_stop_losses ?? 0} max={1000} onChange={(value) => onChange('direct_stop_losses', Math.floor(value))} /></div><p className="text-xs text-muted-foreground">Use 0 para desligar um critério. O que for atingido primeiro encerra a sequência. Cada rodada é um ciclo completo: um win em qualquer gale conta 1 win; perder todos os gales conta 1 loss. Stop Win e Stop Loss continuam valendo.</p>{!directLimitsSet && <p className="text-xs font-semibold text-warning">Defina pelo menos um limite para a Aposta Direta funcionar.</p>}<div className="flex items-center justify-between gap-3 rounded-md bg-background/45 p-3"><div><p className="text-sm font-semibold">Continuar após WIN estratégico com resultado financeiro negativo</p><p className="mt-1 text-xs text-muted-foreground">Quando a estratégia acerta, mas o resultado financeiro da rodada fica negativo, você escolhe se essa rodada deve parar/contar como LOSS na Aposta Direta ou se a sequência deve continuar. O prejuízo continua contando no saldo, no Stop Loss e nos relatórios.</p></div><Switch checked={Boolean(config.direct_continue_on_strategic_win_negative_pnl)} onCheckedChange={(on) => onChange('direct_continue_on_strategic_win_negative_pnl', on)} aria-label="Continuar após WIN estratégico com resultado financeiro negativo" /></div></div>}</AccordionContent></AccordionItem>
        </Accordion>
        {opportunity && <div className="mt-3">{opportunity}</div>}
      </section>
    </fieldset>

    <section className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className={card}>
        <button type="button" className="flex w-full items-center justify-between gap-3 text-left" onClick={() => setReviewOpen((value) => !value)} aria-expanded={reviewOpen}><span><span className="block font-display text-lg font-semibold">Prévia da sequência</span><span className="mt-1 block text-xs text-muted-foreground">{preview.rows.length} entradas possíveis · principal {formatBRL(preview.mainExposure)}{config.zero_protection ? ` · zero ${formatBRL(preview.zeroExposure)}` : ''}</span></span><ChevronDown className={cn('h-5 w-5 shrink-0 transition-transform', reviewOpen && 'rotate-180')} /></button>
        {reviewOpen && <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[520px] text-left text-sm"><thead className="border-b border-border/50 text-xs text-muted-foreground"><tr><th className="px-2 py-2 font-medium">Ciclo</th><th className="px-2 py-2 font-medium">Tentativa</th><th className="px-2 py-2 text-right font-medium">Principal</th><th className="px-2 py-2 text-right font-medium">Zero</th><th className="px-2 py-2 text-right font-medium">Total</th></tr></thead><tbody>{preview.rows.map((row) => <tr key={`${row.cycle}-${row.attempt}`} className="border-b border-border/30 last:border-0"><td className="px-2 py-2.5">{row.cycle}</td><td className="px-2 py-2.5">{row.attempt}</td><td className="px-2 py-2.5 text-right font-mono tabular-nums">{formatBRL(row.mainStake)}</td><td className="px-2 py-2.5 text-right font-mono tabular-nums">{config.zero_protection ? formatBRL(row.zeroStake) : '—'}</td><td className="px-2 py-2.5 text-right font-mono font-semibold tabular-nums">{formatBRL(row.totalStake)}</td></tr>)}</tbody></table></div>}
      </div>
      <aside className={cn(card, 'flex flex-col')}>
        <h2 className="font-display text-lg font-semibold">Resumo</h2>
        <dl className="mt-4 space-y-2.5 text-sm">
          {([['Banca', balance == null ? '—' : formatBRL(balance), ''], ['Ficha', formatBRL(config.stake), ''], ['Stop Win', stopWinLabel, effectiveStopWin > 0 ? 'text-success/90' : 'text-muted-foreground'], ['Stop Loss', stopLossLabel, effectiveStopLoss > 0 ? 'text-destructive/90' : 'text-muted-foreground'], ['Gales', galesOn ? String(config.gale_count) : 'Desativados', ''], ['Ciclos', cyclesOn ? `${config.cycle_count} · ${config.cycle_scope === 'global' ? 'Global' : 'por estratégia'}` : 'Desativados', ''], ['Gestão', recoveryOn ? 'Recuperação real' : 'Multiplicador fixo', ''], ...(recoveryOn ? [[config.recovery_equal_split ? 'Recuperação' : 'Meta por ciclo', config.recovery_equal_split ? 'Parcelas iguais' : formatBRL(config.recovery_target_profit ?? 1), '']] as const : []), ['Exposição máxima', formatBRL(preview.projectedExposure), 'text-warning/90']] as const).map(([k, v, tone]) => <div key={k} className="flex justify-between gap-3"><dt className="text-muted-foreground">{k}</dt><dd className={cn('font-semibold tabular-nums', tone)}>{v}</dd></div>)}
        </dl>
        <Button disabled={disabled || saving || belowRealMin} onClick={() => setConfirmOpen(true)} className="mt-6 w-full">{saving ? <Loader2 className="animate-spin" /> : <ClipboardCheck />}Revisar e salvar alterações</Button>
      </aside>
    </section>

    <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
      <DialogContent className="flex h-[100dvh] max-h-[100dvh] w-full max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 bg-background p-0 font-sans sm:h-auto sm:max-h-[90vh] sm:w-[calc(100%-48px)] sm:max-w-[760px] sm:rounded-[var(--radius-card)] sm:border sm:border-border/60">
        <DialogHeader className="space-y-1.5 border-b border-border/60 px-5 pb-5 pt-6 text-left sm:px-8">
          <div className="flex items-center gap-2 pr-8"><DialogTitle className="font-display text-2xl font-semibold tracking-tight">Confira sua gestão</DialogTitle><span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">{mode === 'demo' ? 'Demo' : 'Real'}</span></div>
          <DialogDescription>Revise os principais parâmetros antes de salvar.{scope === 'individual' && strategyName ? ` Estratégia: ${strategyName}.` : ''}</DialogDescription>
        </DialogHeader>
        <div className="min-h-0 flex-1 space-y-7 overflow-y-auto px-5 py-6 sm:px-8">
          <section aria-labelledby="mgmt-review-summary">
            <h3 id="mgmt-review-summary" className="mb-3 text-sm font-medium text-muted-foreground">Resumo</h3>
            <dl className="grid grid-cols-2 overflow-hidden rounded-[var(--radius-card)] bg-surface sm:grid-cols-3">
              {([
                ['Ficha inicial', formatBRL(config.stake), ''],
                ['Modo de gestão', recoveryOn ? 'Recuperação por Prejuízo Real' : 'Multiplicador fixo', ''],
                ...(recoveryOn ? [[config.recovery_equal_split ? 'Recuperação' : 'Meta por ciclo', config.recovery_equal_split ? 'Parcelas iguais' : formatBRL(config.recovery_target_profit ?? 1), '']] as const : []),
                ['Tentativas', galesOn ? `${config.gale_count} ${config.gale_count === 1 ? 'gale' : 'gales'}` : 'Desativadas', galesOn ? '' : 'text-muted-foreground'],
                ['Multiplicador', recoveryOn ? 'Pelo prejuízo real' : galesOn ? fmtX(config.gale_multiplier) : '—', galesOn ? '' : 'text-muted-foreground'],
                ['Recomeços', cyclesOn ? `${config.cycle_count} · ${fmtX(config.cycle_multiplier)}` : 'Desativados', cyclesOn ? '' : 'text-muted-foreground'],
                ['Proteção no zero', config.zero_protection ? formatBRL(zeroStake) : 'Desativada', config.zero_protection ? '' : 'text-muted-foreground'],
                ['Stop Win', stopWinLabel, effectiveStopWin > 0 ? 'text-success' : 'text-muted-foreground'],
                ['Stop Loss', stopLossLabel, effectiveStopLoss > 0 ? 'text-destructive' : 'text-muted-foreground'],
                ['Banca', balance == null ? '—' : formatBRL(balance), ''],
              ] as const).map(([k, v, tone]) => <div key={k} className="min-w-0 border-b border-r border-border/40 p-4 sm:p-5"><dt className="text-xs text-muted-foreground">{k}</dt><dd className={cn('mt-1 truncate text-lg font-semibold tabular-nums', tone)} title={v}>{v}</dd></div>)}
            </dl>
          </section>

          <section aria-labelledby="mgmt-review-how">
            <h3 id="mgmt-review-how" className="mb-3 text-sm font-medium text-muted-foreground">Como funciona</h3>
            <dl className="divide-y divide-border/40 rounded-[var(--radius-card)] bg-surface px-5">
              {([
                ['Primeira entrada', <>Cada operação começa com <strong className="font-semibold text-foreground">{formatBRL(config.stake)}</strong>.</>],
                ['Tentativas após perda', galesOn ? <>Em caso de perda, o sistema realiza até <strong className="font-semibold text-foreground">{config.gale_count} {config.gale_count === 1 ? 'nova tentativa' : 'novas tentativas'}</strong> seguindo o multiplicador configurado.</> : 'Desativadas. A operação encerra após a entrada.'],
                ['Progressão', galesOn ? <>O valor é multiplicado por <strong className="font-semibold text-foreground">{fmtX(config.gale_multiplier)}</strong> a cada nova tentativa.</> : 'Sem progressão entre tentativas.'],
                ['Recomeços', cyclesOn ? <>Se toda a sequência for perdida, a próxima operação parte da última entrada × <strong className="font-semibold text-foreground">{fmtX(config.cycle_multiplier)}</strong>, até {config.cycle_count} {config.cycle_count === 1 ? 'vez' : 'vezes'} ({config.cycle_scope === 'global' ? 'global' : 'por estratégia'}). Um ganho retorna à ficha inicial.</> : <>Desativados. Após uma perda completa, a próxima operação retorna a {formatBRL(config.stake)}.</>],
                ['Proteção no zero', config.zero_protection ? <><strong className="font-semibold text-foreground">{formatBRL(zeroStake)}</strong> adicionais são aplicados no zero em cada entrada.</> : 'Desativada.'],
                ['Parada automática', <>{scope === 'global' ? 'Sessão' : 'Estratégia'} · Stop Win: <strong className="font-semibold text-foreground">{stopWinLabel}</strong> · Stop Loss: <strong className="font-semibold text-foreground">{stopLossLabel}</strong></>] as const,
              ]).map(([k, v]) => <div key={k as string} className="grid gap-1 py-4 sm:grid-cols-[180px_minmax(0,1fr)] sm:gap-6"><dt className="text-sm font-medium">{k}</dt><dd className="text-sm leading-relaxed text-muted-foreground">{v}</dd></div>)}
            </dl>
          </section>

          <section aria-labelledby="mgmt-review-exposure" className="rounded-[var(--radius-card)] bg-surface p-5 sm:p-6">
            <h3 id="mgmt-review-exposure" className="flex items-center gap-2 text-sm font-medium text-muted-foreground"><span className="h-2 w-2 rounded-full bg-warning" aria-hidden="true" />Exposição máxima projetada</h3>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <p className="font-display text-3xl font-semibold tabular-nums tracking-tight text-warning sm:text-4xl">{formatBRL(preview.projectedExposure)}</p>
              {balanceShare != null && <p className="text-sm tabular-nums text-muted-foreground">{balanceShare.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}% da banca</p>}
            </div>
            <p className="mt-3 text-sm text-muted-foreground">{!galesOn && !cyclesOn ? 'Representa o valor máximo por operação, considerando apenas a entrada.' : 'Representa a exposição máxima caso todas as tentativas e recomeços configurados sejam utilizados.'}</p>
          </section>
        </div>
        <DialogFooter className="flex-col-reverse gap-2 border-t border-border/60 px-5 py-4 sm:flex-row sm:justify-between sm:gap-0 sm:px-8">
          <Button variant="outline" className="h-11" onClick={() => setConfirmOpen(false)}><Pencil />Editar gestão</Button>
          <Button className="h-11 px-6" disabled={disabled || saving || belowRealMin} onClick={() => { onSave(); setConfirmOpen(false); }}>{saving ? <Loader2 className="animate-spin" /> : <Save />}Salvar configuração</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>;
}