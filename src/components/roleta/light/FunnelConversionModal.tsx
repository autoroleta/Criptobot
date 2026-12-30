import { useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Loader2, Wallet } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export type DepositCheckReason = 'insufficient' | 'no_id' | 'verify_unavailable' | 'error';
export type DepositCheckResult = {
  ok: boolean;
  reason?: DepositCheckReason;
  total?: number;  // já depositado, em BRL
  minimo?: number; // mínimo exigido, em BRL
  message?: string;
};

const brl = (v: number) => `R$ ${Number(v || 0).toFixed(2).replace('.', ',')}`;

type Status =
  | { kind: 'idle' }
  | { kind: 'checking' }
  | { kind: 'no_deposit'; minimo: number }
  | { kind: 'partial'; total: number; minimo: number }
  | { kind: 'blocked'; title: string; text: string };

export function FunnelConversionModal({
  open,
  onOpenChange,
  onRecharge,
  onConfirmDeposit,
  minimo = 50,
}: {
  open: boolean;
  onOpenChange: (value: boolean) => void;
  onRecharge: () => void;
  onConfirmDeposit: () => Promise<DepositCheckResult>;
  minimo?: number;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const checking = status.kind === 'checking';

  const confirm = async () => {
    setStatus({ kind: 'checking' });
    try {
      const r = await onConfirmDeposit();
      if (r.ok) {
        setStatus({ kind: 'idle' });
        return; // o componente pai fecha o modal
      }
      const min = Number(r.minimo || minimo);
      const total = Number(r.total || 0);
      if (r.reason === 'insufficient') {
        setStatus(total > 0 ? { kind: 'partial', total, minimo: min } : { kind: 'no_deposit', minimo: min });
      } else if (r.reason === 'no_id') {
        setStatus({ kind: 'blocked', title: 'Conta 1win não vinculada', text: 'Fale com o suporte para vincular sua conta antes de verificar o depósito.' });
      } else {
        setStatus({ kind: 'blocked', title: 'Verificação indisponível', text: 'Não foi possível consultar a 1win. Tente verificar novamente em instantes.' });
      }
    } catch {
      setStatus({ kind: 'blocked', title: 'Verificação indisponível', text: 'Tente verificar novamente em instantes.' });
    }
  };

  const depositMinimum = status.kind === 'partial' || status.kind === 'no_deposit' ? status.minimo : minimo;

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!checking) onOpenChange(value); }}>
      <DialogContent
        className="roleta-theme max-w-sm gap-0 rounded-2xl border-sky-300/20 bg-[#0a1421] p-0 font-sans text-slate-50 shadow-2xl sm:rounded-2xl sm:p-0"
        onOpenAutoFocus={(event) => {
          if (titleRef.current) {
            event.preventDefault();
            titleRef.current.focus({ preventScroll: true });
          }
        }}
      >
        <DialogHeader className="relative space-y-2 bg-gradient-to-br from-[#133151] via-[#102033] to-[#0a1421] px-5 pb-5 pt-6 text-left sm:px-7 sm:pt-7">
          <span className="self-start rounded-full border border-sky-300/20 bg-sky-300/10 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-sky-200">
            Modos Demo e Real
          </span>
          <DialogTitle ref={titleRef} tabIndex={-1} className="font-display text-[28px] font-semibold leading-tight tracking-tight focus:outline-none sm:text-[32px]">
            Ganhe 7 dias de uso grátis do OperAI
          </DialogTitle>
          <DialogDescription className="max-w-[34ch] text-sm leading-relaxed text-slate-200">
            Use as estratégias de IA nos dois modos. O acesso é liberado após a confirmação do depósito na sua conta 1win.
          </DialogDescription>
        </DialogHeader>

        <div className="px-5 pb-4 sm:px-7 sm:pb-5">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-xl border border-sky-200/20 bg-[#112337] px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-50">Depósito mínimo na 1win</p>
            </div>
            <span className="whitespace-nowrap font-display text-xl font-semibold tabular-nums tracking-tight text-slate-50">{brl(depositMinimum)}</span>
          </div>

          <Button size="lg" className="mt-3 min-h-12 w-full rounded-xl bg-cyan-300 px-4 font-bold text-slate-950 hover:bg-cyan-200 focus-visible:ring-cyan-200" onClick={onRecharge} disabled={checking}>
            <Wallet aria-hidden="true" />
            Depositar na 1win
            <ArrowRight aria-hidden="true" />
          </Button>

          <div className="mt-4 border-t border-slate-400/20 pt-3 text-center">
            <p className="text-xs leading-relaxed text-slate-300">Já depositou? Confirme aqui para liberar o acesso.</p>
            <Button size="lg" variant="ghost" className="mt-1 h-auto min-h-11 w-full whitespace-normal rounded-lg px-2 font-semibold text-sky-200 hover:bg-sky-300/10 hover:text-sky-100 focus-visible:ring-sky-300" onClick={() => void confirm()} disabled={checking}>
              {checking ? <><Loader2 aria-hidden="true" className="animate-spin" /> Verificando na 1win…</> : <><CheckCircle2 aria-hidden="true" /> Verificar meu depósito</>}
            </Button>
          </div>

          <div role="status" aria-atomic="true">
            {status.kind === 'no_deposit' && (
              <div className="mt-2 rounded-lg border border-slate-400/20 bg-slate-400/10 px-3 py-2.5 text-xs leading-relaxed text-slate-200">
                <p className="font-semibold text-slate-50">Depósito ainda não identificado</p>
                <p className="mt-0.5">Se você já depositou, aguarde alguns instantes e verifique novamente.</p>
              </div>
            )}
            {status.kind === 'partial' && (
              <div className="mt-2 rounded-lg border border-amber-300/20 bg-amber-300/10 px-3 py-2.5 text-xs leading-relaxed text-slate-200">
                <p className="font-semibold text-amber-100">Depósito confirmado de {brl(status.total)}</p>
                <p className="mt-0.5">Faltam {brl(Math.max(0, status.minimo - status.total))} para liberar o acesso.</p>
              </div>
            )}
            {status.kind === 'blocked' && (
              <div className="mt-2 rounded-lg border border-slate-400/20 bg-slate-400/10 px-3 py-2.5 text-xs leading-relaxed text-slate-200">
                <p className="font-semibold text-slate-50">{status.title}</p>
                <p className="mt-0.5">{status.text}</p>
              </div>
            )}
            {checking && <span className="sr-only">Verificando seu depósito na 1win.</span>}
          </div>

          <div className="mt-3 flex flex-col items-center gap-1 border-t border-slate-400/20 pt-3 text-center">
            <p className="text-xs leading-relaxed text-slate-300">No modo Real, você pode perder dinheiro.</p>
            <Button type="button" variant="ghost" className="h-11 rounded-lg px-4 text-xs text-slate-200 hover:bg-white/10 hover:text-white" onClick={() => onOpenChange(false)} disabled={checking}>
              Agora não
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
