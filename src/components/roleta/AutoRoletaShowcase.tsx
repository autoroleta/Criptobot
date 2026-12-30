import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { formatBRL, formatSignedBRL } from '@/lib/automatoFormat';
import { allHitResults, type AutomatoOperation } from '@/lib/automatoOperations';
import { RouletteNumber } from '@/components/roleta/RouletteNumber';
import type { AutoMode } from '@/hooks/useAutoStrategies';
import type { DashTone } from '@/components/roleta/dashboard/OperaiDashboard';

const DEFAULT_TICKER_TEXT = 'ESTRATÉGIA ATIVA • GESTÃO AUTOMATIZADA • CONTA REAL CORRETORA • AO VIVO';

/** Etapas puramente técnicas (conexão/sinalização interna) que a vitrine não mostra. */
const LIVE_STEP_TECHNICAL = new Set(['socket_opened', 'cleanup_response', 'activation_sent', 'on_table_confirmed', 'prearmed_on_table', 'deactivation_response', 'native_settled_timing', 'socket_closed']);

type LiveStepLine = { text: string; color?: string };

/** Mesma linguagem comercial do histórico de operações, numa única linha para a vitrine. */
function liveStepLine(row: { step: string; detail: Record<string, unknown> | null }): LiveStepLine | null {
  if (LIVE_STEP_TECHNICAL.has(row.step)) return null;
  const d = row.detail ?? {};
  const brl = (value: unknown) => typeof value === 'number' ? formatBRL(value) : null;
  switch (row.step) {
    case 'bet_sent': return { text: 'Operação enviada à corretora' };
    case 'bet_accepted': return { text: `Corretora confirmou a operação${d.roundId ? ` · rodada ${d.roundId}` : ''}` };
    case 'waiting_bet_result': return { text: 'Aguardando o resultado da rodada' };
    case 'bet_result_received': {
      const isWin = d.result === 'win';
      const isLoss = d.result === 'loss';
      const payout = brl(d.payout);
      const resultText = isWin ? 'WIN' : isLoss ? 'LOSS' : String(d.result ?? '—');
      return { text: `Resultado: ${resultText}${payout ? ` · retorno ${payout}` : ''}`, color: isWin ? '#00e676' : isLoss ? '#ffcf6b' : undefined };
    }
    case 'balance_updated': return { text: `Saldo confirmado: ${brl(d.balance) ?? '—'}` };
    default: return null;
  }
}

/** Última etapa da operação em andamento, numa linha só — some assim que a operação atual encerra. */
function useLatestLiveStep(operationId?: string | null) {
  const [line, setLine] = useState<LiveStepLine | null>(null);
  useEffect(() => {
    if (!operationId) { setLine(null); return; }
    let alive = true;
    const load = async () => {
      const { data } = await supabase.from('iautobet_native_bet_steps').select('step,detail,created_at')
        .eq('operation_id', operationId).order('created_at', { ascending: false }).limit(20);
      if (!alive || !data) return;
      for (const row of data as { step: string; detail: Record<string, unknown> | null }[]) {
        const parsed = liveStepLine(row);
        if (parsed) { setLine(parsed); return; }
      }
    };
    void load();
    const channel = supabase.channel(`showcase-steps-${operationId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'iautobet_native_bet_steps', filter: `operation_id=eq.${operationId}` }, () => { void load(); })
      .subscribe();
    const poll = setInterval(load, 4000);
    return () => { alive = false; clearInterval(poll); void supabase.removeChannel(channel); };
  }, [operationId]);
  return line;
}

/**
 * Tela "vitrine" — mesmo dado real da Visão geral, com visual de mesa de
 * operações (estilo trading terminal) para print/creative e gravação de tela.
 * Nunca altera nenhum cálculo: só reexibe os valores já computados pela
 * AutoRoletaOverview, trocando apenas termos de marca para os termos neutros
 * pedidos (1win → Corretora, Roleta Brasileira → Ao Vivo, nome da estratégia
 * ganha o prefixo "Estratégia:").
 *
 * O mesmo conteúdo (AutoRoletaShowcaseContent) também é reaproveitado, sem o
 * overlay de tela cheia, como o painel do acesso /light.
 */
const maskLive = (value?: string | null) => (value ?? '')
  .replace(/roleta\s+brasileira/gi, 'Ao Vivo')
  .replace(/\b1\s*win\b/gi, 'Corretora');

function sparkPath(points: number[], w: number, h: number) {
  if (points.length < 2) return { line: '', area: '' };
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const coords = points.map((p, i) => [(i / (points.length - 1)) * w, h - ((p - min) / range) * h] as const);
  const line = coords.map(([x, y]) => `${x},${y}`).join(' ');
  const area = `${line} ${w},${h} 0,${h}`;
  return { line, area };
}

export type AutoRoletaShowcaseContentProps = {
  mode: AutoMode;
  botEnabled: boolean;
  openOperation?: AutomatoOperation | null;
  balance: number | null;
  baseBalance: number | null;
  cardResult: number;
  percent: number | null;
  periodResult: number;
  resultUnavailable: boolean;
  resultTone: DashTone;
  sparkPoints: number[];
  finishedCount: number;
  wins: number;
  losses: number;
  hitRate: string;
  /** Valor configurado de Stop Win (ganho-alvo da sessão, não a banca-alvo). Stop Loss nunca aparece na vitrine. */
  stopWin?: number | null;
  /** Motivo de parada da sessão atual (vem de autoBot.session?.stopReason). Só 'stop_win' gera destaque aqui. */
  stopReason?: 'stop_win' | 'stop_loss' | 'insufficient_balance' | 'safety_error' | null;
  /** Último win liquidado (do feed de operações): chave da operação + número que venceu.
   *  Dispara o destaque verde no momento do win, de forma confiável em qualquer modo. */
  lastWin?: { key: string; number: number | null } | null;
  /** Últimas entradas finalizadas (mais recentes primeiro). A vitrine mostra só as 2 primeiras,
   *  entre o card de resultado e o de status, no lugar do gráfico, para caber na área de transmissão. */
  recentEntries?: { id: string; strategyName: string; profit: number; won: boolean; numbers: { number: number; won: boolean }[] }[];
  /** Força min-height: 100dvh (tela cheia, uso em overlay). Padrão true; o /light embute inline e passa false. */
  fullHeight?: boolean;
};

// Roleta decorativa 2D (estilo cassino), em perspectiva "tombada", girando.
// Puramente visual — aparece no canto do card quando uma operação está em andamento.
const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const WHEEL_RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const pocketColor = (n: number) => (n === 0 ? '#1f9d55' : WHEEL_RED.has(n) ? '#c21f27' : '#16191f');
const annularSector = (ri: number, ro: number, a0: number, a1: number) => {
  const pt = (r: number, a: number) => `${(50 + r * Math.cos(a)).toFixed(2)} ${(50 + r * Math.sin(a)).toFixed(2)}`;
  return `M${pt(ro, a0)} A${ro} ${ro} 0 0 1 ${pt(ro, a1)} L${pt(ri, a1)} A${ri} ${ri} 0 0 0 ${pt(ri, a0)} Z`;
};
function RouletteWheel({ size = 64 }: { size?: number }) {
  const n = WHEEL_ORDER.length;
  const step = (Math.PI * 2) / n;
  const wedges = WHEEL_ORDER.map((num, i) => {
    const a0 = i * step - Math.PI / 2 - step / 2;
    return <path key={i} d={annularSector(30, 45, a0, a0 + step)} fill={pocketColor(num)} stroke="#caa14a" strokeWidth={0.4} />;
  });
  const spin = (transformOrigin: string, animation: string): React.CSSProperties => ({ transformBox: 'fill-box', transformOrigin, animation });
  return (
    <div style={{ width: size, height: size, perspective: 220 }} aria-hidden="true">
      <style>{'@keyframes operai-roulette-spin{to{transform:rotate(360deg)}}@keyframes operai-roulette-ball{to{transform:rotate(-360deg)}}'}</style>
      <div style={{ width: size, height: size, transform: 'rotateX(64deg)' }}>
        <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block', filter: 'drop-shadow(0 8px 10px rgba(0,0,0,0.55))' }}>
          <defs>
            <radialGradient id="operaiRouletteHub" cx="50%" cy="42%" r="60%">
              <stop offset="0" stopColor="#f6dc93" /><stop offset="0.55" stopColor="#c08f34" /><stop offset="1" stopColor="#6b4a16" />
            </radialGradient>
            <linearGradient id="operaiRouletteRim" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#f6dc93" /><stop offset="0.5" stopColor="#b8862f" /><stop offset="1" stopColor="#7a551d" />
            </linearGradient>
          </defs>
          <circle cx="50" cy="50" r="49.5" fill="#241508" />
          <circle cx="50" cy="50" r="48" fill="none" stroke="url(#operaiRouletteRim)" strokeWidth="4.5" />
          <circle cx="50" cy="50" r="45.5" fill="#0d0f14" />
          <g style={spin('center', 'operai-roulette-spin 6.5s linear infinite')}>
            {wedges}
            <circle cx="50" cy="50" r="30" fill="#14171d" stroke="#caa14a" strokeWidth="0.6" />
            <circle cx="50" cy="50" r="23" fill="url(#operaiRouletteHub)" />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => <rect key={k} x="49.2" y="28" width="1.6" height="22" rx="0.8" fill="#caa14a" opacity="0.55" transform={`rotate(${k * 45} 50 50)`} />)}
            <circle cx="50" cy="50" r="11" fill="#0d0f14" />
            <circle cx="50" cy="50" r="6.5" fill="url(#operaiRouletteHub)" />
            <circle cx="50" cy="50" r="2.4" fill="#2a1c08" />
          </g>
          <g style={spin('center', 'operai-roulette-ball 3.2s linear infinite')}>
            <circle cx="50" cy="12.5" r="2.7" fill="#f8f8f4" stroke="#8a8a84" strokeWidth="0.3" />
          </g>
        </svg>
      </div>
    </div>
  );
}

export function AutoRoletaShowcaseContent({ mode, botEnabled, openOperation, balance, baseBalance, cardResult, percent, periodResult, resultUnavailable, resultTone, sparkPoints, finishedCount, wins, losses, hitRate, stopWin, stopReason, lastWin, recentEntries, fullHeight = true }: AutoRoletaShowcaseContentProps) {
  const [tickerText, setTickerText] = useState(DEFAULT_TICKER_TEXT);
  useEffect(() => {
    let active = true;
    supabase.from('operai_showcase_settings').select('ticker_text').maybeSingle().then(({ data }) => {
      if (active && data?.ticker_text) setTickerText(data.ticker_text);
    });
    return () => { active = false; };
  }, []);

  const resultColor = resultTone === 'success' ? '#00e676' : resultTone === 'danger' ? '#ffb020' : '#9fb0b8';
  const { line, area } = sparkPath(sparkPoints, 320, 70);
  const active = openOperation && ['running', 'pending'].includes(openOperation.status);
  // A barra da meta só deve se mover quando o resultado liquida (win ou loss).
  // Durante a entrada (e os gales) o saldo ao vivo já desconta a aposta, então
  // congelamos o saldo usado pela barra no último valor confirmado (quando não há
  // operação em andamento) e só o liberamos quando a operação fecha com resultado.
  const settledBalanceRef = useRef<number | null>(null);
  useEffect(() => { if (!active && balance != null) settledBalanceRef.current = balance; }, [active, balance]);
  const goalBalance = active ? (settledBalanceRef.current ?? openOperation?.balanceBefore ?? balance) : balance;
  const goalProgress = stopWin != null && stopWin > 0 && baseBalance != null && goalBalance != null
    ? Math.min(100, Math.max(0, ((goalBalance - baseBalance) / stopWin) * 100))
    : null;
  const goalHit = stopReason === 'stop_win';
  const strategyLabel = openOperation ? `Estratégia: ${openOperation.strategyName}` : 'Estratégia: —';
  const tableLabel = openOperation ? maskLive(openOperation.tableName) : 'Ao Vivo';
  const statusLabel = goalHit ? 'Meta batida! Stop Win atingido' : active ? 'Executando operação' : botEnabled ? 'I.A. Ativa' : 'Sistema desligado';
  const statusColor = goalHit ? '#00e676' : active ? '#ffcf6b' : botEnabled ? '#00e676' : '#7c8a93';
  const triggerNumber = active ? openOperation?.triggerNumber ?? null : null;
  const hitResults = active ? allHitResults(openOperation ?? { events: [] }) : [];
  const liveStep = useLatestLiveStep(active ? openOperation?.id : null);
  // Momento de vitória: assim que a operação dá win, segura por alguns segundos o número
  // que venceu e deixa o card verde — em qualquer modo (demo, real, real simulado, influencer),
  // porque usa o resultado da própria operação (hitResults), não só o passo nativo.
  const [winFlash, setWinFlash] = useState<{ number: number | null } | null>(null);
  const winKeyRef = useRef<string | null>(null);
  const winSeededRef = useRef(false);
  useEffect(() => {
    const key = lastWin?.key ?? null;
    // Não dispara no primeiro render (win histórico já existente): só quando chega um win novo.
    if (!winSeededRef.current) { winSeededRef.current = true; winKeyRef.current = key; return; }
    if (!key || key === winKeyRef.current) return;
    winKeyRef.current = key;
    setWinFlash({ number: lastWin?.number ?? null });
  }, [lastWin?.key, lastWin?.number]);
  useEffect(() => {
    if (!winFlash) return;
    const timer = setTimeout(() => setWinFlash(null), 5000);
    return () => clearTimeout(timer);
  }, [winFlash]);
  const winActive = winFlash != null && !goalHit;
  // Estado "ligado e analisando": bot on, sem operação em andamento, sem win/meta.
  // Em vez de um relógio parado (parece travado), vira "I.A. Ativa" com animação.
  const waiting = botEnabled && !active && !goalHit && !winActive;

  return (
    <div style={{ position: 'relative', maxWidth: 430, margin: '0 auto', minHeight: fullHeight ? '100dvh' : undefined, display: 'flex', flexDirection: 'column', color: '#eef3f0' }}>
      <style>{'@keyframes operai-showcase-ticker { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } } @keyframes operai-showcase-spin { 100% { transform: rotate(360deg); } } @keyframes operai-showcase-glow { 0%, 100% { box-shadow: 0 0 0 1px rgba(255,207,107,0.4), 0 0 18px rgba(255,207,107,0.15); } 50% { box-shadow: 0 0 0 1px rgba(255,207,107,0.7), 0 0 28px rgba(255,207,107,0.35); } } @keyframes operai-showcase-glow-success { 0%, 100% { box-shadow: 0 0 0 1px rgba(0,230,118,0.55), 0 0 26px rgba(0,230,118,0.25); } 50% { box-shadow: 0 0 0 1px rgba(0,230,118,0.95), 0 0 46px rgba(0,230,118,0.55); } } @keyframes operai-showcase-pop { 0% { transform: scale(0.82); opacity: 0; } 55% { transform: scale(1.05); opacity: 1; } 100% { transform: scale(1); opacity: 1; } } @keyframes operai-showcase-ring { 0% { transform: scale(0.85); opacity: 0.6; } 100% { transform: scale(2.1); opacity: 0; } } @keyframes operai-showcase-confetti { 0% { transform: translateY(0) rotate(0deg); opacity: 1; } 100% { transform: translateY(-54px) rotate(240deg); opacity: 0; } } @keyframes operai-showcase-shine { 0% { transform: translateX(-120%) skewX(-18deg); } 100% { transform: translateX(220%) skewX(-18deg); } } @keyframes operai-showcase-glow-wait { 0%, 100% { box-shadow: 0 0 0 1px rgba(0,230,118,0.3), 0 0 16px rgba(0,230,118,0.1); } 50% { box-shadow: 0 0 0 1px rgba(0,230,118,0.6), 0 0 28px rgba(0,230,118,0.28); } }'}</style>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '22px 20px 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <svg width="34" height="34" viewBox="0 0 78 78" style={{ flexShrink: 0 }}>
            <defs>
              <linearGradient id="operaiShowcaseBadge" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#19e08a" />
                <stop offset="1" stopColor="#0a8f6e" />
              </linearGradient>
            </defs>
            <path d="M39 6 L68 22.5 V55.5 L39 72 L10 55.5 V22.5 Z" fill="#0a0d16" stroke="url(#operaiShowcaseBadge)" strokeWidth="2.4" />
            <circle cx="39" cy="39" r="17.5" fill="none" stroke="url(#operaiShowcaseBadge)" strokeWidth="1.3" opacity="0.65" />
            <circle cx="39" cy="39" r="5" fill="#19e08a" />
          </svg>
          <div>
            <div style={{ fontWeight: 700, fontSize: 17, letterSpacing: '.04em', lineHeight: 1 }}>
              OPER<span style={{ color: '#19e08a' }}>AI</span>
            </div>
            <div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 8, letterSpacing: '.22em', color: '#5f7a72', marginTop: 4 }}>
              INTELIGÊNCIA QUANTITATIVA
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(0,184,217,0.12)', border: '1px solid rgba(0,184,217,0.4)', padding: '5px 10px', borderRadius: 999 }}>
          <div className="animate-pulse" style={{ width: 7, height: 7, borderRadius: '50%', background: '#00b8d9' }} />
          <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11, fontWeight: 700, color: '#6fe0f5', letterSpacing: '.08em' }}>AO VIVO</span>
        </div>
      </div>

      <div style={{ position: 'relative', overflow: 'hidden', borderTop: '1px solid rgba(0,230,118,0.35)', borderBottom: '1px solid rgba(0,230,118,0.35)', padding: '9px 0', background: 'linear-gradient(90deg, rgba(0,230,118,0.14), rgba(0,230,118,0.05) 60%, rgba(0,230,118,0.14))', boxShadow: '0 0 18px rgba(0,230,118,0.12) inset' }}>
        <div style={{ whiteSpace: 'nowrap', fontFamily: 'ui-monospace, monospace', fontSize: 12, fontWeight: 700, color: '#5fdca0', letterSpacing: '.08em', textShadow: '0 0 12px rgba(0,230,118,0.45)', display: 'inline-block', animation: 'operai-showcase-ticker 14s linear infinite' }}>
          {Array(2).fill(tickerText.trim() || DEFAULT_TICKER_TEXT).join('    ')}
        </div>
      </div>

      <div style={{ position: 'relative', padding: 20, display: 'flex', flexDirection: 'column', gap: 16, flex: 1 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11, color: '#7c8a93', letterSpacing: '.1em', textTransform: 'uppercase' }}>Banca atual</span>
            <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 10, fontWeight: 700, color: '#00e676', background: 'rgba(0,230,118,0.1)', border: '1px solid rgba(0,230,118,0.3)', padding: '2px 8px', borderRadius: 999, letterSpacing: '.08em' }}>{mode === 'real' ? 'REAL' : 'DEMO'}</span>
          </div>
          <div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 38, fontWeight: 700, letterSpacing: '-.01em', lineHeight: 1 }}>{balance == null ? 'Aguardando' : formatBRL(balance)}</div>
          {!resultUnavailable && cardResult !== 0 && <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 10 }}>
            <svg width="12" height="12" viewBox="0 0 12 12">
              <path d={cardResult >= 0 ? 'M6 1 L11 9 L1 9 Z' : 'M6 11 L11 3 L1 3 Z'} fill={cardResult >= 0 ? '#00e676' : '#ffb020'} />
            </svg>
            <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13, fontWeight: 700, color: cardResult >= 0 ? '#00e676' : '#ffb020' }}>{formatSignedBRL(cardResult)}</span>
            {percent != null && <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12, color: cardResult >= 0 ? '#5fdca0' : '#ffcf6b' }}>{percent > 0 ? '+' : ''}{percent.toFixed(1).replace('.', ',')}%</span>}
            <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11, color: '#45525a', marginLeft: 4 }}>desde que ligou</span>
          </div>}

          {stopWin != null && stopWin > 0 && goalProgress != null ? <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.07)' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
              <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 9, color: '#5c6970', letterSpacing: '.08em', textTransform: 'uppercase' }}>Meta de ganho · {formatBRL(stopWin)}</span>
              <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12, fontWeight: 700, color: '#00e676' }}>{goalHit ? 'Atingida ✓' : `${goalProgress.toFixed(0)}%`}</span>
            </div>
            <div style={{ marginTop: 8, height: 6, borderRadius: 999, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${goalProgress}%`, borderRadius: 999, background: 'linear-gradient(90deg, #0a8f6e, #00e676)', boxShadow: '0 0 10px rgba(0,230,118,0.5)' }} />
            </div>
            {baseBalance != null && <div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 10, color: '#45525a', marginTop: 8 }}>Banca ao ligar o sistema: {formatBRL(baseBalance)}</div>}
          </div> : baseBalance != null && <div style={{ fontSize: 11, color: '#45525a', marginTop: 6 }}>Banca ao ligar o sistema: {formatBRL(baseBalance)}</div>}
        </div>

        <div style={{ background: 'linear-gradient(180deg, rgba(0,230,118,0.05), rgba(255,255,255,0.015))', border: '1px solid rgba(0,230,118,0.18)', borderRadius: 16, padding: 18, boxShadow: '0 0 40px rgba(0,230,118,0.05)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 11, color: '#9fb0b8', letterSpacing: '.1em', textTransform: 'uppercase', flex: 1 }}>Resultado da sessão</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <div className="animate-pulse" style={{ width: 6, height: 6, borderRadius: '50%', background: '#00e676' }} />
              <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 10, color: '#5fdca0', letterSpacing: '.06em' }}>LIVE</span>
            </div>
          </div>
          <div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 30, fontWeight: 700, color: resultColor, letterSpacing: '-.01em' }}>{resultUnavailable ? 'Aguardando' : formatSignedBRL(cardResult)}</div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: 10, marginTop: 16, paddingTop: 14, borderTop: '1px solid rgba(255,255,255,0.06)' }}>
            <div><div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 9, color: '#5c6970', letterSpacing: '.06em', textTransform: 'uppercase' }}>Operações</div><div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 17, fontWeight: 700, marginTop: 3 }}>{finishedCount}</div></div>
            <div><div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 9, color: '#5c6970', letterSpacing: '.06em', textTransform: 'uppercase' }}>Greens</div><div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 17, fontWeight: 700, marginTop: 3, color: '#00e676' }}>{wins}</div></div>
            <div><div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 9, color: '#5c6970', letterSpacing: '.06em', textTransform: 'uppercase' }}>Losses</div><div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 17, fontWeight: 700, marginTop: 3, color: '#ffcf6b' }}>{losses}</div></div>
            <div><div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 9, color: '#5c6970', letterSpacing: '.06em', textTransform: 'uppercase' }}>Acerto</div><div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 17, fontWeight: 700, marginTop: 3, color: '#00e676' }}>{hitRate}</div></div>
          </div>
        </div>

        {recentEntries && recentEntries.length > 0 && <div style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: 14, padding: '12px 16px' }}>
          <div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 10, color: '#7c8a93', letterSpacing: '.1em', textTransform: 'uppercase', marginBottom: 10 }}>Entradas recentes</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8, paddingBottom: 8, borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
            <div style={{ width: 7, flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0, fontFamily: 'ui-monospace, monospace', fontSize: 10, fontWeight: 700, color: '#aeb9bf', letterSpacing: '.08em', textTransform: 'uppercase' }}>Estratégia</div>
            <div style={{ flexShrink: 0, fontFamily: 'ui-monospace, monospace', fontSize: 10, fontWeight: 700, color: '#aeb9bf', letterSpacing: '.08em', textTransform: 'uppercase', textAlign: 'right' }}>Resultado</div>
            <div style={{ flexShrink: 0, minWidth: 66, textAlign: 'right', fontFamily: 'ui-monospace, monospace', fontSize: 10, fontWeight: 700, color: '#aeb9bf', letterSpacing: '.08em', textTransform: 'uppercase' }}>Lucro</div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {recentEntries.slice(0, 2).map((entry) => <div key={entry.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 7, height: 7, borderRadius: '50%', flexShrink: 0, background: entry.won ? '#00e676' : '#ffcf6b', boxShadow: entry.won ? '0 0 8px rgba(0,230,118,0.6)' : '0 0 8px rgba(255,207,107,0.5)' }} />
              <div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 13, fontWeight: 600, color: '#d4dde2', minWidth: 0, flex: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{entry.strategyName}</div>
              {entry.numbers.length > 0 && <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                {[...entry.numbers].reverse().map((hit, index) => <RouletteNumber key={entry.numbers.length - 1 - index} n={hit.number} size={24} highlight={hit.won} />)}
              </div>}
              <div style={{ fontFamily: 'ui-monospace, monospace', fontSize: 14, fontWeight: 700, flexShrink: 0, minWidth: 66, textAlign: 'right', color: entry.profit > 0 ? '#00e676' : entry.profit < 0 ? '#ffcf6b' : '#5c6970' }}>{formatSignedBRL(entry.profit)}</div>
            </div>)}
          </div>
        </div>}

        <div style={{
          position: 'relative', overflow: 'hidden',
          background: winActive ? 'linear-gradient(135deg, rgba(0,230,118,0.22), rgba(0,230,118,0.06))' : goalHit ? 'linear-gradient(135deg, rgba(0,230,118,0.16), rgba(0,230,118,0.05))' : active ? 'rgba(255,207,107,0.08)' : waiting ? 'linear-gradient(135deg, rgba(0,230,118,0.10), rgba(0,184,217,0.04))' : 'rgba(255,255,255,0.02)',
          border: winActive ? '1px solid rgba(0,230,118,0.85)' : goalHit ? '1px solid rgba(0,230,118,0.7)' : active ? '1px solid rgba(255,207,107,0.5)' : waiting ? '1px solid rgba(0,230,118,0.4)' : '1px solid rgba(255,255,255,0.06)',
          borderRadius: 16, padding: goalHit ? 18 : 16, display: 'flex', alignItems: 'center', gap: 12,
          animation: winActive ? 'operai-showcase-pop 0.5s cubic-bezier(.34,1.56,.64,1), operai-showcase-glow-success 1.6s ease-in-out 0.5s infinite' : goalHit ? 'operai-showcase-pop 0.5s cubic-bezier(.34,1.56,.64,1), operai-showcase-glow-success 1.6s ease-in-out 0.5s infinite' : active ? 'operai-showcase-glow 1.6s ease-in-out infinite' : waiting ? 'operai-showcase-glow-wait 2.2s ease-in-out infinite' : undefined,
        }}>
          {active && !goalHit && <div style={{ position: 'absolute', right: -8, top: '50%', transform: 'translateY(-50%)', zIndex: 0, pointerEvents: 'none', opacity: 0.92 }}><RouletteWheel size={82} /></div>}
          {goalHit && <div aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
            <div style={{ position: 'absolute', top: 0, bottom: 0, width: '55%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.14), transparent)', animation: 'operai-showcase-shine 2.6s ease-in-out 0.5s infinite' }} />
            {Array.from({ length: 10 }).map((_, i) => {
              const left = 8 + ((i * 37) % 92);
              const color = ['#00e676', '#ffd23f', '#5fdca0', '#eef3f0'][i % 4];
              const delay = (i % 5) * 0.18;
              const size = 4 + (i % 3) * 2;
              return <span key={i} style={{ position: 'absolute', left: `${left}%`, top: '38%', width: size, height: size, borderRadius: i % 2 === 0 ? '50%' : 2, background: color, opacity: 0, animation: `operai-showcase-confetti 1.5s ease-out ${0.5 + delay}s infinite` }} />;
            })}
          </div>}
          {waiting && <div aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', borderRadius: 16 }}>
            <div style={{ position: 'absolute', top: 0, bottom: 0, width: '45%', background: 'linear-gradient(90deg, transparent, rgba(0,230,118,0.12), transparent)', animation: 'operai-showcase-shine 2.8s ease-in-out infinite' }} />
          </div>}
          <div style={{ position: 'relative', zIndex: 1, width: goalHit ? 48 : 36, height: goalHit ? 48 : 36, borderRadius: goalHit ? 14 : 10, background: goalHit || winActive ? 'rgba(0,230,118,0.22)' : active ? 'rgba(255,207,107,0.16)' : waiting ? 'rgba(0,230,118,0.14)' : 'rgba(0,184,217,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            {goalHit && <span style={{ position: 'absolute', inset: 0, borderRadius: 14, border: '2px solid rgba(0,230,118,0.55)', animation: 'operai-showcase-ring 1.6s ease-out infinite' }} />}
            {waiting && <span style={{ position: 'absolute', inset: 0, borderRadius: 10, border: '2px solid rgba(0,230,118,0.5)', animation: 'operai-showcase-ring 1.8s ease-out infinite' }} />}
            {goalHit
              ? <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{ filter: 'drop-shadow(0 0 6px rgba(0,230,118,0.8))' }}>
                  <path d="M8 21h8M12 17v4M6 4h12v3a6 6 0 0 1-12 0V4Z" stroke={statusColor} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M6 5H4a2 2 0 0 0 0 4h1.2M18 5h2a2 2 0 0 1 0 4h-1.2" stroke={statusColor} strokeWidth={1.8} strokeLinecap="round" />
                </svg>
              : winActive
              ? <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#00e676" strokeWidth={2.4} style={{ filter: 'drop-shadow(0 0 6px rgba(0,230,118,0.8))' }}><path d="M20 6 9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" /></svg>
              : active
              ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={statusColor} strokeWidth={2} style={{ animation: 'operai-showcase-spin 0.9s linear infinite' }}><circle cx="12" cy="12" r="9" opacity={0.25} /><path d="M21 12a9 9 0 0 0-9-9" strokeLinecap="round" /></svg>
              : waiting
              ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#00e676" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" style={{ filter: 'drop-shadow(0 0 5px rgba(0,230,118,0.7))' }}><path d="M3 12h3l2.5-7 4 14 2.5-7H21" /></svg>
              : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={statusColor} strokeWidth={2}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 3" /></svg>}
          </div>
          <div style={{ position: 'relative', zIndex: 1, flex: 1, minWidth: 0, paddingRight: active && !goalHit ? 74 : 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ fontFamily: 'ui-monospace, monospace', fontSize: goalHit || winActive ? 16 : active || waiting ? 13 : 12, fontWeight: 700, color: winActive ? '#00e676' : statusColor, letterSpacing: goalHit || active || winActive || waiting ? '.03em' : undefined, textShadow: goalHit || winActive ? '0 0 16px rgba(0,230,118,0.55)' : waiting ? '0 0 12px rgba(0,230,118,0.35)' : undefined }}>{winActive ? 'GANHOU!' : statusLabel}{(active || waiting) && !goalHit && !winActive && <span className="animate-pulse">…</span>}</div>
              {winActive && winFlash?.number != null && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontFamily: 'ui-monospace, monospace', fontSize: 12, fontWeight: 800, color: '#00e676' }}>Saiu <RouletteNumber n={winFlash.number} size={24} highlight /></span>}
              {goalHit && stopWin != null && stopWin > 0 && <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 12, fontWeight: 700, color: '#0a0d16', background: '#00e676', padding: '2px 9px', borderRadius: 999, boxShadow: '0 0 14px rgba(0,230,118,0.6)' }}>+{formatBRL(stopWin)}</span>}
            </div>
            <div style={{ fontSize: 12, color: goalHit ? '#8fe6b4' : waiting ? '#5fdca0' : '#8a97a0', marginTop: goalHit ? 4 : 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{waiting ? 'Analisando ao vivo · aguardando o sinal confirmado' : strategyLabel + ' · ' + tableLabel}</div>
            {(triggerNumber != null || hitResults.length > 0) && <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 6, fontSize: 10, color: '#5c6970', fontFamily: 'ui-monospace, monospace' }}>
              {triggerNumber != null && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>Entrando depois do <RouletteNumber n={triggerNumber} size={20} /></span>}
              {hitResults.length > 0 && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>Resultado: {[...hitResults].reverse().map((result, index) => <RouletteNumber key={hitResults.length - 1 - index} n={result.number} size={22} highlight={result.won} />)}</span>}
            </div>}
            {liveStep && <div style={{ marginTop: 6, fontFamily: 'ui-monospace, monospace', fontSize: 11, color: liveStep.color ?? '#7c8a93', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{liveStep.text}</div>}
          </div>
        </div>
      </div>

      <div style={{ position: 'relative', padding: '14px 20px', textAlign: 'center', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
        <span style={{ fontFamily: 'ui-monospace, monospace', fontSize: 10, color: '#45525a', letterSpacing: '.12em' }}>OPERAI.LAT · INTELIGÊNCIA PARA DECISÕES EM TEMPO REAL</span>
      </div>
    </div>
  );
}

export type AutoRoletaShowcaseProps = AutoRoletaShowcaseContentProps & {
  open: boolean;
  onClose: () => void;
};

export function AutoRoletaShowcase({ open, onClose, ...content }: AutoRoletaShowcaseProps) {
  if (!open) return null;

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 100, background: '#05070a' }} className="font-sans" role="dialog" aria-modal="true" aria-label="Vitrine ao vivo">
      <div style={{
        position: 'absolute', inset: 0,
        background: 'radial-gradient(900px 500px at 50% -10%, rgba(0,255,136,0.08), transparent 60%)',
      }} />
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        backgroundImage: 'linear-gradient(rgba(0,255,136,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,136,0.035) 1px, transparent 1px)',
        backgroundSize: '28px 28px',
      }} />

      <button type="button" onClick={onClose} aria-label="Fechar vitrine" style={{ position: 'absolute', top: 18, right: 18, zIndex: 2, width: 36, height: 36, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)' }}>
        <X className="h-4 w-4" style={{ color: '#eef3f0' }} />
      </button>

      <AutoRoletaShowcaseContent {...content} />
    </div>
  );
}
