// ============================================================================
// FastTradeSocialProof — prova social REAL (sem dados inventados).
// Lê de public.fasttrade_social_proof() (RPC SECURITY DEFINER): usuários ativos,
// acerto real do demo, entradas de hoje e vitórias recentes ANONIMIZADAS.
// O ticker de vitórias só aparece quando há ganhadores distintos suficientes
// para anonimizar de verdade (a RPC devolve [] abaixo disso) — então nada de
// nomes repetidos nem feed fabricado. Enche sozinho conforme o volume cresce.
// ============================================================================

import { useEffect, useMemo, useState } from "react";
import { FT } from "@/lib/fasttrade-theme";
import { fmtBRL } from "@/lib/fasttrade-config";
import { supabase } from "@/integrations/supabase/client";
import { Trophy, Flame, Users, ListChecks } from "lucide-react";

const money = (n: number) => fmtBRL(Math.round(n * 100));

type Win = { name: string; amt: number; model: string };
type Proof = { online: number; win_rate: number | null; entries_today: number; wins: Win[] };

const EMPTY: Proof = { online: 0, win_rate: null, entries_today: 0, wins: [] };

function StatCard({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: string; accent?: string }) {
  return (
    <div className="flex flex-col items-center rounded-2xl px-2 py-2.5" style={{ background: "#0a0f18", border: `1px solid ${FT.border}` }}>
      <div className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-wide" style={{ color: FT.faint }}>{icon}{label}</div>
      <div className="mt-0.5 font-mono text-[15px] font-extrabold tabular-nums" style={{ color: accent || FT.text }}>{value}</div>
    </div>
  );
}

export function FastTradeSocialProof({ variant = "full" }: { variant?: "full" | "ticker" | "stats" }) {
  const [p, setP] = useState<Proof>(EMPTY);

  useEffect(() => {
    let alive = true;
    const pull = async () => {
      const { data } = await (supabase as any).rpc("fasttrade_social_proof");
      if (alive && data) setP({ online: data.online ?? 0, win_rate: data.win_rate ?? null, entries_today: data.entries_today ?? 0, wins: Array.isArray(data.wins) ? data.wins : [] });
    };
    pull();
    const id = setInterval(pull, 20000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  // ticker só com volume suficiente pra anonimizar (a RPC já corta abaixo de 8 ganhadores)
  const showTicker = p.wins.length >= 6;
  const loop = useMemo(() => (showTicker ? [...p.wins, ...p.wins] : []), [p.wins, showTicker]);

  const stripStats = (
    <div className="grid grid-cols-3 gap-2">
      <StatCard icon={<Users className="h-3 w-3" />} label="Operando" value={String(p.online)} accent={FT.up} />
      <StatCard icon={<ListChecks className="h-3 w-3" />} label="Entradas hoje" value={String(p.entries_today)} accent={FT.text} />
      <StatCard icon={<Flame className="h-3 w-3" />} label="Acerto" value={p.win_rate != null ? p.win_rate + "%" : "—"} accent="#ffb020" />
    </div>
  );

  const ticker = !showTicker ? null : (
    <div className="relative overflow-hidden rounded-2xl py-2" style={{ background: "#0a0f18", border: `1px solid ${FT.border}` }}>
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-8" style={{ background: "linear-gradient(90deg,#0a0f18,transparent)" }} />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8" style={{ background: "linear-gradient(270deg,#0a0f18,transparent)" }} />
      <div className="flex w-max gap-2 whitespace-nowrap" style={{ animation: "ftTick 36s linear infinite" }}>
        {loop.map((w, i) => (
          <span key={i} className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold"
            style={{ background: "rgba(25,224,142,.08)", border: "1px solid rgba(25,224,142,.2)" }}>
            <Trophy className="h-3 w-3" style={{ color: FT.up }} />
            <span style={{ color: FT.muted }}>{w.name}</span>
            <span className="font-mono font-extrabold" style={{ color: FT.up }}>+{money(w.amt)}</span>
            <span style={{ color: FT.faint }}>· {w.model}</span>
          </span>
        ))}
      </div>
    </div>
  );

  if (variant === "ticker") return ticker;
  if (variant === "stats") return stripStats;
  return <div className="space-y-2.5">{stripStats}{ticker}</div>;
}
