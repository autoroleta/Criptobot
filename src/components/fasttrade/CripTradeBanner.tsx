import { Rocket, ChevronRight } from 'lucide-react';
import { openCriptradeSite } from '@/lib/fastplayBot';

// Balão chamativo dentro da tela do FastTrade: leva ao site do CripTrade (externo).
// Gradiente animado + brilho correndo + pulso, no mesmo tom de terminal premium.
export function CripTradeBanner() {
  return (
    <>
      <style>{`
        @keyframes criptrade-shine { 0% { transform: translateX(-120%); } 60%,100% { transform: translateX(260%); } }
        @keyframes criptrade-pan { 0% { background-position: 0% 50%; } 100% { background-position: 200% 50%; } }
        @keyframes criptrade-glow { 0%,100% { box-shadow: 0 0 18px rgba(247,181,0,.28), 0 0 0 1px rgba(247,181,0,.35) inset; } 50% { box-shadow: 0 0 30px rgba(247,181,0,.5), 0 0 0 1px rgba(247,181,0,.6) inset; } }
      `}</style>
      <button
        type="button"
        onClick={openCriptradeSite}
        aria-label="Abrir o CripTrade"
        className="group relative mb-3 flex w-full items-center gap-3 overflow-hidden rounded-2xl px-4 py-3 text-left transition-transform active:scale-[.985]"
        style={{
          background: 'linear-gradient(100deg,#2a1c05,#13213a,#07140f,#2a1c05)',
          backgroundSize: '200% 100%',
          animation: 'criptrade-pan 6s linear infinite, criptrade-glow 2.6s ease-in-out infinite',
        }}
      >
        {/* brilho correndo */}
        <span
          className="pointer-events-none absolute inset-y-0 left-0 w-1/3 skew-x-[-18deg]"
          style={{ background: 'linear-gradient(90deg,transparent,rgba(255,255,255,.18),transparent)', animation: 'criptrade-shine 3.4s ease-in-out infinite' }}
          aria-hidden
        />
        <span
          className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{ background: 'linear-gradient(145deg,#f7b500,#ff7a00)', boxShadow: '0 0 20px rgba(247,181,0,.45)' }}
        >
          <Rocket className="h-5 w-5 text-[#1a1203]" />
        </span>
        <span className="relative min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-amber-300">Novo</span>
            <span className="truncate text-[14.5px] font-extrabold text-white">Opere no CripTrade</span>
          </span>
          <span className="mt-0.5 block truncate text-[11px] text-amber-100/70">Automação rápida no mercado financeiro — toque para abrir</span>
        </span>
        <ChevronRight className="relative h-5 w-5 shrink-0 text-amber-300 transition-transform group-hover:translate-x-0.5" />
      </button>
    </>
  );
}
