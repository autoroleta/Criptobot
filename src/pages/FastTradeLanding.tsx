// ============================================================================
// FastTradeLanding — landing própria do FastTrade_Bot (operai.lat/fasttrade).
// Aparece quando a pessoa NÃO está logada, no lugar de cair na home do OperAI.
// Marketing honesto (sem promessa de lucro), CTA de entrada e link do CripTrade.
// ============================================================================

import { useState } from "react";
import { Rocket, Zap, ShieldCheck, Activity, SlidersHorizontal, History as HistoryIcon, ArrowRight, Check, TrendingUp, X } from "lucide-react";
import { FT } from "@/lib/fasttrade-theme";
import { FastTradeSocialProof } from "@/components/fasttrade/FastTradeSocialProof";
import { openCriptradeSite } from "@/lib/fastplayBot";
import { OperaiLogin } from "@/components/roleta/OperaiLogin";
import { openPopup } from "@/components/roleta/OneWinLoginModal";

const GOLD = "#d9b86a";

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em]" style={{ color: GOLD }}>
      <span className="h-px flex-1" style={{ background: "linear-gradient(90deg,transparent,rgba(217,184,106,.4))" }} />{children}<span className="h-px flex-1" style={{ background: "linear-gradient(270deg,transparent,rgba(217,184,106,.4))" }} />
    </div>
  );
}

const FEATURES = [
  { icon: Zap, title: "Opera sozinho", desc: "Você define a estratégia e o robô executa a entrada no momento certo, sem você na tela." },
  { icon: ShieldCheck, title: "Demo e Real separados", desc: "Teste à vontade no Demo com banca virtual; opere no Real só quando quiser, com consentimento." },
  { icon: SlidersHorizontal, title: "Stop Win e Stop Loss", desc: "Encerra a sessão no lucro ou na perda que você definir, pra proteger sua banca." },
  { icon: HistoryIcon, title: "Histórico por operação", desc: "Cada entrada registrada: estratégia, multiplicador, gale e resultado. Transparência total." },
];

export default function FastTradeLanding() {
  const [loginOpen, setLoginOpen] = useState(false);
  const entrar = () => {
    // ?login=1 faz o OperaiLogin abrir no LOGIN (sem auto-abrir o cadastro)
    try { const u = new URL(window.location.href); if (u.searchParams.get("login") !== "1") { u.searchParams.set("login", "1"); window.history.replaceState(null, "", u.pathname + u.search + u.hash); } } catch { /* noop */ }
    setLoginOpen(true);
  };

  return (
    <div className="min-h-screen" style={{ background: "radial-gradient(130% 80% at 50% -10%,#0e1726 0%,#070b11 55%),#070b11", color: FT.text }}>
      {/* header */}
      <header className="sticky top-0 z-30 border-b px-[18px] py-3.5" style={{ background: "rgba(7,11,17,.72)", backdropFilter: "blur(18px)", borderColor: FT.border }}>
        <div className="mx-auto flex max-w-[480px] items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: "linear-gradient(145deg,#1b3a2e,#13213a)", border: "1px solid rgba(25,224,142,.35)", boxShadow: "0 0 22px rgba(25,224,142,.18)" }}><Rocket className="h-5 w-5" style={{ color: FT.up }} /></div>
          <div>
            <div className="text-base font-extrabold" style={{ background: "linear-gradient(90deg,#eaf1f8,#9fb2c9)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>Fast<span style={{ background: "linear-gradient(90deg,#19e08e,#4bd7ff)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>Trade</span>_Bot</div>
            <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px]" style={{ color: FT.muted }}>
              <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ background: FT.up, boxShadow: `0 0 8px ${FT.up}` }} />automação de operações
            </div>
          </div>
          <button onClick={entrar} className="ml-auto rounded-xl px-3.5 py-2 text-[12px] font-extrabold" style={{ background: "linear-gradient(180deg,#27ec9b,#12bd80)", color: "#04140c" }}>Entrar</button>
        </div>
      </header>

      <main className="mx-auto max-w-[480px] px-[18px] py-6">
        {/* HERO */}
        <div className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-bold" style={{ background: "rgba(217,184,106,.1)", border: "1px solid rgba(217,184,106,.3)", color: GOLD }}>
          <TrendingUp className="h-3.5 w-3.5" /> Mercado financeiro rápido
        </div>
        <h1 className="mt-4 text-[32px] font-extrabold leading-[1.1]">
          Opere no <span style={{ background: "linear-gradient(90deg,#19e08e,#4bd7ff)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>CripTrade</span> no automático.
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed" style={{ color: FT.muted }}>
          O FastTrade_Bot executa suas estratégias de entrada no FastFlight por você — com gestão, limites de segurança e histórico de cada operação. Sem promessas de lucro ou resultado.
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button onClick={entrar} className="flex h-14 w-full items-center justify-center gap-2.5 rounded-2xl text-base font-extrabold" style={{ color: "#04140c", background: "linear-gradient(180deg,#27ec9b,#12bd80)", boxShadow: "0 14px 30px -12px rgba(25,224,142,.75)" }}>
            <Zap className="h-5 w-5" /> Começar agora <ArrowRight className="h-5 w-5" />
          </button>
          <button onClick={openCriptradeSite} className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl text-[14px] font-extrabold" style={{ background: "#0a0f18", border: "1px solid rgba(217,184,106,.35)", color: GOLD }}>
            Conhecer o CripTrade
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[11.5px]" style={{ color: FT.muted }}>
          <span className="flex items-center gap-1.5"><Check className="h-4 w-4" style={{ color: FT.up }} /> Banca virtual no Demo</span>
          <span className="flex items-center gap-1.5"><Check className="h-4 w-4" style={{ color: FT.up }} /> Demo e Real separados</span>
          <span className="flex items-center gap-1.5"><Check className="h-4 w-4" style={{ color: FT.up }} /> Stop Win / Stop Loss</span>
        </div>

        {/* PROVA SOCIAL REAL (RPC pública) */}
        <div className="mt-7"><Eyebrow>Agora no sistema</Eyebrow><FastTradeSocialProof variant="stats" /></div>

        {/* FEATURES */}
        <div className="mt-7"><Eyebrow>Como funciona</Eyebrow></div>
        <div className="grid grid-cols-1 gap-2.5">
          {FEATURES.map((f) => (
            <div key={f.title} className="flex items-start gap-3 rounded-2xl p-3.5" style={{ background: "#0a0f18", border: `1px solid ${FT.border}` }}>
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(25,224,142,.12)", border: "1px solid rgba(25,224,142,.25)", color: FT.up }}><f.icon className="h-5 w-5" /></div>
              <div>
                <div className="text-[14px] font-extrabold">{f.title}</div>
                <div className="mt-0.5 text-[12px] leading-relaxed" style={{ color: FT.muted }}>{f.desc}</div>
              </div>
            </div>
          ))}
        </div>

        {/* CTA final */}
        <div className="mt-7 overflow-hidden rounded-[22px] p-5 text-center" style={{ background: "radial-gradient(130% 120% at 50% -20%, rgba(25,224,142,.18), rgba(10,15,24,.2)), #0a0f18", border: "1px solid rgba(25,224,142,.4)" }}>
          <Activity className="mx-auto h-8 w-8" style={{ color: FT.up }} />
          <div className="mt-2 text-[18px] font-extrabold">Pronto pra deixar no automático?</div>
          <div className="mt-1 text-[12px]" style={{ color: FT.muted }}>Comece no Demo, sem risco. Nenhuma operação é ativada sozinha.</div>
          <button onClick={entrar} className="mt-4 flex h-13 w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[15px] font-extrabold" style={{ color: "#04140c", background: "linear-gradient(180deg,#27ec9b,#12bd80)" }}>
            <Zap className="h-5 w-5" /> Entrar no FastTrade_Bot
          </button>
        </div>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[11px]" style={{ color: FT.faint }}>
          <ShieldCheck className="h-3.5 w-3.5" /> Uso adulto e responsável · Sem promessa de lucro
        </p>
      </main>

      {/* LOGIN próprio do FastTrade — tela cheia reusando o login OperAI (e-mail/senha +
          cadastro), SEM passar pela roleta. Ao criar a sessão, o FastTradeModule reage e
          cai direto no robô; o X volta pra landing. */}
      {loginOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto" style={{ background: "#070b11" }}>
          <button onClick={() => setLoginOpen(false)} aria-label="Voltar" className="fixed left-4 top-4 z-10 flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: "rgba(10,15,24,.85)", border: `1px solid ${FT.border}`, color: FT.muted, backdropFilter: "blur(8px)" }}><X className="h-5 w-5" /></button>
          <OperaiLogin compact openBroker={openPopup} />
        </div>
      )}
    </div>
  );
}
