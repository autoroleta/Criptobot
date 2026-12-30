import { Crown, MessageCircle } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { OPERAI_SUPPORT_WHATSAPP } from './TrialExpiredModal';

const purchaseMessage = encodeURIComponent('Olá! Quero saber mais sobre o plano Vitalício do OperAI para usar as Estratégias da Comunidade.');
const formatRoi = new Intl.NumberFormat('pt-BR', { signDisplay: 'exceptZero' });

export function CommunityAccessModal({ open, onOpenChange, strategy }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  strategy: { name: string | null; roi_pct: number | null } | null;
}) {
  const roi = strategy?.roi_pct;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="roleta-theme max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-[26rem] gap-5 overflow-y-auto rounded-2xl border-amber-300/40 bg-[#151318] p-4 font-sans text-white shadow-[0_22px_80px_-26px_rgba(251,191,36,0.45)] sm:rounded-2xl sm:p-6 [&>button]:text-slate-300 [&>button:focus-visible]:ring-amber-300">
        <div className="space-y-3">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-300/10 px-2.5 py-1 text-xs font-semibold text-amber-200">
            <Crown aria-hidden="true" className="h-3.5 w-3.5" /> Plano Vitalício
          </span>
          <div className="rounded-xl border border-emerald-300/20 bg-gradient-to-br from-emerald-950/50 to-[#151318] p-3.5">
            <p className="break-words text-sm font-semibold leading-snug">{strategy?.name || 'Estratégia da comunidade'}</p>
            {typeof roi === 'number' && Number.isFinite(roi) && (
              <>
                <div className="mt-2 flex items-start gap-3">
                  {roi > 0 && (
                    <svg aria-hidden="true" viewBox="0 0 200 60" preserveAspectRatio="none" className="h-[3.75rem] min-w-0 flex-1 text-emerald-400">
                      <path d="M2 54C22 52 36 44 57 45S87 46 109 35 140 35 158 23 180 21 197 12" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                      <path d="M197 12h.01" stroke="currentColor" strokeWidth="7" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                    </svg>
                  )}
                  <div>
                    <p className={roi > 0 ? 'text-2xl font-bold leading-none text-emerald-300' : 'text-2xl font-bold leading-none text-white'}>{formatRoi.format(roi)}%</p>
                    <p className="mt-1 text-xs text-slate-300">ROI histórico</p>
                  </div>
                </div>
                <p className="mt-1 text-[11px] leading-snug text-slate-300">Resultados passados não garantem resultados futuros.</p>
              </>
            )}
          </div>
        </div>
        <DialogHeader className="space-y-1.5 text-left">
          <DialogTitle className="text-xl font-bold leading-tight sm:text-2xl">Use esta estratégia na sua conta</DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-slate-300">
            Com o Vitalício, você pode consultar as regras de entrada, ver as métricas completas e adicionar a estratégia à sua conta.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Button asChild size="lg" className="h-auto min-h-11 w-full whitespace-normal rounded-xl bg-amber-300 px-3 py-2.5 text-center font-bold text-[#211603] hover:bg-amber-200 focus-visible:ring-amber-300 focus-visible:ring-offset-[#151318]">
            <a href={`https://wa.me/${OPERAI_SUPPORT_WHATSAPP}?text=${purchaseMessage}`} target="_blank" rel="noopener noreferrer">
              <MessageCircle aria-hidden="true" /> Falar no WhatsApp
            </a>
          </Button>
          <Button variant="ghost" className="min-h-11 w-full rounded-xl text-slate-300 hover:bg-white/10 hover:text-white focus-visible:ring-amber-300 focus-visible:ring-offset-[#151318]" onClick={() => onOpenChange(false)}>Voltar ao ranking</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
