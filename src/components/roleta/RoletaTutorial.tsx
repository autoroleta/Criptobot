import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';
import { useRoletaT } from '@/i18n/RoletaI18nContext';

interface TutorialStep {
  targetId: string;
  title: string;
  description: string;
}

const STEPS: TutorialStep[] = [
  {
    targetId: 'roleta-step-casino',
    title: '1º — Escolha a mesa de roleta',
    description:
      'Toque na mesa de roleta que você quer operar. Ela vai abrir em uma janela separada para você deixar pronta.',
  },
  {
    targetId: 'roleta-step-betarea',
    title: '2º — Escolha no que gerar o sinal',
    description:
      'Selecione o tipo de aposta que a IA vai analisar: Meia mesa, Dúzia coluna seca, Dúzia coluna dupla ou Números exatos + vizinhos.',
  },
  {
    targetId: 'roleta-step-chips',
    title: '3º — Escolha com quantas fichas jogar',
    description:
      'Defina quantos números o sinal vai cobrir: de 2 até 30 fichas. Quanto mais fichas, mais números cobertos — sem repetir ficha no mesmo número.',
  },
  {
    targetId: 'roleta-step-play',
    title: '4º — Clique em JOGAR AGORA',
    description:
      'O sistema conecta na mesa e analisa milhares de rodadas em tempo real. Aguarde o scanner terminar.',
  },
  {
    targetId: 'roleta-step-result',
    title: '5º — Veja a entrada indicada',
    description:
      'O resultado aparece aqui em destaque. Faça a aposta exatamente como indicado, direto na mesa de roleta que você abriu no passo 1.',
  },
];

const STORAGE_KEY = 'roleta_tutorial_seen';
const PADDING = 8;

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface RoletaTutorialProps {
  forceOpen?: boolean;
  disabled?: boolean;
  onClose?: () => void;
}

function findVisibleTarget(id: string): HTMLElement | null {
  const els = document.querySelectorAll<HTMLElement>(`[data-tutorial="${id}"]`);
  for (const el of Array.from(els)) {
    if (el.offsetParent !== null || el.getClientRects().length > 0) return el;
  }
  return null;
}

export function RoletaTutorial({ forceOpen, disabled, onClose }: RoletaTutorialProps) {
  const t = useRoletaT();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);

  const measure = useCallback(() => {
    const el = findVisibleTarget(STEPS[step].targetId);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({
      top: r.top - PADDING,
      left: r.left - PADDING,
      width: r.width + PADDING * 2,
      height: r.height + PADDING * 2,
    });
  }, [step]);

  // Auto-open on first visit (only when no blocking modal is up)
  useEffect(() => {
    if (disabled) return;
    try {
      if (!localStorage.getItem(STORAGE_KEY)) {
        const t = setTimeout(() => setOpen(true), 800);
        return () => clearTimeout(t);
      }
    } catch {
      /* ignore */
    }
  }, [disabled]);

  // If a blocking screen (ex.: trial lock) appears while the tutorial is open, close it.
  useEffect(() => {
    if (disabled && open) setOpen(false);
  }, [disabled, open]);

  useEffect(() => {
    if (forceOpen) {
      setStep(0);
      setOpen(true);
    }
  }, [forceOpen]);

  useEffect(() => {
    if (!open) return;
    const el = findVisibleTarget(STEPS[step].targetId);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const t = setTimeout(measure, 350);
    const t2 = setTimeout(measure, 900);
    const onResize = () => measure();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      clearTimeout(t);
      clearTimeout(t2);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [open, step, measure]);

  const close = () => {
    setOpen(false);
    try {
      localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      /* ignore */
    }
    onClose?.();
  };

  if (!open) return null;

  const isLast = step === STEPS.length - 1;
  const tooltipWidth = 320;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  let tooltipStyle: React.CSSProperties = { bottom: 24, left: '50%', transform: 'translateX(-50%)' };
  if (rect) {
    const left = Math.min(Math.max(rect.left + rect.width / 2 - tooltipWidth / 2, 12), vw - tooltipWidth - 12);
    const spaceBelow = vh - (rect.top + rect.height);
    tooltipStyle =
      spaceBelow > 200
        ? { top: rect.top + rect.height + 14, left }
        : { top: Math.max(rect.top - 200, 12), left };
  }

  return createPortal(
    <div className="fixed inset-0 z-[100]">
      {/* Backdrop with spotlight hole */}
      {rect ? (
        <div
          className="absolute rounded-xl border-2 border-amber-400 shadow-[0_0_0_9999px_rgba(0,0,0,0.82)] shadow-amber-400/40 transition-all duration-300 pointer-events-none"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            boxShadow: '0 0 0 9999px rgba(0,0,0,0.82), 0 0 24px 4px rgba(251,191,36,0.45)',
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/82" style={{ background: 'rgba(0,0,0,0.82)' }} />
      )}

      {/* Tooltip card */}
      <div
        className="absolute w-[320px] max-w-[calc(100vw-24px)] rounded-xl border border-amber-400/50 bg-zinc-950 p-4 shadow-2xl transition-all duration-300"
        style={tooltipStyle}
      >
        <button
          onClick={close}
          className="absolute top-2 right-2 text-zinc-500 hover:text-zinc-300 transition-colors"
          aria-label={t('Fechar tutorial')}
        >
          <X className="w-4 h-4" />
        </button>

        <p className="text-amber-400 font-black text-sm font-['Orbitron'] mb-1.5 pr-5">
          {t(STEPS[step].title)}
        </p>
        <p className="text-zinc-300 text-xs leading-relaxed mb-4">{t(STEPS[step].description)}</p>

        <div className="flex items-center justify-between">
          {/* Progress dots */}
          <div className="flex gap-1.5">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === step ? 'w-5 bg-amber-400' : i < step ? 'w-1.5 bg-amber-400/60' : 'w-1.5 bg-zinc-700'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                onClick={() => setStep(step - 1)}
                className="flex items-center gap-1 text-xs font-bold text-zinc-400 hover:text-zinc-200 px-2 py-1.5 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                {t('Voltar')}
              </button>
            )}
            {step === 0 && (
              <button
                onClick={close}
                className="text-xs font-bold text-zinc-500 hover:text-zinc-300 px-2 py-1.5 transition-colors"
              >
                {t('Pular')}
              </button>
            )}
            <button
              onClick={() => (isLast ? close() : setStep(step + 1))}
              className="flex items-center gap-1 text-xs font-black bg-amber-500 hover:bg-amber-400 text-zinc-950 px-4 py-2 rounded-lg transition-colors"
            >
              {isLast ? t('ENTENDI!') : t('PRÓXIMO')}
              {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
