// ============================================================================
// FastTradeGestao — Gestão (mesmas funções do /roleta): método
// (Padrão/Masaniello/Gerenci.App) + limites de parada. Controlada e persistida:
//   método + parâmetros  -> fasttrade_demo_mgmt
//   ficha/banca/stops     -> fasttrade_demo_wallets
// O motor demo (fasttrade_settle_demo) lê daqui e calcula a ficha por método,
// reusando iautobet_masaniello_stake (Masaniello) e fasttrade_gerenci_calc.
// Os previews usam os espelhos TS (masaniello.ts/gerenci.ts) — mesmos cálculos.
// ============================================================================

import { useCallback, useEffect, useState } from "react";
import { FT } from "@/lib/fasttrade-theme";
import { fmtBRL } from "@/lib/fasttrade-config";
import { supabase } from "@/integrations/supabase/client";
import { masanielloStake } from "@/lib/masaniello";
import { gerenciStake, type GerenciProfile, type GerenciRounding } from "@/lib/gerenci";
import { Loader2, Check } from "lucide-react";

const db = supabase as any;
type Method = "pad" | "mas" | "ger";

const panel: React.CSSProperties = { background: FT.panel, border: `1px solid ${FT.border}`, borderRadius: 18 };
const inpCls = "h-11 w-full rounded-xl px-3.5 font-mono text-sm text-white outline-none";
const inpStyle: React.CSSProperties = { background: "#0a0f18", border: `1px solid ${FT.border}` };
const money = (n: number) => fmtBRL(Math.round((isFinite(n) ? n : 0) * 100));

function Lbl({ children }: { children: React.ReactNode }) {
  return <span className="mb-1.5 ml-0.5 block text-[11px] font-bold" style={{ color: FT.muted }}>{children}</span>;
}
function Num({ value, onChange, step = "1" }: { value: number; onChange: (n: number) => void; step?: string }) {
  return <input type="number" step={step} value={Number.isFinite(value) ? value : 0} onChange={(e) => onChange(+e.target.value)} className={inpCls} style={inpStyle} />;
}
function Seg({ options, value, onChange }: { options: [string, string][]; value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex gap-1 rounded-xl p-1" style={{ background: "#0a0f18", border: `1px solid ${FT.border}` }}>
      {options.map(([v, label]) => (
        <button key={v} onClick={() => onChange(v)} className="flex-1 rounded-lg py-2 text-[13px] font-extrabold transition"
          style={value === v ? { background: FT.panel2, color: FT.text } : { color: FT.muted }}>{label}</button>
      ))}
    </div>
  );
}
function Prow({ k, v, color }: { k: string; v: string; color?: string }) {
  return (
    <div className="flex items-center justify-between py-1.5 text-[13px] font-bold">
      <span className="font-normal" style={{ color: FT.muted }}>{k}</span>
      <span className="font-mono" style={{ color: color || FT.text }}>{v}</span>
    </div>
  );
}

export function FastTradeGestao({ mode = "demo" }: { mode?: "demo" | "real" }) {
  const real = mode === "real";
  const [method, setMethod] = useState<Method>("pad");
  const [scope, setScope] = useState("strategy"); // strategy | global
  const [chip, setChip] = useState(2);
  const [bank, setBank] = useState(1000);
  // gale/ciclo (Padrão REAL = global; no demo o gale/ciclo é por estratégia)
  const [galeN, setGaleN] = useState(2);
  const [galeMult, setGaleMult] = useState(2);
  const [cycleN, setCycleN] = useState(0);
  const [cycleMult, setCycleMult] = useState(2);
  // masaniello
  const [masBank, setMasBank] = useState(200);
  const [masOps, setMasOps] = useState(10);
  const [masWins, setMasWins] = useState(4);
  const [masTarget, setMasTarget] = useState(2);
  const [masRisk, setMasRisk] = useState("mod");
  // gerenci
  const [gerProfile, setGerProfile] = useState("mod");
  const [gerGoal, setGerGoal] = useState(50);
  const [gerTarget, setGerTarget] = useState(2);
  const [gerBank, setGerBank] = useState(200);
  const [gerOps, setGerOps] = useState(40);
  const [gerWins, setGerWins] = useState(20);
  const [gerRounding, setGerRounding] = useState("near");
  // limites
  const [limitUnit, setLimitUnit] = useState("brl");
  const [stopWin, setStopWin] = useState(0);
  const [stopLoss, setStopLoss] = useState(0);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // carrega config salva (demo = mgmt+wallet; real = real_settings)
  useEffect(() => {
    (async () => {
      const uid = (await supabase.auth.getUser()).data.user?.id;
      if (!uid) return;
      const applyMethods = (d: any) => {
        setMethod((d.method as Method) ?? "pad"); setScope(d.scope ?? "strategy");
        setMasBank(+d.mas_bank); setMasOps(+d.mas_ops); setMasWins(+d.mas_wins); setMasTarget(+d.mas_target); setMasRisk(d.mas_risk ?? "mod");
        setGerProfile(d.ger_profile ?? "mod"); setGerGoal(+d.ger_goal); setGerTarget(+d.ger_target);
        setGerBank(+d.ger_bank); setGerOps(+d.ger_ops); setGerWins(+d.ger_wins); setGerRounding(d.ger_rounding ?? "near");
      };
      if (real) {
        const r = await db.from("fasttrade_real_settings").select("*").eq("user_id", uid).maybeSingle();
        if (r.data) {
          applyMethods(r.data);
          if (r.data.main_stake) setChip(+r.data.main_stake);
          setGaleN(+r.data.max_gales || 0); setGaleMult(+r.data.gale_multiplier || 2);
          setCycleN(+r.data.cycle_count || 0); setCycleMult(+r.data.cycle_multiplier || 2);
          if (r.data.stop_win != null) setStopWin(+r.data.stop_win);
          if (r.data.stop_loss != null) setStopLoss(+r.data.stop_loss);
        }
      } else {
        const [m, w] = await Promise.all([
          db.from("fasttrade_demo_mgmt").select("*").eq("user_id", uid).maybeSingle(),
          db.from("fasttrade_demo_wallets").select("main_stake,start_balance,stop_win,stop_loss").eq("user_id", uid).maybeSingle(),
        ]);
        if (m.data) applyMethods(m.data);
        if (w.data) {
          if (w.data.main_stake) setChip(+w.data.main_stake);
          if (w.data.start_balance) setBank(+w.data.start_balance);
          if (w.data.stop_win != null) setStopWin(+w.data.stop_win);
          if (w.data.stop_loss != null) setStopLoss(+w.data.stop_loss);
        }
      }
    })();
  }, [real]);

  const save = useCallback(async () => {
    const uid = (await supabase.auth.getUser()).data.user?.id;
    if (!uid) return;
    setSaving(true); setSaved(false);
    const refBank = real ? gerBank : bank; // base p/ converter % em R$
    const swBrl = limitUnit === "pct" ? (refBank * stopWin) / 100 : stopWin;
    const slBrl = limitUnit === "pct" ? (refBank * stopLoss) / 100 : stopLoss;
    const methods = {
      method, scope,
      mas_bank: masBank, mas_ops: masOps, mas_wins: masWins, mas_target: masTarget, mas_risk: masRisk,
      ger_profile: gerProfile, ger_goal: gerGoal, ger_target: gerTarget, ger_rounding: gerRounding,
      ger_bank: gerBank, ger_ops: gerOps, ger_wins: gerWins,
    };
    try {
      if (real) {
        await db.from("fasttrade_real_settings").upsert({
          user_id: uid, ...methods, main_stake: chip,
          max_gales: galeN, gale_multiplier: galeMult, cycle_count: cycleN, cycle_multiplier: cycleMult,
          stop_win: stopWin > 0 ? swBrl : null, stop_loss: stopLoss > 0 ? slBrl : null,
        }, { onConflict: "user_id" });
      } else {
        await db.from("fasttrade_demo_mgmt").upsert({ user_id: uid, ...methods }, { onConflict: "user_id" });
        await db.from("fasttrade_demo_wallets").upsert({
          user_id: uid, main_stake: chip, start_balance: bank,
          stop_win: stopWin > 0 ? swBrl : null, stop_loss: stopLoss > 0 ? slBrl : null,
        }, { onConflict: "user_id" });
      }
      setSaved(true); setTimeout(() => setSaved(false), 2200);
    } finally { setSaving(false); }
  }, [real, method, scope, chip, bank, galeN, galeMult, cycleN, cycleMult, masBank, masOps, masWins, masTarget, masRisk, gerProfile, gerGoal, gerTarget, gerRounding, gerBank, gerOps, gerWins, limitUnit, stopWin, stopLoss]);

  // previews (mesmos cálculos do motor)
  const masFirst = masanielloStake(masBank, masOps, masWins, masTarget, masTarget, chip, null);
  const gerFirst = gerenciStake({
    initial_bank: gerBank, current_bank: gerBank, operations_remaining: gerOps, wins_remaining: gerWins,
    payout: gerTarget, chip, max_stake: null, stop_win: gerGoal, stop_loss: gerBank,
    profile: ({ cons: "conservador", mod: "moderado", agr: "agressivo" }[gerProfile] ?? "moderado") as GerenciProfile,
    custom_cap_pct: null, rounding: (gerRounding === "near" ? "nearest" : gerRounding) as GerenciRounding,
    safe_mode: false, protect_primary: false, protect_secondary: false, progressive: false, ai_mode: false,
    prev_stake: null, last_won: null, win_streak: 0,
  });

  return (
    <div className="space-y-3">
      <div style={panel} className="p-4">
        <div className="text-sm font-extrabold text-white">Método de gestão</div>
        <div className="mb-2 text-[11px]" style={{ color: FT.muted }}>Como as fichas são calculadas durante a operação.</div>
        <Seg options={[["pad", "Padrão"], ["mas", "Masaniello"], ["ger", "Gerenci.App"]]} value={method} onChange={(v) => setMethod(v as Method)} />
        {method !== "pad" && (
          <div className="mt-3">
            <Lbl>Continuidade do plano</Lbl>
            <Seg options={[["strategy", "Por estratégia"], ["global", "Global"]]} value={scope} onChange={setScope} />
            <div className="mt-2 text-[11px]" style={{ color: FT.muted }}>Por estratégia: cada uma segue seu próprio plano. Global: todas as estratégias compartilham um único plano — a próxima entrada continua a sequência em qualquer estratégia.</div>
          </div>
        )}
      </div>

      {/* ENTRADA / BANCA — ficha sempre; banca só no demo (no real a banca é a carteira) */}
      <div style={panel} className="p-4">
        <div className="text-sm font-extrabold text-white">Ficha {real ? "base" : "e banca"}</div>
        <div className="mb-3 text-[11px]" style={{ color: FT.muted }}>
          {real ? "Ficha base das entradas reais. A banca é o saldo da sua carteira conectada." : "Ficha base das entradas e banca demo inicial."}
        </div>
        <div className={real ? "grid grid-cols-1 gap-3" : "grid grid-cols-2 gap-3"}>
          <div><Lbl>Valor da ficha (R$)</Lbl><Num value={chip} onChange={setChip} step="0.5" /></div>
          {!real && <div><Lbl>Banca demo (R$)</Lbl><Num value={bank} onChange={setBank} step="10" /></div>}
        </div>
      </div>

      {method === "pad" && !real && (
        <div style={panel} className="p-4">
          <div className="text-sm font-extrabold text-white">Gales e ciclos</div>
          <div className="text-[11px]" style={{ color: FT.muted }}>No método Padrão, gale e ciclo são definidos em cada estratégia (ao criar). A ficha base acima é o ponto de partida; o alvo de cada estratégia é a saída.</div>
        </div>
      )}
      {method === "pad" && real && (
        <div style={panel} className="p-4">
          <div className="text-sm font-extrabold text-white">Gales e ciclos (global)</div>
          <div className="mb-3 text-[11px]" style={{ color: FT.muted }}>No real, o Padrão usa um plano único: após uma perda, a ficha sobe pelo multiplicador de gale até o limite; esgotado o gale, abre um novo ciclo recuperando o acumulado.</div>
          <div className="grid grid-cols-2 gap-3">
            <div><Lbl>Máx. de gales</Lbl><Num value={galeN} onChange={setGaleN} step="1" /></div>
            <div><Lbl>Multiplicador do gale</Lbl><Num value={galeMult} onChange={setGaleMult} step="0.1" /></div>
            <div><Lbl>Máx. de ciclos</Lbl><Num value={cycleN} onChange={setCycleN} step="1" /></div>
            <div><Lbl>Multiplicador do ciclo</Lbl><Num value={cycleMult} onChange={setCycleMult} step="0.1" /></div>
          </div>
        </div>
      )}

      {method === "mas" && <>
        <div style={panel} className="p-4">
          <div className="text-sm font-extrabold text-white">Plano Masaniello</div>
          <div className="mb-3 text-[11px]" style={{ color: FT.muted }}>Define quantas operações e quantos acertos o plano precisa; a ficha é recalculada a cada entrada.</div>
          <div className="grid grid-cols-2 gap-3">
            <div><Lbl>Banca do plano (R$)</Lbl><Num value={masBank} onChange={setMasBank} step="10" /></div>
            <div><Lbl>Operações</Lbl><Num value={masOps} onChange={setMasOps} /></div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div><Lbl>Acertos necessários</Lbl><Num value={masWins} onChange={setMasWins} /></div>
            <div><Lbl>Alvo de saída (x)</Lbl><Num value={masTarget} onChange={setMasTarget} step="0.1" /></div>
          </div>
          <div className="mt-3"><Lbl>Nível de risco</Lbl>
            <Seg options={[["low", "Baixo"], ["mod", "Moderado"], ["high", "Alto"]]} value={masRisk} onChange={setMasRisk} /></div>
        </div>
        <div style={panel} className="p-4">
          <Prow k="Primeira entrada" v={masFirst.stake != null ? money(masFirst.stake) : "—"} color={masFirst.stake != null ? FT.up : FT.down} />
          <Prow k="Precisa acertar" v={`${masWins} de ${masOps}`} />
          <div className="mt-1 text-[10.5px]" style={{ color: FT.faint }}>{masFirst.status !== "active" ? "Parâmetros inviáveis — ajuste banca/operações." : "Os valores seguintes são recalculados conforme os resultados."}</div>
        </div>
      </>}

      {method === "ger" && <>
        <div style={panel} className="p-4">
          <div className="text-sm font-extrabold text-white">Gerenci.App</div>
          <div className="mb-3 text-[11px]" style={{ color: FT.muted }}>Gestão por meta de lucro com perfil de risco; a ficha se ajusta para alcançar a meta.</div>
          <Lbl>Perfil</Lbl>
          <Seg options={[["cons", "Conservador"], ["mod", "Moderado"], ["agr", "Agressivo"]]} value={gerProfile} onChange={setGerProfile} />
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div><Lbl>Banca do plano (R$)</Lbl><Num value={gerBank} onChange={setGerBank} step="10" /></div>
            <div><Lbl>Meta de lucro (R$)</Lbl><Num value={gerGoal} onChange={setGerGoal} step="5" /></div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div><Lbl>Operações</Lbl><Num value={gerOps} onChange={setGerOps} /></div>
            <div><Lbl>Acertos necessários</Lbl><Num value={gerWins} onChange={setGerWins} /></div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div><Lbl>Alvo de saída (x)</Lbl><Num value={gerTarget} onChange={setGerTarget} step="0.1" /></div>
            <div><Lbl>Arredondamento</Lbl>
              <Seg options={[["up", "↑"], ["near", "≈"], ["down", "↓"]]} value={gerRounding} onChange={setGerRounding} /></div>
          </div>
        </div>
        <div style={panel} className="p-4">
          <Prow k="Primeira entrada" v={gerFirst.stake != null ? money(gerFirst.stake) : "—"} color={gerFirst.stake != null ? FT.up : FT.down} />
          <Prow k="Meta de lucro" v={money(gerGoal)} color={FT.up} />
          <div className="mt-1 text-[10.5px]" style={{ color: FT.faint }}>{gerFirst.status !== "active" ? "Parâmetros inviáveis — ajuste banca/meta." : "A ficha sobe conforme a meta se aproxima."}</div>
        </div>
      </>}

      {/* LIMITES */}
      <div style={panel} className="p-4">
        <div className="flex items-center justify-between">
          <div className="text-sm font-extrabold text-white">Limites da sessão</div>
          <div className="w-[120px]"><Seg options={[["brl", "R$"], ["pct", "%"]]} value={limitUnit} onChange={setLimitUnit} /></div>
        </div>
        <div className="mb-3 text-[11px]" style={{ color: FT.muted }}>Stop Win desliga ao atingir o lucro alvo. Stop Loss desliga ao atingir a perda máxima. 0 = desligado.</div>
        <div className="grid grid-cols-2 gap-3">
          <div><Lbl>Stop Win ({limitUnit === "brl" ? "R$" : "%"})</Lbl><Num value={stopWin} onChange={setStopWin} /></div>
          <div><Lbl>Stop Loss ({limitUnit === "brl" ? "R$" : "%"})</Lbl><Num value={stopLoss} onChange={setStopLoss} /></div>
        </div>
      </div>

      <button onClick={save} disabled={saving} className="flex h-13 w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[15px] font-extrabold disabled:opacity-60"
        style={{ background: saved ? "linear-gradient(135deg,#19e08e,#4bd7ff)" : FT.panel2, color: saved ? "#071018" : FT.text, border: `1px solid ${FT.border2}` }}>
        {saving ? <Loader2 className="h-5 w-5 animate-spin" /> : saved ? <Check className="h-5 w-5" /> : null}
        {saving ? "Salvando…" : saved ? "Gestão salva" : "Salvar gestão"}
      </button>
    </div>
  );
}
