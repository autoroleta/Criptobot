import { useEffect, useState, useRef } from 'react';
import { cn } from '@/lib/utils';
import { useRoletaT } from '@/i18n/RoletaI18nContext';

interface RoletaHackingOverlayProps {
  isVisible: boolean;
  onComplete: () => void;
  selectedCasinoName?: string;
  analyzedRounds?: number;
  liveNumbers?: number[];
  /** Nome do croupier/dealer do último resultado da mesa */
  dealerName?: string;
  /** true = mesa automática (sem croupier humano) */
  isAutomatic?: boolean;
  /** true = não exibir números reais da mesa na animação (modo influencer) */
  hideLiveNumbers?: boolean;
  /** Variante do jogo: roleta (padrão) ou BacBo */
  variant?: 'roulette' | 'bacbo';
  /** Rótulos dos últimos resultados (usado no BacBo: B/P/T) */
  liveLabels?: string[];
  /** true = segura o sinal até a rodada de confirmação terminar (Automato ligado) */
  waitForRound?: boolean;
  /** Muda a cada novo resultado da mesa; usado para detectar o fim da rodada */
  roundToken?: string | number | null;
}


function getTerminalSteps(isAutomatic: boolean, variant: 'roulette' | 'bacbo' = 'roulette'): string[] {
  if (variant === 'bacbo') {
    return [
      'Importando dados da {roleta}…',
      'Verificando {rodadas} rodadas{ultimos}',
      'Mapeando Banker / Player / Tie…',
      'Analisando sequências e alternâncias',
      'Confirmando proteção no empate',
      'Encontrando e Cruzando padrões…',
      'Tendência detectada!',
    ];
  }
  return [
    'Importando dados da {roleta}…',
    'Verificando {rodadas} rodadas{ultimos}',
    isAutomatic ? 'Identificando padrão de rotação…' : 'Identificando Croupier…',
    'Direção e velocidade da bolinha',
    'Confirmando força de lançamento',
    'Encontrando e Cruzando padrões…',
    'Tendência detectada!',
  ];
}

function getRandomAnalyzedRounds(): number {
  return Math.floor(Math.random() * (99983 - 99747 + 1)) + 99747;
}


const STEP_DURATIONS = [1600, 1700, 1400, 1700, 1500, 1300, 1200];
const STEP_PROGRESS = [14, 28, 42, 56, 70, 84, 100];

function getHudIndicators(isAutomatic: boolean, variant: 'roulette' | 'bacbo' = 'roulette') {
  if (variant === 'bacbo') {
    return [
      { label: 'CARGA', stepIndex: 0 },
      { label: 'ANÁLISE', stepIndex: 2 },
      { label: 'PADRÃO', stepIndex: 2 },
      { label: 'SEQUÊNCIA', stepIndex: 3 },
      { label: 'PROTEÇÃO', stepIndex: 4 },
      { label: 'SINAL', stepIndex: 6 },
    ];
  }
  return [
    { label: 'CARGA', stepIndex: 0 },
    { label: 'ANÁLISE', stepIndex: 2 },
    { label: isAutomatic ? 'ROTAÇÃO' : 'CROUPIER', stepIndex: 2 },
    { label: 'VELOCIDADE', stepIndex: 3 },
    { label: 'FORÇA', stepIndex: 4 },
    { label: 'SINAL', stepIndex: 6 },
  ];
}


const LEFT_LOGS = [
  '> INICIALIZANDO_SOCKET...',
  '> HANDSHAKE_REQUEST_SENT',
  '> IP: 192.168.1.104',
  '> BYPASSING_FIREWALL_V4',
  '> SALT: 0x88AF2C',
  '> BUFFER_OVERFLOW_DETECTED',
  '> INJECTING_PAYLOAD...',
  '> ACCESS_GRANTED',
  '> FETCHING_TABLE_SEED',
  '> ENCRYPTING_TUNNEL',
  '> TUNNEL_ESTABLISHED',
  '> SYNCING_ROULETTE_STREAM',
  '> CROUPIER_HANDSHAKE_OK',
  '> PREDICTIVE_ARRAY_READY',
];

const RIGHT_LOGS = [
  'UDP_PACKET: RECV [256B]',
  'LATENCY: 12ms',
  'CRC_CHECK: OK',
  'SEQUENCE: #9921',
  'THROUGHPUT: 1.2 GB/S',
  'VECTOR_CALC: COMPLETED',
  'PARITY_ERROR: NONE',
  'RE-ROUTING_NODE_7',
  'TRACERT: HOPS=14',
  'STATUS: INTERCEPTING',
  'UDP_PACKET: RECV [128B]',
  'LATENCY: 14ms',
  'CRC_CHECK: OK',
  'SEQUENCE: #9922',
];

const RED_NUMBERS = new Set([1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36]);

/** Linhas de log geradas com os números reais que chegaram da mesa */
function buildRealLogs(nums: number[]): string[] {
  if (nums.length < 3) return [];
  const sample = nums.slice(0, 40);
  const reds = sample.filter(n => RED_NUMBERS.has(n)).length;
  const blacks = sample.filter(n => n !== 0 && !RED_NUMBERS.has(n)).length;
  const total = reds + blacks || 1;
  const redPct = Math.round((reds / total) * 100);
  const dozens = [0, 0, 0];
  sample.forEach(n => { if (n > 0) dozens[Math.floor((n - 1) / 12)]++; });
  const hotDozen = dozens.indexOf(Math.max(...dozens)) + 1;
  const cols = [0, 0, 0];
  sample.forEach(n => { if (n > 0) cols[(n - 1) % 3]++; });
  const hotCol = cols.indexOf(Math.max(...cols)) + 1;

  return [
    `> STREAM_LIVE: ${nums.slice(0, 8).join(' · ')}`,
    `> ULTIMO_NUMERO: ${nums[0]}`,
    `> AMOSTRA_REAL: ${sample.length} RODADAS`,
    `> COR_DOMINANTE: ${redPct >= 50 ? 'VERMELHO' : 'PRETO'} ${redPct >= 50 ? redPct : 100 - redPct}%`,
    `> DUZIA_QUENTE: ${hotDozen}ª`,
    `> COLUNA_QUENTE: ${hotCol}ª`,
  ];
}

export function RoletaHackingOverlay({ isVisible, onComplete, selectedCasinoName, analyzedRounds: analyzedRoundsProp, liveNumbers = [], dealerName, isAutomatic = false, hideLiveNumbers = false, variant = 'roulette', liveLabels = [], waitForRound = false, roundToken = null }: RoletaHackingOverlayProps) {
  const t = useRoletaT();
  const isBacbo = variant === 'bacbo';
  const roletaName = selectedCasinoName || (isBacbo ? 'BacBo Evolution' : 'Roleta Brasileira');
  const analyzedRounds = analyzedRoundsProp ?? 99747;
  const visibleNumbers = hideLiveNumbers ? [] : liveNumbers;
  const visibleLabels = hideLiveNumbers ? [] : liveLabels;
  const ultimos = isBacbo
    ? (visibleLabels.length >= 3 ? ` · ${t('últimos')}: ${visibleLabels.slice(0, 5).join(', ')}` : '')
    : (visibleNumbers.length >= 3 ? ` · ${t('últimos')}: ${visibleNumbers.slice(0, 5).join(', ')}` : '');

  const BASE_TERMINAL_STEPS = getTerminalSteps(isAutomatic, variant);
  const TERMINAL_STEPS = BASE_TERMINAL_STEPS.map(step =>
    t(step)
      .replace('{roleta}', roletaName)
      .replace('{rodadas}', analyzedRounds.toLocaleString('pt-BR'))
      .replace('{ultimos}', ultimos)
  );

  const HUD_INDICATORS = getHudIndicators(isAutomatic, variant).map(ind => ({ ...ind, label: t(ind.label) }));

  const realLogs = isBacbo
    ? (visibleLabels.length >= 3
        ? [
            `> STREAM_LIVE: ${visibleLabels.slice(0, 10).join(' · ')}`,
            `> ULTIMO_RESULTADO: ${visibleLabels[0]}`,
            `> AMOSTRA_REAL: ${visibleLabels.length} RODADAS`,
          ]
        : [])
    : buildRealLogs(visibleNumbers);


  const [currentStep, setCurrentStep] = useState(-1);

  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [progress, setProgress] = useState(0);
  const [displayedProgress, setDisplayedProgress] = useState(0);
  const [stepsDone, setStepsDone] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [isFlashing, setIsFlashing] = useState(false);
  const [typedTexts, setTypedTexts] = useState<string[]>([]);
  const timeouts = useRef<ReturnType<typeof setTimeout>[]>([]);
  // Espera pela rodada de confirmação (usado quando o Automato está ligado)
  const [roundArrived, setRoundArrived] = useState(false);
  const baselineRoundRef = useRef<string | number | null>(null);
  const roundTokenRef = useRef<string | number | null>(roundToken);
  roundTokenRef.current = roundToken;

  // Cleanup when overlay closes
  useEffect(() => {
    if (!isVisible) {
      timeouts.current.forEach(clearTimeout);
      timeouts.current = [];
      setCurrentStep(-1);
      setCompletedSteps([]);
      setProgress(0);
      setDisplayedProgress(0);
      setStepsDone(false);
      setIsComplete(false);
      setIsFlashing(false);
      setTypedTexts([]);
      setRoundArrived(false);
    }
  }, [isVisible]);

  // Marca o resultado que já estava na tela quando a análise começou
  useEffect(() => {
    if (!isVisible) return;
    baselineRoundRef.current = roundTokenRef.current;
    setRoundArrived(false);
  }, [isVisible]);

  // Quando as etapas terminam, recalibra: a rodada de confirmação é a que
  // está girando agora. Assim a espera nunca é satisfeita por um resultado
  // que chegou durante a animação.
  useEffect(() => {
    if (!isVisible || !waitForRound || !stepsDone) return;
    baselineRoundRef.current = roundTokenRef.current;
    setRoundArrived(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isVisible, waitForRound, stepsDone]);

  // A rodada de confirmação terminou quando chega um resultado novo
  useEffect(() => {
    if (!isVisible || !waitForRound || !stepsDone) return;
    if (roundToken !== null && roundToken !== baselineRoundRef.current) setRoundArrived(true);
  }, [isVisible, waitForRound, stepsDone, roundToken]);


  // Segurança: se a mesa demorar demais, libera o sinal mesmo assim
  useEffect(() => {
    if (!isVisible || !waitForRound || roundArrived) return;
    const guard = setTimeout(() => setRoundArrived(true), 180_000);
    return () => clearTimeout(guard);
  }, [isVisible, waitForRound, roundArrived]);

  const waitingRound = waitForRound && stepsDone && !roundArrived;

  // Main animation sequence
  useEffect(() => {
    if (!isVisible) return;

    let elapsed = 0;

    TERMINAL_STEPS.forEach((_, stepIndex) => {
      const startAt = elapsed;
      const duration = STEP_DURATIONS[stepIndex];
      elapsed += duration;

      const t1 = setTimeout(() => {
        setCurrentStep(stepIndex);
        setProgress(STEP_PROGRESS[stepIndex]);
        // Start typing effect
        const text = TERMINAL_STEPS[stepIndex];
        let charIndex = 0;
        const typeInterval = setInterval(() => {
          charIndex++;
          setTypedTexts(prev => {
            const next = [...prev];
            next[stepIndex] = text.slice(0, charIndex);
            return next;
          });
          if (charIndex >= text.length) clearInterval(typeInterval);
        }, 45);
      }, startAt);

      const t2 = setTimeout(() => {
        setCompletedSteps(prev => [...prev, stepIndex]);
      }, elapsed - 80);

      timeouts.current.push(t1, t2);
    });

    // Fim das etapas: tempo fixo, encerra sempre
    const tEnd = setTimeout(() => {
      setStepsDone(true);
    }, elapsed);
    timeouts.current.push(tEnd);

    return () => timeouts.current.forEach(clearTimeout);
  }, [isVisible, onComplete]);

  // Conclusão: assim que as etapas acabam, flash verde e onComplete
  // Com o Automato ligado, só conclui depois que a rodada de confirmação encerra.
  useEffect(() => {
    if (!isVisible || !stepsDone || waitingRound) return;
    setProgress(100);
    setIsComplete(true);
    setIsFlashing(true);
    const tFlash = setTimeout(() => setIsFlashing(false), 300);
    const tComplete = setTimeout(() => onComplete(), 400);
    return () => {
      clearTimeout(tFlash);
      clearTimeout(tComplete);
    };
  }, [isVisible, stepsDone, waitingRound, onComplete]);

  // Smooth progress counter
  useEffect(() => {
    if (displayedProgress >= progress) return;
    const interval = setInterval(() => {
      setDisplayedProgress(prev => {
        if (prev >= progress) { clearInterval(interval); return prev; }
        return Math.min(prev + 1, progress);
      });
    }, 360);
    return () => clearInterval(interval);
  }, [progress, displayedProgress]);

  if (!isVisible) return null;

  const wheelColor = isComplete ? '#22c55e' : '#a5e3ff';
  const glowColor = isComplete ? 'rgba(34,197,94,0.6)' : 'rgba(125,211,252,0.6)';
  const accentColor = isComplete ? '#22c55e' : '#4ade80';

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex items-center justify-center',
        isFlashing && 'animate-hud-flash'
      )}
    >
      <style>{`
        @keyframes terminal-scroll {
          0% { transform: translateY(0); }
          100% { transform: translateY(-50%); }
        }
        @keyframes terminal-scroll-reverse {
          0% { transform: translateY(-50%); }
          100% { transform: translateY(0); }
        }
        @keyframes scanline-slide {
          0% { transform: translateY(-100%); }
          100% { transform: translateY(100vh); }
        }
        .terminal-scroll-left {
          animation: terminal-scroll 24s linear infinite;
        }
        .terminal-scroll-right {
          animation: terminal-scroll-reverse 28s linear infinite;
        }
        .scanline-bar {
          animation: scanline-slide 6s linear infinite;
        }
      `}</style>

      {/* Deep black backdrop */}
      <div className="absolute inset-0 bg-black" />

      {/* Terminal grid background */}
      <div
        className="absolute inset-0 opacity-15 pointer-events-none"
        style={{
          backgroundImage: `
            linear-gradient(to right, rgba(34,197,94,0.10) 1px, transparent 1px),
            linear-gradient(to bottom, rgba(34,197,94,0.10) 1px, transparent 1px)
          `,
          backgroundSize: '50px 50px',
        }}
      />

      {/* Green vignette */}
      <div
        className="absolute inset-0 pointer-events-none animate-vignette-pulse"
        style={{
          background: 'radial-gradient(ellipse at center, transparent 40%, rgba(34,197,94,0.14) 100%)',
        }}
      />

      {/* Scrolling terminal logs — left */}
      <div className="absolute left-3 top-0 bottom-0 w-40 lg:w-56 text-[9px] lg:text-[10px] text-green-500/50 overflow-hidden pointer-events-none select-none hidden sm:block">
        <div className="terminal-scroll-left space-y-1 py-4">
          {[...realLogs, ...LEFT_LOGS, ...realLogs, ...LEFT_LOGS].map((line, i) => (
            <p key={i} className="whitespace-nowrap">{line}</p>
          ))}
        </div>
      </div>

      {/* Scrolling terminal logs — right */}
      <div className="absolute right-3 top-0 bottom-0 w-40 lg:w-56 text-[9px] lg:text-[10px] text-green-500/50 overflow-hidden pointer-events-none select-none hidden sm:block text-right">
        <div className="terminal-scroll-right space-y-1 py-4">
          {[...RIGHT_LOGS, ...RIGHT_LOGS].map((line, i) => (
            <p key={i} className="whitespace-nowrap">{line}</p>
          ))}
        </div>
      </div>

      {/* Scanline */}
      <div
        className="absolute left-0 right-0 h-16 pointer-events-none scanline-bar"
        style={{
          background: 'linear-gradient(to bottom, transparent, rgba(34,197,94,0.08), transparent)',
        }}
      />

      {/* HUD corner decorations */}
      <div className="absolute top-4 left-4 w-20 h-20 border-l-2 border-t-2 transition-colors duration-300 border-green-500/70" />
      <div className="absolute top-4 right-4 w-20 h-20 border-r-2 border-t-2 transition-colors duration-300 border-green-500/70" />
      <div className="absolute bottom-4 left-4 w-20 h-20 border-l-2 border-b-2 transition-colors duration-300 border-green-500/70" />
      <div className="absolute bottom-4 right-4 w-20 h-20 border-r-2 border-b-2 transition-colors duration-300 border-green-500/70" />

      {/* Top HUD label */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1">
        <span
          className="font-mono text-xs tracking-[0.4em] font-bold"
          style={{ color: accentColor, textShadow: `0 0 10px ${glowColor}` }}
        >
          {isBacbo ? 'IA BACBO v3.1' : 'IA ROLETA v3.1'}
        </span>
        <div className="flex gap-1">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="w-1 h-1 rounded-full animate-pulse bg-green-500" style={{ animationDelay: `${i * 0.2}s` }} />
          ))}
        </div>
      </div>

      {/* HUD status indicators — top row */}
      <div className="absolute top-14 left-1/2 -translate-x-1/2 flex gap-4">
        {HUD_INDICATORS.map((ind) => {
          const done = completedSteps.includes(ind.stepIndex);
          const active = currentStep === ind.stepIndex;
          return (
            <div key={ind.label} className="flex flex-col items-center gap-0.5">
              <div
                className={cn(
                  "w-2 h-2 rounded-full transition-all duration-300",
                  done ? "bg-green-500 shadow-lg" : active ? "bg-yellow-400 animate-pulse" : "bg-gray-700"
                )}
                style={done ? { boxShadow: '0 0 8px #22c55e' } : {}}
              />
              <span className="font-mono text-[8px] tracking-widest" style={{ color: done ? '#22c55e' : active ? '#facc15' : '#555' }}>
                {ind.label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Main content */}
      <div className="relative z-10 w-full max-w-sm px-4 flex flex-col items-center gap-4">

        {/* SVG Roulette Wheel */}
        <div className="relative flex items-center justify-center" style={{ width: 160, height: 160 }}>
          {/* Radar rings */}
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="absolute rounded-full border animate-radar-ping"
              style={{
                width: 160 + i * 30,
                height: 160 + i * 30,
                borderColor: isComplete ? 'rgba(34,197,94,0.3)' : 'rgba(125,211,252,0.35)',
                animationDelay: `${i * 0.6}s`,
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
              }}
            />
          ))}

          {/* Wheel SVG */}
          <svg
            viewBox="0 0 120 120"
            width={140}
            height={140}
            className="animate-spin-slow"
            style={{ filter: `drop-shadow(0 0 12px ${glowColor}) drop-shadow(0 0 24px ${glowColor})` }}
          >
            {/* Outer ring */}
            <circle cx="60" cy="60" r="58" fill="none" stroke={wheelColor} strokeWidth="2" opacity="0.9" />
            <circle cx="60" cy="60" r="52" fill="none" stroke={wheelColor} strokeWidth="0.5" opacity="0.4" />

            {/* Sector dividers - 18 sectors */}
            {Array.from({ length: 18 }, (_, i) => {
              const angle = (i / 18) * Math.PI * 2;
              const x1 = 60 + 10 * Math.cos(angle);
              const y1 = 60 + 10 * Math.sin(angle);
              const x2 = 60 + 56 * Math.cos(angle);
              const y2 = 60 + 56 * Math.sin(angle);
              return (
                <line
                  key={i}
                  x1={x1} y1={y1} x2={x2} y2={y2}
                  stroke={wheelColor}
                  strokeWidth={i % 3 === 0 ? "1.5" : "0.5"}
                  opacity={i % 3 === 0 ? 0.9 : 0.4}
                />
              );
            })}

            {/* Sector fills alternating */}
            {Array.from({ length: 18 }, (_, i) => {
              const startAngle = (i / 18) * Math.PI * 2 - Math.PI / 2;
              const endAngle = ((i + 1) / 18) * Math.PI * 2 - Math.PI / 2;
              const r = 52;
              const x1 = 60 + r * Math.cos(startAngle);
              const y1 = 60 + r * Math.sin(startAngle);
              const x2 = 60 + r * Math.cos(endAngle);
              const y2 = 60 + r * Math.sin(endAngle);
              return (
                <path
                  key={i}
                  d={`M 60 60 L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`}
                  fill={i % 2 === 0 ? (isComplete ? 'rgba(34,197,94,0.15)' : 'rgba(125,211,252,0.12)') : 'rgba(0,0,0,0.3)'}
                  stroke="none"
                />
              );
            })}

            {/* Number labels on 6 sectors */}
            {[0, 3, 6, 9, 12, 15].map((i) => {
              const angle = (i / 18) * Math.PI * 2 - Math.PI / 2;
              const r = 44;
              const x = 60 + r * Math.cos(angle);
              const y = 60 + r * Math.sin(angle);
              const nums = isBacbo ? ['B', 'P', 'T', 'B', 'P', 'T'] : ['0', '7', '14', '21', '28', '35'];
              return (
                <text
                  key={i}
                  x={x} y={y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fontSize="5"
                  fill={wheelColor}
                  opacity="0.8"
                  fontFamily="monospace"
                >
                  {nums[i / 3]}
                </text>
              );
            })}

            {/* Inner hub rings */}
            <circle cx="60" cy="60" r="12" fill="black" stroke={wheelColor} strokeWidth="1.5" opacity="0.9" />
            <circle cx="60" cy="60" r="8" fill="none" stroke={wheelColor} strokeWidth="0.8" opacity="0.6" />

            {/* Center dot pulsing effect via animated circle */}
            <circle cx="60" cy="60" r="4" fill={wheelColor} opacity="1">
              <animate attributeName="r" values="3;5;3" dur="1.2s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="1;0.5;1" dur="1.2s" repeatCount="indefinite" />
            </circle>
          </svg>
        </div>

        {/* Aguardando a rodada de confirmação (Automato ligado) */}
        {waitingRound && (
          <div className="text-center">
            <span
              className="font-mono text-base sm:text-lg font-black tracking-widest animate-pulse"
              style={{ color: '#facc15', textShadow: '0 0 14px rgba(250,204,21,0.7)' }}
            >
              {t('AGUARDANDO RODADA DE CONFIRMAÇÃO')}
            </span>
            <p className="mt-1 font-mono text-[10px] text-gray-400 tracking-wider">
              {t('O sinal é liberado assim que o resultado desta rodada sair.')}
            </p>
          </div>
        )}

        {/* Completion text */}
        {isComplete && (
          <div className="text-center animate-bounce-in">
            <span
              className="font-mono text-2xl font-black tracking-widest"
              style={{ color: '#22c55e', textShadow: '0 0 20px #22c55e, 0 0 40px #22c55e' }}
            >
              ✓ {t('SINAL GERADO!')}
            </span>
          </div>
        )}

        {/* Terminal lines */}
        <div className="w-full space-y-1.5 font-mono text-xs">
          {TERMINAL_STEPS.map((text, i) => {
            const done = completedSteps.includes(i);
            const active = currentStep === i && !done;
            const visible = currentStep >= i;
            if (!visible) return null;
            // Etapa de identificação: croupier (ao vivo) ou padrão de rotação (automática)
            const isCroupierStep = i === 2 && !isBacbo;
            const croupierIdentified = isCroupierStep && done && dealerName && !isAutomatic;
            const rotationIdentified = isCroupierStep && done && isAutomatic;
            const displayText = croupierIdentified
              ? `${t('Croupier identificado')}: ${dealerName}`
              : rotationIdentified
                ? t('Padrão de rotação identificado')
                : (typedTexts[i] || '');
            return (
              <div key={i} className="flex items-start gap-2">
                {/* Status badge */}
                <span
                  className={cn(
                    "shrink-0 text-[10px] font-bold tracking-wider mt-0.5",
                    done ? "text-green-400" : "text-yellow-400 animate-pulse"
                  )}
                >
                  {done ? '[ OK ]' : '[...]'}
                </span>
                {/* Typed text */}
                <span className={cn("leading-relaxed", (croupierIdentified || rotationIdentified) ? "text-green-300 font-semibold" : "text-gray-300")}>
                  {displayText}
                  {active && <span className="animate-pulse text-green-400">█</span>}
                </span>
              </div>
            );
          })}
        </div>

        {/* Segmented progress bar */}
        <div className="w-full space-y-1.5">
          <div className="flex gap-0.5 w-full">
            {Array.from({ length: 25 }, (_, i) => {
              const threshold = (i + 1) * 4;
              const lit = displayedProgress >= threshold;
              const pct = i / 25;
              const barColor = isComplete
                ? '#22c55e'
                : pct < 0.4
                  ? '#15803d'
                  : pct < 0.7
                    ? '#22c55e'
                    : '#86efac';
              return (
                <div
                  key={i}
                  className="h-3 flex-1 rounded-sm transition-all duration-100"
                  style={{
                    backgroundColor: lit ? barColor : 'rgba(255,255,255,0.06)',
                    boxShadow: lit ? `0 0 6px ${barColor}` : 'none',
                  }}
                />
              );
            })}
          </div>
          {/* Counter */}
          <div className="flex justify-between items-center">
            <span className="font-mono text-[10px] text-gray-500 tracking-widest">{t('PROGRESSO')}</span>
            <span
              className="font-mono text-lg font-black tabular-nums"
              style={{
                color: isComplete ? '#22c55e' : '#4ade80',
                textShadow: `0 0 10px ${glowColor}`,
              }}
            >
              {displayedProgress}%
            </span>
          </div>
        </div>
      </div>

      {/* Bottom scan line */}
      <div
        className="absolute bottom-8 left-1/2 -translate-x-1/2 font-mono text-[9px] tracking-[0.5em] opacity-40"
        style={{ color: accentColor }}
      >
        {isBacbo ? 'SYS://IA.BACBO/CRACK' : 'SYS://IA.ROLETA/CRACK'}
      </div>
    </div>
  );
}
