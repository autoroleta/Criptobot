// ============================================================================
// FastTradeModule — operai.lat/FastTrade. Automatizador do FastFlight com
// identidade de terminal de mercado. Shell premium + gráfico ao vivo + seções
// (Operação, Estratégias, Histórico, Gestão, Conexão). Acesso direto; tiers do
// /roleta aplicados no motor de operação. O motor (padrão/demo/real) roda em
// funções Postgres + cron; aqui a UI lê estratégias e operações do banco.
// ============================================================================

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Rocket, Activity, Wallet, ListChecks, History as HistoryIcon, SlidersHorizontal, Zap, Square, Bot, Star, Trash2, Sparkles, Plus, ShieldCheck, Loader2, X, Trophy, TrendingUp } from "lucide-react";

const FT_KEYFRAMES = `
@keyframes ftPop{0%{transform:translate(-50%,-50%) scale(.5);opacity:0}60%{transform:translate(-50%,-50%) scale(1.12);opacity:1}100%{transform:translate(-50%,-50%) scale(1)}}
@keyframes ftGlow{0%,100%{box-shadow:0 0 28px -6px var(--g)}50%{box-shadow:0 0 72px 8px var(--g)}}
@keyframes ftSpark{0%{transform:translate(-50%,-50%) scale(1);opacity:1}100%{transform:translate(calc(-50% + var(--dx)),calc(-50% + var(--dy))) scale(0);opacity:0}}
@keyframes ftPulse{0%,100%{opacity:.45;transform:scale(1)}50%{opacity:1;transform:scale(1.3)}}
@keyframes ftTick{from{transform:translateX(0)}to{transform:translateX(-50%)}}
@keyframes ftFloat{from{transform:translateY(8px);opacity:0}to{transform:translateY(0);opacity:1}}
`;
import { supabase } from "@/integrations/supabase/client";
import { FastTradeChart } from "@/components/fasttrade/FastTradeChart";
import { FastTradeConnection } from "@/components/fasttrade/FastTradeConnection";
import { FastTradeGestao } from "@/components/fasttrade/FastTradeGestao";
import { FastTradeSocialProof } from "@/components/fasttrade/FastTradeSocialProof";
import { CripTradeBanner } from "@/components/fasttrade/CripTradeBanner";
import { CriptoBotMark } from "@/components/brand/CriptoBotLogo";
import OppiPresenter from "@/components/fasttrade/OppiPresenter";
import FastTradeLanding from "./FastTradeLanding";
import { AutoRoletaUserMenu } from "@/components/roleta/AutoRoletaUserMenu";
import { useFastTradeLive } from "@/hooks/useFastTradeLive";
import { useFastTradeConnection } from "@/hooks/useFastTradeConnection";
import { FT_ASSETS, fmtBRL, fmtMult, type FTAssetKey } from "@/lib/fasttrade-config";
import { FT, FT_ASSET_COLOR } from "@/lib/fasttrade-theme";

const db = supabase as any;
type Section = "op" | "est" | "hist" | "ges" | "con";
type Strat = { id: string; name: string; origin: string; target_mult: number; active: boolean; pattern: any; asset: string; backtest_rate: number | null; backtest_samples: number | null; gales: number; cycle_count: number; stats_entries: number; stats_wins: number };
type Op = { id: string; strategy_name: string | null; asset: string; target_mult: number; crash: number | null; result: string | null; profit: number | null; created_at: string };
type ManualForm = {
  name: string; kind: "always" | "absence" | "streak"; below: number; count: number; dir: "low" | "high"; thr: number;
  target: number; stake: number; gales: number; galeMult: number; cycles: number; cycleMult: number; stopWin: number; stopLoss: number;
};
const DEFAULT_FORM: ManualForm = { name: "", kind: "absence", below: 2, count: 3, dir: "low", thr: 2, target: 2, stake: 0, gales: 1, galeMult: 2, cycles: 0, cycleMult: 2, stopWin: 0, stopLoss: 0 };
function patternLabel(p: any): string {
  const k = p?.kind || "always";
  if (k === "always") return "Entra toda rodada";
  if (k === "absence") return `Após ${p.count ?? 3} rodadas abaixo de ${Number(p.below ?? 2).toFixed(2)}x`;
  if (k === "streak") return `${p.count ?? 3}x seguidas ${p.dir === "high" ? "acima" : "abaixo"} de ${Number(p.thr ?? 2).toFixed(2)}x`;
  return "Padrão";
}

const SECTIONS: { k: Section; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { k: "op", label: "Operação", icon: Activity },
  { k: "est", label: "Estratégias", icon: ListChecks },
  { k: "hist", label: "Histórico", icon: HistoryIcon },
  { k: "ges", label: "Gestão", icon: SlidersHorizontal },
  { k: "con", label: "Conexão", icon: Wallet },
];
const panel: React.CSSProperties = { background: FT.panel, border: `1px solid ${FT.border}`, borderRadius: 18 };
const money = (n: number) => fmtBRL(Math.round(n * 100));

export default function FastTradeModule() {
  const navigate = useNavigate();
  const [asset, setAsset] = useState<FTAssetKey>("btc");
  const [section, setSection] = useState<Section>("op");
  const [mode, setMode] = useState<"demo" | "real">("demo");
  const [demoBal, setDemoBal] = useState<number | null>(null);
  const [opOn, setOpOn] = useState(false);
  const [realArmed, setRealArmed] = useState(false);
  const [armAck, setArmAck] = useState(false);
  const [armErr, setArmErr] = useState<string | null>(null);
  const [modal, setModal] = useState<null | "auto" | "manual">(null);
  const [opDetail, setOpDetail] = useState<any | null>(null);
  const [form, setForm] = useState<ManualForm>(DEFAULT_FORM);
  const [autoRisk, setAutoRisk] = useState<"conservador" | "moderado" | "agressivo">("moderado");
  const [stopCfg, setStopCfg] = useState<{ reason: "stop win" | "stop loss" | null; sessionProfit: number; stopWin: number | null; stopLoss: number | null }>({ reason: null, sessionProfit: 0, stopWin: null, stopLoss: null });
  const [strats, setStrats] = useState<Strat[]>([]);
  const [ops, setOps] = useState<Op[]>([]);
  const { getState, getHistory, connected } = useFastTradeLive([asset]);
  const { conn, refresh: refreshConn } = useFastTradeConnection();

  // Sem login: mostra a landing do FastTrade_Bot (não joga pra home do OperAI).
  // Reage ao login em tempo real: assim que a sessão nasce (na landing), cai no robô.
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [uid, setUid] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    supabase.auth.getUser().then(({ data }) => { if (alive) { setAuthed(!!data.user); setUid(data.user?.id ?? null); } });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => { if (alive) { setAuthed(!!session?.user); setUid(session?.user?.id ?? null); } });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  const seededRef = useRef(false);
  const load = useCallback(async () => {
    const uid = (await supabase.auth.getUser()).data.user?.id;
    if (!uid) return;
    const [s, o] = await Promise.all([
      db.from("fasttrade_strategies_view").select("id,name,origin,target_mult,active,pattern,asset,backtest_rate,backtest_samples,gales,cycle_count,stats_entries,stats_wins").order("created_at", { ascending: false }),
      db.from(mode === "demo" ? "fasttrade_demo_operations" : "fasttrade_real_operations")
        // a tabela real não tem `target_mult` (usa `auto_cash_out`); apelidar evita o erro de coluna que zerava a lista
        .select(mode === "demo"
          ? "id,strategy_name,asset,target_mult,crash,result,profit,created_at,stake,gale_step,cycle_level,round_id,trigger_round_id,chain_id,settled_at"
          : "id,strategy_name,asset,target_mult:auto_cash_out,crash,result,profit,created_at,stake,gale_step,cycle_level,round_id,trigger_round_id,chain_id,settled_at")
        .eq("user_id", uid).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(100),
    ]);
    setStrats((s.data ?? []) as Strat[]);
    setOps((o.data ?? []) as Op[]);
    // Usuário sem nenhuma estratégia: semeia uma "Modelo IA" ATIVA por ativo (uma única vez),
    // pra ele só precisar ligar o Demo. Novos usuários e contas antigas sem estratégia.
    if (!seededRef.current && (s.data?.length ?? 0) === 0) {
      seededRef.current = true;
      for (const a of ["btc", "eth", "sol", "meme"]) {
        try {
          const g = await db.rpc("fasttrade_generate_auto", { p_asset: a, p_risk: "moderado" });
          const nid = (g.data as { id?: string } | null)?.id;
          if (nid) await db.rpc("fasttrade_strategy_set_active", { p_id: nid, p_active: true });
        } catch { /* segue; dá pra ativar manualmente na aba Estratégias */ }
      }
    }
    if (mode === "demo") {
      let w = await db.from("fasttrade_demo_wallets").select("demo_enabled,current_balance,start_balance,session_profit,stop_win,stop_loss").eq("user_id", uid).maybeSingle();
      if (!w.data) {
        // provisiona a carteira demo na primeira entrada (banca virtual padrão)
        await db.from("fasttrade_demo_wallets").upsert({ user_id: uid }, { onConflict: "user_id" });
        w = await db.from("fasttrade_demo_wallets").select("demo_enabled,current_balance,start_balance,session_profit,stop_win,stop_loss").eq("user_id", uid).maybeSingle();
      }
      setOpOn(!!w.data?.demo_enabled);
      const bal = w.data?.current_balance ?? w.data?.start_balance;
      setDemoBal(bal != null ? Number(bal) : null);
      const sp = Number(w.data?.session_profit ?? 0);
      const sw = w.data?.stop_win != null ? Number(w.data.stop_win) : null;
      const sl = w.data?.stop_loss != null ? Number(w.data.stop_loss) : null;
      // demo não grava motivo: deduzimos pelo session_profit vs limites quando desligou
      let reason: "stop win" | "stop loss" | null = null;
      if (!w.data?.demo_enabled) {
        if (sw != null && sw > 0 && sp >= sw) reason = "stop win";
        else if (sl != null && sl > 0 && sp <= -sl) reason = "stop loss";
      }
      setStopCfg({ reason, sessionProfit: sp, stopWin: sw, stopLoss: sl });
    } else {
      const r = await db.from("fasttrade_real_settings").select("armed,enabled,session_profit,stop_win,stop_loss,stopped_reason").eq("user_id", uid).maybeSingle();
      setRealArmed(!!r.data?.armed);
      setOpOn(!!r.data?.enabled);
      const sr = String(r.data?.stopped_reason ?? "").toLowerCase();
      const reason = (!r.data?.enabled && (sr === "stop win" || sr === "stop loss")) ? (sr as "stop win" | "stop loss") : null;
      setStopCfg({
        reason,
        sessionProfit: Number(r.data?.session_profit ?? 0),
        stopWin: r.data?.stop_win != null ? Number(r.data.stop_win) : null,
        stopLoss: r.data?.stop_loss != null ? Number(r.data.stop_loss) : null,
      });
    }
  }, [mode, asset]);
  useEffect(() => { load(); }, [load]);
  // re-sincroniza operações/estado a cada 4s enquanto a tela está aberta (o motor roda no servidor)
  useEffect(() => {
    const id = setInterval(() => { load(); if (mode === "real") refreshConn(); }, 4000);
    return () => clearInterval(id);
  }, [load, mode, refreshConn]);

  const toggleOp = useCallback(async () => {
    const uid = (await supabase.auth.getUser()).data.user?.id;
    if (!uid) return;
    const next = !opOn;
    if (mode === "real" && !realArmed) { setArmErr("Arme a operação real primeiro."); return; }
    setOpOn(next);
    // reiniciar logo após um stop → começa uma NOVA sessão (zera o session_profit),
    // senão o limite re-dispara na hora e parece que o botão não faz nada.
    const resetSession = next && !!stopCfg.reason;
    if (mode === "demo") {
      await db.from("fasttrade_demo_wallets").upsert({ user_id: uid, demo_enabled: next, ever_enabled: true, ...(resetSession ? { session_profit: 0, started_at: new Date().toISOString() } : {}) }, { onConflict: "user_id" });
    } else {
      await db.from("fasttrade_real_settings").upsert({ user_id: uid, enabled: next, ...(resetSession ? { session_profit: 0, stopped_reason: null } : {}) }, { onConflict: "user_id" });
    }
    if (resetSession) setStopCfg((c) => ({ ...c, reason: null, sessionProfit: 0 }));
  }, [opOn, mode, realArmed, stopCfg.reason]);

  const armReal = useCallback(async (on: boolean) => {
    setArmErr(null);
    const { data, error } = await db.rpc("fasttrade_real_arm", { p_on: on });
    if (error) { setArmErr(error.message || "não foi possível armar"); return; }
    setRealArmed(!!data?.armed);
    if (!on) setOpOn(false);
  }, []);

  const state = getState(asset);
  const history = getHistory(asset);

  // contador Win x Loss + lucro da sessão + último resultado
  const settled = useMemo(() => ops.filter((o) => o.result === "win" || o.result === "loss"), [ops]);
  // Histórico por ORDEM: junta entrada + gales da mesma cadeia numa linha só (detalhe nas etapas).
  const groupedOrders = useMemo(() => {
    const map = new Map<string, Op[]>();
    for (const o of settled) { const key = (o as any).chain_id || o.id; if (!map.has(key)) map.set(key, []); map.get(key)!.push(o); }
    const orders = [...map.values()].map((stages) => {
      stages.sort((a, b) => ((a as any).gale_step ?? 0) - ((b as any).gale_step ?? 0));
      const rep = stages[stages.length - 1];
      const net = stages.reduce((s, x) => s + Number(x.profit ?? 0), 0);
      const createdAt = stages.reduce((m, s) => (s.created_at > m ? s.created_at : m), stages[0].created_at);
      const maxGale = Math.max(...stages.map((s) => (s as any).gale_step ?? 0));
      return { rep, net, win: rep.result === "win", maxGale, createdAt };
    });
    orders.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return orders;
  }, [settled]);
  const wins = settled.filter((o) => o.result === "win").length;
  const losses = settled.filter((o) => o.result === "loss").length;
  const total = wins + losses;
  const winRate = total ? Math.round((wins / total) * 100) : 0;
  const sessionProfit = settled.reduce((a, o) => a + (o.profit ?? 0), 0);
  const last = settled[0];

  // ---- estado honesto do bot (espelha o deriveBotState do /roleta) ----
  const assetLabel = useCallback((k: string) => FT_ASSETS.find((a) => a.key === k)?.symbol ?? k.toUpperCase(), []);
  const activeStrats = useMemo(() => strats.filter((s) => s.active), [strats]);
  const activeAssets = useMemo(() => [...new Set(activeStrats.map((s) => s.asset))], [activeStrats]);
  const liveMultRef = useRef<HTMLSpanElement | null>(null);
  const livePhase = state.phase; // do ativo atualmente aberto no gráfico
  const currentAssetActive = activeAssets.includes(asset);
  const botState = useMemo<{ label: string; detail: string; tone: "off" | "wait" | "go" | "warn" }>(() => {
    if (mode === "real" && !realArmed) return { label: "Real desarmado", detail: "Arme a operação real para liberar entradas.", tone: "warn" };
    if (!opOn) return { label: "Parado", detail: "Nenhuma entrada será feita enquanto estiver parado.", tone: "off" };
    if (activeStrats.length === 0) return { label: "Ligado, sem estratégia", detail: "Ative ao menos uma estratégia na aba Estratégias.", tone: "warn" };
    if (mode === "real" && conn.status !== "connected") {
      const venceu = conn.status === "expired" || conn.status === "error";
      return {
        label: venceu ? "Conexão expirada" : "Carteira não conectada",
        detail: venceu
          ? "O token da carteira venceu. Reconecte na aba Conexão para as entradas voltarem — depois disso a conexão se renova sozinha."
          : "Conecte a carteira na aba Conexão para liberar as entradas.",
        tone: "warn",
      };
    }
    const names = activeAssets.map(assetLabel).join(", ");
    return { label: "Operando", detail: `Acompanhando ${activeAssets.length === 1 ? "o ativo" : "os ativos"} ${names}. A entrada só ocorre quando o padrão confirmar.`, tone: "go" };
  }, [mode, realArmed, opOn, activeStrats.length, activeAssets, assetLabel, conn.status]);
  const toneColor = { off: FT.muted, wait: "#4bd7ff", go: FT.up, warn: "#ffcf5a" } as const;

  // banner de resultado quando chega uma nova operação liquidada
  const [banner, setBanner] = useState<{ win: boolean; name: string; amt: number } | null>(null);
  const lastIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (!last) return;
    if (lastIdRef.current === null) { lastIdRef.current = last.id; return; }
    if (last.id !== lastIdRef.current) {
      lastIdRef.current = last.id;
      setBanner({ win: last.result === "win", name: last.strategy_name || "Estratégia", amt: last.profit ?? 0 });
      const t = setTimeout(() => setBanner(null), 2800);
      return () => clearTimeout(t);
    }
  // depende só do id: amarrar ao objeto `last` (recriado a cada render) cancelava o timeout
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [last?.id]);

  // contador que sobe (dopamina) quando aparece o resultado
  const [dispAmt, setDispAmt] = useState(0);
  useEffect(() => {
    if (!banner) return;
    const target = Math.abs(banner.amt); const t0 = performance.now(); let raf = 0;
    const run = (t: number) => { const k = Math.min(1, (t - t0) / 650); setDispAmt(target * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(run); };
    raf = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf);
  }, [banner]);

  // lucro da sessão com contagem animada (dopamina): sobe/desce do valor antigo ao novo
  const [dispSession, setDispSession] = useState(0);
  const prevSessionRef = useRef(0);
  useEffect(() => {
    const from = prevSessionRef.current, to = sessionProfit;
    prevSessionRef.current = to;
    if (from === to) { setDispSession(to); return; }
    const t0 = performance.now(); let raf = 0;
    const run = (t: number) => { const k = Math.min(1, (t - t0) / 650); setDispSession(from + (to - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(run); };
    raf = requestAnimationFrame(run);
    return () => cancelAnimationFrame(raf);
  }, [sessionProfit]);

  // o número do herói se ajusta à largura do card (nunca corta, seja R$ 2.538 ou R$ 123.456).
  // Mede um medidor invisível com o valor FINAL — não o número que está animando (que começa estreito).
  const heroWrapRef = useRef<HTMLDivElement>(null);
  const heroMeasureRef = useRef<HTMLSpanElement>(null);
  const [heroScale, setHeroScale] = useState(1);
  useLayoutEffect(() => {
    const wrap = heroWrapRef.current, m = heroMeasureRef.current;
    if (!wrap || !m) return;
    const avail = wrap.clientWidth, natural = m.scrollWidth;
    setHeroScale(natural > avail && natural > 0 ? avail / natural : 1);
  }, [sessionProfit, section, mode]);

  // micro-copy de antecipação enquanto opera
  const sparks = useMemo(() => Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2 + Math.random() * 0.5; const d = 55 + Math.random() * 55; return { dx: Math.cos(a) * d, dy: Math.sin(a) * d, dur: 0.6 + Math.random() * 0.5 }; }), []);

  const [busy, setBusy] = useState(false);
  const toggleStrat = async (s: Strat) => {
    setStrats((prev) => prev.map((x) => (x.id === s.id ? { ...x, active: !x.active } : x))); // otimista
    await db.rpc("fasttrade_strategy_set_active", { p_id: s.id, p_active: !s.active });
    load();
  };
  const delStrat = async (s: Strat) => {
    setStrats((prev) => prev.filter((x) => x.id !== s.id));
    await db.from("fasttrade_strategies").delete().eq("id", s.id);
    load();
  };
  const genAuto = async (risk: string) => {
    setBusy(true);
    try { await db.rpc("fasttrade_generate_auto", { p_asset: asset, p_risk: risk }); await load(); }
    finally { setBusy(false); }
  };
  const createManual = async (f: ManualForm) => {
    setBusy(true);
    try {
      const pattern =
        f.kind === "always" ? { kind: "always" }
        : f.kind === "absence" ? { kind: "absence", below: f.below, count: f.count }
        : { kind: "streak", dir: f.dir, thr: f.thr, count: f.count };
      await db.rpc("fasttrade_create_manual", {
        p_asset: asset, p_name: f.name || null, p_pattern: pattern, p_target: f.target,
        p_stake: f.stake, p_gales: f.gales, p_gale_mult: f.galeMult,
        p_cycles: f.cycles, p_cycle_mult: f.cycleMult,
        p_stop_win: f.stopWin || null, p_stop_loss: f.stopLoss || null,
      });
      await load();
    } finally { setBusy(false); }
  };
  const upd = (patch: Partial<ManualForm>) => setForm((f) => ({ ...f, ...patch }));
  const ninp: React.CSSProperties = { background: "#0a0f18", border: `1px solid ${FT.border2}`, borderRadius: 12, color: FT.text };
  const assetSym = FT_ASSETS.find((a) => a.key === asset)?.symbol ?? asset.toUpperCase();

  // enquanto verifica a sessão não mostra nada; sem sessão → landing do FastTrade_Bot
  if (authed !== true) return authed === false ? <FastTradeLanding /> : null;

  return (
    <div className="min-h-screen" style={{ background: "radial-gradient(130% 80% at 50% -10%,#0e1726 0%,#070b11 55%),#070b11", color: FT.text }}>
      {/* header */}
      <header className="sticky top-0 z-30 border-b px-[18px] py-3.5" style={{ background: "rgba(7,11,17,.72)", backdropFilter: "blur(18px)", borderColor: FT.border }}>
        <div className="mx-auto flex max-w-[480px] items-center gap-3">
          <div className="flex items-center gap-2.5">
            <CriptoBotMark size={40} />
            <div>
              <div className="text-base font-extrabold" style={{ background: "linear-gradient(90deg,#eaf1f8,#9fb2c9)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>CripTo<span style={{ background: "linear-gradient(90deg,#19e08e,#4bd7ff)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>Bot</span></div>
              <div className="mt-0.5 flex items-center gap-1.5 text-[10.5px]" style={{ color: FT.muted }}>
                <span className="h-1.5 w-1.5 animate-pulse rounded-full" style={{ background: connected ? FT.up : FT.down, boxShadow: `0 0 8px ${connected ? FT.up : FT.down}` }} />
                {connected ? "mercado ao vivo" : "conectando ao mercado…"}
              </div>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-xl px-3 py-1.5" style={{ background: "#0a0f18", border: "1px solid rgba(217,184,106,.28)" }}>
              <Wallet className="h-3.5 w-3.5 shrink-0" style={{ color: "#d9b86a" }} />
              <div className="text-right leading-tight">
                <div className="text-[8.5px] font-bold uppercase tracking-[.14em]" style={{ color: "#d9b86a" }}>{mode === "demo" ? "Carteira demo" : "Carteira"}</div>
                <div className="font-mono text-[15px] font-extrabold" style={{ color: mode === "demo" ? "#4bd7ff" : FT.up }}>
                  {mode === "demo"
                    ? (demoBal != null ? fmtBRL(Math.round(demoBal * 100)) : "—")
                    : (conn.balanceCents != null ? fmtBRL(conn.balanceCents) : "—")}
                </div>
              </div>
            </div>
            {uid && <AutoRoletaUserMenu userId={uid} onSignedOut={() => setAuthed(false)} />}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[480px] px-[18px] py-4">
        {/* ALERTA FORTE — carteira caiu: operação real para "do nada" se isto ficar escondido.
            Aparece em qualquer aba enquanto a conexão estiver vencida/erro, e leva à Conexão. */}
        {(conn.status === "expired" || conn.status === "error") && (
          <button onClick={() => setSection("con")}
            className="mb-3 flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left transition active:scale-[.99]"
            style={{ background: "rgba(255,74,97,.1)", border: "1px solid rgba(255,74,97,.45)", boxShadow: "0 10px 26px -14px rgba(255,74,97,.6)" }}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "rgba(255,74,97,.18)", color: FT.down }}>
              <Wallet className="h-5 w-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-extrabold" style={{ color: FT.down }}>Carteira desconectada — operação real parada</span>
              <span className="mt-0.5 block text-[11px]" style={{ color: FT.muted }}>A sessão da sua carteira venceu. Toque para reconectar — as entradas reais voltam logo em seguida.</span>
            </span>
            <span className="shrink-0 rounded-lg px-2.5 py-1.5 text-[11px] font-extrabold" style={{ background: FT.down, color: "#fff" }}>Reconectar</span>
          </button>
        )}

        {/* MOTIVO DA PARADA — stop win/loss com mensagem clara (demo deduzido, real lido). */}
        {stopCfg.reason && (() => {
          const winStop = stopCfg.reason === "stop win";
          const val = winStop ? stopCfg.stopWin : stopCfg.stopLoss;
          return (
            <div className="mb-3 rounded-2xl p-4" style={{ background: winStop ? "rgba(25,224,142,.1)" : "rgba(255,207,90,.1)", border: `1px solid ${winStop ? "rgba(25,224,142,.45)" : "rgba(255,207,90,.5)"}` }}>
              <div className="flex items-center gap-2 text-[13px] font-extrabold" style={{ color: winStop ? FT.up : "#ffcf5a" }}>
                {winStop ? <Trophy className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                {winStop ? "Stop Win batido — sessão encerrada no lucro" : "Stop Loss batido — sessão encerrada"}
              </div>
              <div className="mt-1 text-[11.5px]" style={{ color: FT.muted }}>
                {winStop
                  ? `Parei a operação ao lucrar ${val != null ? money(val) : "o seu alvo"} nesta sessão, pra garantir o ganho. Toque em Iniciar operação pra começar uma nova sessão.`
                  : `Parei a operação ao atingir o limite de perda${val != null ? ` de ${money(val)}` : ""} nesta sessão, pra proteger sua banca. Toque em Iniciar operação quando quiser recomeçar.`}
              </div>
            </div>
          );
        })()}

        {/* balão chamativo — acesso ao site do CripTrade (entre o topo e as vitórias) */}
        <CripTradeBanner />

        {/* fomo no topo — feed de vitórias correndo (entre o nome da plataforma e os ativos) */}
        <style>{FT_KEYFRAMES}</style>
        <div className="mb-3"><FastTradeSocialProof variant="ticker" /></div>

        {/* MERCADO — rótulo dourado (private bank) */}
        <div className="mb-2 mt-1 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em]" style={{ color: "#d9b86a" }}>
          <span className="h-px flex-1" style={{ background: "linear-gradient(90deg,transparent,rgba(217,184,106,.4))" }} />Mercado ao vivo<span className="h-px flex-1" style={{ background: "linear-gradient(270deg,transparent,rgba(217,184,106,.4))" }} />
        </div>
        {/* ativos */}
        <div className="grid grid-cols-4 gap-2.5">
          {FT_ASSETS.map((a) => {
            const on = a.key === asset, c = FT_ASSET_COLOR[a.key];
            return (
              <button key={a.key} onClick={() => setAsset(a.key)} className="flex flex-col items-center rounded-2xl px-1 py-2.5 transition"
                style={on ? { background: `${c}24`, border: `1px solid ${c}`, color: c, boxShadow: `0 8px 24px -10px ${c}99` } : { background: FT.panel, border: `1px solid ${FT.border}` }}>
                <b className="text-sm font-extrabold">{a.symbol}</b><small className="text-[9.5px]" style={{ color: FT.faint }}>{a.name}</small>
              </button>
            );
          })}
        </div>

        {/* gráfico + camada de operação/resultado */}
        <style>{FT_KEYFRAMES}</style>
        <div className="relative mt-3.5 overflow-hidden rounded-[22px]">
          <FastTradeChart asset={asset} state={state} history={history} liveMultRef={liveMultRef} heightClass="h-[340px]" />

          {/* multiplicador ao vivo — pequeno, canto superior direito (evolução em %) */}
          <span ref={liveMultRef} className="absolute right-3.5 top-3 z-10 font-mono text-[14px] font-extrabold tabular-nums transition-opacity"
            style={{ opacity: 0, textShadow: "0 0 14px rgba(25,224,142,.5)" }} />

          {/* indicador de operação — destaque (ocupa o espaço do antigo headline %) */}
          {opOn && activeStrats.length > 0 && !banner && (() => {
            // Ciclo real: estratégia/alvo só aparecem quando há ORDEM ABERTA. Sem ordem, a I.A
            // está analisando (e o momento do resultado vem no card de Win/Loss).
            const op = !currentAssetActive
              ? { label: "IA ATIVA", color: FT.up, asset: activeAssets.map(assetLabel).join(" · "), sub: "operando outros ativos" }
              : { label: "ANALISANDO", color: "#4bd7ff", asset: assetSym, sub: livePhase === "betting" ? "aguardando pregão" : "buscando entrada" };
            return (
              <div className="absolute left-4 top-3.5 z-10" style={{ animation: "ftFloat .4s ease both" }}>
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full rounded-full opacity-60" style={{ background: op.color, animation: "ftPulse 1.2s ease-in-out infinite" }} />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full" style={{ background: op.color, boxShadow: `0 0 12px ${op.color}` }} />
                  </span>
                  <span className="text-[14.5px] font-extrabold uppercase tracking-[.08em]" style={{ color: op.color, textShadow: `0 0 18px ${op.color}66` }}>{op.label}</span>
                </div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="text-[22px] font-extrabold leading-none" style={{ color: FT.text }}>{op.asset}</span>
                  {op.sub && <span className="text-[10.5px] font-semibold" style={{ color: FT.faint }}>{op.sub}</span>}
                </div>
              </div>
            );
          })()}

          {/* resultado premium (dopamina) na frente do gráfico */}
          {banner && (
            <div className="pointer-events-none absolute left-1/2 top-1/2 z-20" style={{ animation: "ftPop .5s cubic-bezier(.2,1.3,.4,1) both" }}>
              {banner.win && sparks.map((p, i) => (
                <i key={i} className="absolute left-1/2 top-1/2 block h-1.5 w-1.5 rounded-full"
                  style={{ background: i % 3 ? FT.up : "#9ff6cf", ["--dx" as any]: `${p.dx}px`, ["--dy" as any]: `${p.dy}px`, animation: `ftSpark ${p.dur}s ease-out both` }} />
              ))}
              <div className="relative flex min-w-[190px] flex-col items-center rounded-[26px] px-7 py-5"
                style={banner.win
                  ? { background: "linear-gradient(180deg,rgba(21,47,35,.97),rgba(9,22,16,.97))", border: "1px solid rgba(25,224,142,.55)", ["--g" as any]: "rgba(25,224,142,.45)", animation: "ftGlow 1.4s ease-in-out infinite" }
                  : { background: "linear-gradient(180deg,rgba(45,20,26,.97),rgba(22,9,13,.97))", border: "1px solid rgba(255,74,97,.5)", boxShadow: "0 18px 50px -14px rgba(255,74,97,.5)" }}>
                <div className="flex items-center gap-1.5 text-[12px] font-extrabold uppercase tracking-[.14em]" style={{ color: banner.win ? "#f0d998" : FT.down }}>
                  {banner.win ? <><Trophy className="h-3.5 w-3.5" /> Ganhou</> : <>Não foi dessa</>}
                </div>
                <div className="mt-1 font-mono font-extrabold leading-none" style={{ fontSize: banner.win ? 40 : 34, color: banner.win ? "#eafff5" : "#ffe9ec", textShadow: banner.win ? "0 0 32px rgba(25,224,142,.7)" : "none" }}>
                  {banner.win ? "+" : "−"}{money(dispAmt)}
                </div>
                <div className="mt-1.5 flex max-w-[210px] items-center gap-1 truncate text-[11px]" style={{ color: FT.muted }}>
                  <TrendingUp className="h-3 w-3 shrink-0" style={{ color: banner.win ? FT.up : FT.muted }} />{banner.name}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* tira de resultados */}
        <div className="mt-3 flex gap-2 overflow-auto pb-0.5">
          {history.slice(0, 16).map((r) => (
            <span key={r.roundId} className="shrink-0 rounded-lg border px-2 py-1 text-[11.5px] font-extrabold"
              style={r.crashMult >= 2 ? { color: FT.up, background: "rgba(25,224,142,.1)", borderColor: "rgba(25,224,142,.25)" } : { color: FT.down, background: "rgba(255,74,97,.1)", borderColor: "rgba(255,74,97,.25)" }}>{Math.round(r.crashMult * 100)}%</span>
          ))}
        </div>

        {/* stats ao vivo — limite da dobra (operando / pago hoje / acerto) */}
        <div className="mt-3"><FastTradeSocialProof variant="stats" /></div>

        {/* nav */}
        <nav className="mt-4 flex gap-0.5 overflow-auto rounded-2xl p-1" style={panel}>
          {SECTIONS.map((s) => {
            const on = s.k === section, Icon = s.icon;
            return (
              <button key={s.k} onClick={() => setSection(s.k)} className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 py-2.5 text-xs font-bold transition"
                style={on ? { color: "#04140c", background: "linear-gradient(180deg,#27ec9b,#13c585)", boxShadow: "0 6px 18px -8px rgba(25,224,142,.8)" } : { color: FT.muted }}>
                <Icon className="h-3.5 w-3.5" />{s.label}
              </button>
            );
          })}
        </nav>

        <div className="mt-[18px] pb-10">
          {/* OPERAÇÃO */}
          {section === "op" && (
            <div style={panel} className="p-4">
              {/* seletor de modo — dopamina: pílula ativa preenchida com brilho */}
              <div className="flex gap-2 rounded-2xl p-1.5" style={{ background: "#0a0f18", border: `1px solid ${FT.border}` }}>
                <button onClick={() => setMode("demo")} className="flex-1 rounded-xl py-3 text-[14px] font-extrabold transition-all" style={mode === "demo" ? { color: "#071018", background: "linear-gradient(180deg,#5fe0ff,#28b6e6)", boxShadow: "0 12px 26px -12px rgba(75,215,255,.8)" } : { color: FT.muted, background: "transparent" }}>Demo</button>
                <button onClick={() => setMode("real")} className="flex-1 rounded-xl py-3 text-[14px] font-extrabold transition-all" style={mode === "real" ? { color: "#04140c", background: "linear-gradient(180deg,#27ec9b,#12bd80)", boxShadow: "0 12px 26px -12px rgba(25,224,142,.85)" } : { color: FT.muted, background: "transparent" }}>Real</button>
              </div>

              {/* SESSÃO — realizado (número grande, animado) */}
              <div className="mt-4 mb-1.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em]" style={{ color: "#d9b86a" }}>
                <span className="h-px flex-1" style={{ background: "linear-gradient(90deg,transparent,rgba(217,184,106,.4))" }} />Sessão<span className="h-px flex-1" style={{ background: "linear-gradient(270deg,transparent,rgba(217,184,106,.4))" }} />
              </div>
              {(() => {
                const pos = sessionProfit >= 0;
                const c = pos ? FT.up : FT.down;
                return (
                  <div className="relative overflow-hidden rounded-[22px] p-5" style={{ background: `radial-gradient(130% 120% at 50% -20%, ${pos ? "rgba(25,224,142,.18)" : "rgba(255,74,97,.16)"}, rgba(10,15,24,.2)), #0a0f18`, border: `1px solid ${pos ? "rgba(25,224,142,.4)" : "rgba(255,74,97,.4)"}`, boxShadow: `0 18px 50px -24px ${pos ? "rgba(25,224,142,.55)" : "rgba(255,74,97,.5)"}` }}>
                    <div className="relative flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-[.08em]" style={{ color: pos ? "#7fe9bd" : "#f5a3ad" }}>Realizado da sessão</span>
                      <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: c }}>{pos ? "▲ em alta" : "▼ em baixa"}</span>
                    </div>
                    <div ref={heroWrapRef} className="relative mt-1.5 overflow-hidden">
                      {/* medidor invisível com o valor FINAL — define a escala certa mesmo com o número animando */}
                      <span ref={heroMeasureRef} aria-hidden className="pointer-events-none invisible absolute left-0 top-0 inline-flex items-baseline gap-1.5 whitespace-nowrap font-mono">
                        <span className="text-[18px] font-extrabold">+</span>
                        <span className="text-[44px] font-extrabold leading-none">{money(Math.abs(sessionProfit))}</span>
                      </span>
                      <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap font-mono" style={{ transform: `scale(${heroScale})`, transformOrigin: "left center" }}>
                        <span className="text-[18px] font-extrabold" style={{ color: pos ? "#8fe9c4" : "#f5a3ad" }}>{pos ? "+" : "−"}</span>
                        <span className="text-[44px] font-extrabold leading-none" style={{ color: pos ? "#eafff5" : "#ffe9ec", textShadow: `0 0 30px ${pos ? "rgba(25,224,142,.65)" : "rgba(255,74,97,.5)"}` }}>{money(Math.abs(dispSession))}</span>
                      </span>
                    </div>
                    <div className="relative mt-3 flex gap-4 text-[11px] font-semibold" style={{ color: FT.muted }}>
                      <span><b style={{ color: FT.up }}>{wins}</b> wins</span>
                      <span><b style={{ color: FT.down }}>{losses}</b> loss</span>
                      <span><b style={{ color: FT.text }}>{winRate}%</b> acerto</span>
                    </div>
                  </div>
                );
              })()}
              <div className="mt-3 h-1.5 overflow-hidden rounded-full" style={{ background: "rgba(255,74,97,.4)" }}><i className="block h-full rounded-full transition-all" style={{ width: `${winRate}%`, background: FT.up }} /></div>

              {/* ROBÔ — aviso claro, impossível não ver (bot ligado/parado) */}
              <div className="mt-4 mb-1.5 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[.2em]" style={{ color: "#d9b86a" }}>
                <span className="h-px flex-1" style={{ background: "linear-gradient(90deg,transparent,rgba(217,184,106,.4))" }} />Robô<span className="h-px flex-1" style={{ background: "linear-gradient(270deg,transparent,rgba(217,184,106,.4))" }} />
              </div>
              <div className="overflow-hidden rounded-2xl" style={{ background: botState.tone === "go" ? "linear-gradient(115deg,rgba(25,224,142,.16),rgba(10,15,24,.35))" : "#0a0f18", border: `1px solid ${botState.tone === "go" ? "rgba(25,224,142,.5)" : botState.tone === "warn" ? "rgba(255,207,90,.4)" : FT.border}`, boxShadow: botState.tone === "go" ? "0 16px 42px -22px rgba(25,224,142,.75)" : "none" }}>
                <div className="flex items-center gap-2.5 px-4 pt-3.5">
                  <span className="relative flex h-3 w-3">
                    {botState.tone === "go" && <span className="absolute inline-flex h-full w-full rounded-full opacity-60" style={{ background: FT.up, animation: "ftPulse 1.1s ease-in-out infinite" }} />}
                    <span className="relative inline-flex h-3 w-3 rounded-full" style={{ background: toneColor[botState.tone], boxShadow: botState.tone === "go" ? `0 0 14px ${FT.up}` : "none" }} />
                  </span>
                  <span className="text-[16px] font-extrabold tracking-tight" style={{ color: toneColor[botState.tone] }}>{botState.tone === "go" ? "Operando ao vivo" : botState.label}</span>
                  <span className="ml-auto rounded-full px-2 py-0.5 text-[10px] font-extrabold" style={{ background: mode === "demo" ? "rgba(75,215,255,.15)" : "rgba(25,224,142,.15)", color: mode === "demo" ? "#4bd7ff" : FT.up }}>{mode === "demo" ? "DEMO" : "REAL"}</span>
                </div>
                <div className="px-4 pb-3 pt-1 text-[11.5px]" style={{ color: FT.muted }}>{botState.detail}</div>
                <div className="grid grid-cols-2 gap-px" style={{ background: FT.border }}>
                  <div className="px-4 py-2.5" style={{ background: "#0a0f18" }}>
                    <div className="text-[9.5px] font-bold uppercase tracking-wide" style={{ color: FT.faint }}>Ativos em operação</div>
                    <div className="mt-0.5 truncate text-[13px] font-extrabold" style={{ color: activeAssets.length ? FT.text : FT.muted }}>{activeAssets.length ? activeAssets.map(assetLabel).join(" · ") : "nenhum"}</div>
                  </div>
                  <div className="px-4 py-2.5" style={{ background: "#0a0f18" }}>
                    <div className="text-[9.5px] font-bold uppercase tracking-wide" style={{ color: FT.faint }}>Estratégias ativas</div>
                    <div className="mt-0.5 text-[13px] font-extrabold" style={{ color: activeStrats.length ? FT.text : FT.muted }}>{activeStrats.length} de {strats.length}</div>
                  </div>
                </div>
              </div>

              {mode === "real" && !realArmed && (
                <div className="mt-3 rounded-2xl p-3.5" style={{ background: "rgba(255,74,97,.08)", border: "1px solid rgba(255,74,97,.35)" }}>
                  <div className="flex items-center gap-2 text-[13px] font-extrabold" style={{ color: FT.down }}><ShieldCheck className="h-4 w-4" /> Operação com saldo REAL</div>
                  <div className="mt-1 text-[11px]" style={{ color: FT.muted }}>Suas apostas serão feitas de verdade na carteira conectada do FastFlight. Conecte a carteira na aba Conexão antes de armar.</div>
                  <label className="mt-2.5 flex cursor-pointer items-center gap-2 text-[12px]" style={{ color: FT.text }}>
                    <input type="checkbox" checked={armAck} onChange={(e) => setArmAck(e.target.checked)} className="h-4 w-4 accent-[#ff4a61]" />
                    Entendo que vou operar com dinheiro real.
                  </label>
                  {armErr && <div className="mt-2 text-[11px]" style={{ color: FT.down }}>{armErr}</div>}
                  <button disabled={!armAck} onClick={() => armReal(true)} className="mt-2.5 h-11 w-full rounded-xl text-[13px] font-extrabold disabled:opacity-50" style={{ background: "linear-gradient(180deg,#ff5f73,#e23950)", color: "#fff" }}>Armar operação real</button>
                </div>
              )}
              {mode === "real" && realArmed && (
                <div className="mt-3 flex items-center justify-between rounded-2xl px-3.5 py-2.5" style={{ background: "rgba(25,224,142,.08)", border: "1px solid rgba(25,224,142,.3)" }}>
                  <span className="flex items-center gap-2 text-[12px] font-bold" style={{ color: FT.up }}><ShieldCheck className="h-4 w-4" /> Real armado</span>
                  <button onClick={() => { setArmAck(false); armReal(false); }} className="text-[12px] font-bold" style={{ color: FT.muted }}>Desarmar</button>
                </div>
              )}
              <button disabled={!last} onClick={() => last && setOpDetail(last)} className="mt-3.5 flex w-full items-center justify-between rounded-xl px-3.5 py-3 text-left text-[13px] transition active:scale-[.99] disabled:active:scale-100" style={{ background: "#0a0f18", border: `1px solid ${FT.border}` }}>
                <span className="flex items-center gap-1.5" style={{ color: FT.muted }}>
                  <span className="text-[10px] uppercase tracking-wide" style={{ color: FT.faint }}>Último resultado</span>
                  {last ? <b style={{ color: FT.text }}>{last.strategy_name || "Estratégia"}</b> : <span>—</span>}
                </span>
                {last && <span className="flex items-center gap-1.5 font-mono font-extrabold" style={{ color: last.result === "win" ? FT.up : FT.down }}>{last.result === "win" ? "+" : "-"}{money(Math.abs(last.profit ?? 0))}<span style={{ color: FT.faint }}>›</span></span>}
              </button>
              <button onClick={toggleOp} className="mt-4 flex h-14 w-full items-center justify-center gap-2.5 rounded-2xl text-base font-extrabold transition"
                style={opOn ? { color: "#fff", background: "linear-gradient(180deg,#ff5f73,#e23950)", boxShadow: "0 14px 30px -12px rgba(255,74,97,.6)" } : { color: "#04140c", background: "linear-gradient(180deg,#27ec9b,#12bd80)", boxShadow: "0 14px 30px -12px rgba(25,224,142,.75)" }}>
                {opOn ? <><Square className="h-5 w-5" /> Parar operação</> : <><Zap className="h-5 w-5" /> Iniciar operação</>}
              </button>
              <div className="mt-2 text-center text-[10.5px] leading-relaxed" style={{ color: FT.faint }}>
                {(stopCfg.stopWin || stopCfg.stopLoss)
                  ? <>Stop Win encerra a sessão ao <b style={{ color: FT.up }}>lucrar {stopCfg.stopWin ? money(stopCfg.stopWin) : "o valor"}</b>; Stop Loss encerra ao <b style={{ color: FT.down }}>perder {stopCfg.stopLoss ? money(stopCfg.stopLoss) : "o limite"}</b>. Ajuste na aba Gestão.</>
                  : <>Defina <b style={{ color: FT.text }}>Stop Win</b> (encerra no lucro) e <b style={{ color: FT.text }}>Stop Loss</b> (encerra na perda) na aba Gestão pra operar com limite de segurança.</>}
              </div>
            </div>
          )}

          {/* ESTRATÉGIAS */}
          {section === "est" && (
            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[.2em]" style={{ color: "#d9b86a" }}>Estratégias</div>
              <div className="text-sm font-extrabold text-white">Suas estratégias</div>
              <div className="mb-3 text-[11px]" style={{ color: FT.muted }}>Modelos I.A com padrão protegido, e manuais que você cria.</div>

              <div className="mb-3.5 grid grid-cols-2 gap-2.5">
                <button onClick={() => setModal("auto")} className="flex items-center justify-center gap-2 rounded-2xl py-3 text-[13px] font-extrabold transition active:scale-[.98]"
                  style={{ background: "linear-gradient(135deg,rgba(124,140,255,.2),rgba(75,215,255,.14))", border: "1px solid rgba(124,140,255,.4)", color: "#bcc6ff" }}>
                  <Sparkles className="h-4 w-4" /> Gerar com I.A
                </button>
                <button onClick={() => { setForm(DEFAULT_FORM); setModal("manual"); }} className="flex items-center justify-center gap-2 rounded-2xl py-3 text-[13px] font-extrabold transition active:scale-[.98]"
                  style={{ background: FT.panel, border: `1px solid ${FT.border2}`, color: FT.text }}>
                  <Plus className="h-4 w-4" /> Criar manual
                </button>
              </div>

              {strats.length === 0 && <div className="rounded-2xl py-10 text-center text-xs" style={{ ...panel, color: FT.muted }}>Nenhuma estratégia ainda. Gere um modelo I.A ou crie a sua.</div>}
              {strats.map((s) => {
                const auto = s.origin !== "manual";
                const acc = auto ? "#9fb0ff" : FT.up;
                return (
                  <div key={s.id} className="mb-2.5 rounded-2xl p-3.5" style={{ background: "#0a0f18", border: `1px solid ${s.active ? acc + "66" : FT.border}` }}>
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={auto ? { background: "rgba(124,140,255,.18)", color: acc, border: "1px solid rgba(124,140,255,.3)" } : { background: "rgba(25,224,142,.16)", color: acc, border: "1px solid rgba(25,224,142,.3)" }}>{auto ? <Bot className="h-5 w-5" /> : <Star className="h-5 w-5" />}</div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2"><span className="truncate text-sm font-extrabold">{s.name}</span><span className="shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide" style={{ background: `${acc}22`, color: acc }}>{auto ? "I.A" : "Manual"}</span></div>
                        <div className="text-[11px]" style={{ color: FT.muted }}>Sai em <b style={{ color: FT.text }}>{fmtMult(s.target_mult)}</b> · {FT_ASSETS.find((a) => a.key === s.asset)?.symbol ?? s.asset.toUpperCase()}</div>
                      </div>
                      <button onClick={() => toggleStrat(s)} className="relative h-[26px] w-[46px] shrink-0 rounded-full transition" style={{ background: s.active ? FT.up : "#1a2230" }}>
                        <i className="absolute top-[3px] h-5 w-5 rounded-full bg-white transition-all" style={{ left: s.active ? 23 : 3 }} />
                      </button>
                    </div>
                    <div className="mt-2.5 flex items-center gap-1.5 text-[10.5px]">
                      {auto
                        ? <span className="flex items-center gap-1 rounded-lg px-2 py-1" style={{ background: "rgba(124,140,255,.1)", color: "#aeb8ff" }}><ShieldCheck className="h-3 w-3" /> Padrão I.A protegido</span>
                        : <span className="rounded-lg px-2 py-1" style={{ background: "#0f1725", color: FT.muted }}>{patternLabel(s.pattern)}</span>}
                      {s.backtest_rate != null && <span className="rounded-lg px-2 py-1 font-bold" style={{ background: "rgba(25,224,142,.12)", color: FT.up }}>{s.backtest_rate}% assertividade</span>}
                      {s.gales > 0 && <span className="rounded-lg px-2 py-1" style={{ background: "#0f1725", color: FT.muted }}>{s.gales}G</span>}
                      <button onClick={() => delStrat(s)} className="ml-auto flex h-7 w-7 items-center justify-center rounded-lg" style={{ background: "#131a28", color: FT.down }}><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* HISTÓRICO */}
          {section === "hist" && (
            <div>
              <div className="mb-1.5 text-[10px] font-bold uppercase tracking-[.2em]" style={{ color: "#d9b86a" }}>Histórico</div>
              <div className="text-sm font-extrabold text-white">Histórico de operações</div>
              <div className="mb-3 text-[11px]" style={{ color: FT.muted }}>Resultado, estratégia, multiplicador e lucro.</div>
              {groupedOrders.length === 0 && <div className="rounded-2xl py-10 text-center text-xs" style={{ ...panel, color: FT.muted }}>Nenhuma operação ainda. Inicie a operação na aba Operação.</div>}
              {groupedOrders.map(({ rep: o, net, win, maxGale }) => (
                <button key={o.id} onClick={() => setOpDetail(o)} className="mb-2 flex w-full items-center gap-3 rounded-xl p-3 text-left transition active:scale-[.99]" style={{ background: "#0a0f18", border: `1px solid ${FT.border}` }}>
                  <div className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg text-sm font-extrabold" style={win ? { color: FT.up, background: "rgba(25,224,142,.12)" } : { color: FT.down, background: "rgba(255,74,97,.12)" }}>{win ? "✓" : "✗"}</div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-extrabold">{o.strategy_name || "Estratégia"}</div>
                    <div className="text-[11px]" style={{ color: FT.muted }}>{assetLabel(o.asset)} · fechou em {o.crash != null ? fmtMult(o.crash) : "—"}{maxGale > 0 ? ` · ${maxGale} ${maxGale === 1 ? "gale" : "gales"}` : " · sem gale"}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono font-bold" style={{ color: win ? FT.up : FT.down }}>{net >= 0 ? "+" : "-"}{money(Math.abs(net))}</div>
                    <div className="text-[10px]" style={{ color: FT.faint }}>{o.created_at ? new Date(o.created_at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : ""} ›</div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {section === "ges" && <FastTradeGestao mode={mode} />}
          {section === "con" && <FastTradeConnection />}
        </div>
      </main>

      {/* DETALHE DA OPERAÇÃO */}
      {opDetail && (() => {
        const o = opDetail; const win = o.result === "win";
        const stages = settled.filter((x: any) => o.chain_id && x.chain_id === o.chain_id).sort((a: any, b: any) => (a.gale_step ?? 0) - (b.gale_step ?? 0));
        const Row = ({ k, v }: { k: string; v: any }) => (
          <div className="flex items-center justify-between py-2" style={{ borderBottom: `1px solid ${FT.border}` }}>
            <span className="text-[12px]" style={{ color: FT.muted }}>{k}</span>
            <span className="text-[12.5px] font-bold" style={{ color: FT.text }}>{v}</span>
          </div>
        );
        return (
          <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ background: "rgba(3,6,11,.72)", backdropFilter: "blur(6px)" }} onClick={() => setOpDetail(null)}>
            <div className="w-full max-w-[480px] rounded-t-3xl p-5 pb-7" style={{ background: "linear-gradient(180deg,#0d1420,#080c13)", border: `1px solid ${FT.border}`, borderBottom: "none", maxHeight: "92vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
              <div className="mx-auto mb-4 h-1 w-10 rounded-full" style={{ background: FT.border2 }} />
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-extrabold" style={win ? { color: FT.up, background: "rgba(25,224,142,.12)" } : { color: FT.down, background: "rgba(255,74,97,.12)" }}>{win ? "✓" : "✗"}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-base font-extrabold">{o.strategy_name || "Estratégia"}</div>
                  <div className="text-[11px]" style={{ color: win ? FT.up : FT.down }}>{win ? "Ganhou" : "Não foi dessa"}</div>
                </div>
                <div className="font-mono text-lg font-extrabold" style={{ color: win ? FT.up : FT.down }}>{win ? "+" : "-"}{money(Math.abs(o.profit ?? 0))}</div>
              </div>
              <div className="mt-4">
                <Row k="Ativo" v={assetLabel(o.asset)} />
                <Row k="Horário" v={o.created_at ? new Date(o.created_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—"} />
                <Row k="Rodada" v={`#${o.trigger_round_id ?? o.round_id ?? "—"}`} />
                <Row k="Multiplicador da rodada" v={o.crash != null ? fmtMult(o.crash) : "—"} />
                <Row k="Alvo (saída)" v={o.target_mult != null ? fmtMult(o.target_mult) : "—"} />
                <Row k="Ficha da entrada" v={o.stake != null ? money(o.stake) : "—"} />
                <Row k="Gale" v={(o.gale_step ?? 0) > 0 ? `${o.gale_step}º gale` : "sem gale"} />
                <Row k="Ciclo" v={(o.cycle_level ?? 0) > 0 ? `${o.cycle_level}º ciclo` : "1º ciclo"} />
              </div>
              {stages.length > 1 && (
                <div className="mt-4">
                  <div className="mb-2 text-[11px] font-bold uppercase tracking-wide" style={{ color: FT.faint }}>Etapas desta entrada</div>
                  {stages.map((st: any, i: number) => {
                    const sw = st.result === "win";
                    return (
                      <div key={st.id} className="flex items-center gap-2.5 py-1.5">
                        <span className="text-[11px]" style={{ color: FT.faint }}>{i === 0 ? "Entrada" : `${st.gale_step}º gale`}</span>
                        <span className="flex-1 text-[11.5px]" style={{ color: FT.muted }}>ficha {st.stake != null ? money(st.stake) : "—"} · fechou em {st.crash != null ? fmtMult(st.crash) : "—"}</span>
                        <span className="font-mono text-[11.5px] font-bold" style={{ color: sw ? FT.up : FT.down }}>{sw ? "+" : "-"}{money(Math.abs(st.profit ?? 0))}</span>
                      </div>
                    );
                  })}
                  {(() => {
                    const net = stages.reduce((acc: number, x: any) => acc + Number(x.profit ?? 0), 0);
                    const pos = net >= 0;
                    return (
                      <div className="mt-2 flex items-center justify-between rounded-xl px-3 py-2.5" style={{ background: pos ? "rgba(25,224,142,.08)" : "rgba(255,74,97,.08)", border: `1px solid ${pos ? "rgba(25,224,142,.25)" : "rgba(255,74,97,.25)"}` }}>
                        <span className="text-[12px] font-bold" style={{ color: FT.text }}>Líquido da entrada</span>
                        <span className="font-mono text-[14px] font-extrabold" style={{ color: pos ? FT.up : FT.down }}>{pos ? "+" : "-"}{money(Math.abs(net))}</span>
                      </div>
                    );
                  })()}
                </div>
              )}
              <button onClick={() => setOpDetail(null)} className="mt-5 w-full rounded-2xl py-3 text-[13px] font-extrabold" style={{ background: "#0a0f18", border: `1px solid ${FT.border}`, color: FT.text }}>Fechar</button>
            </div>
          </div>
        );
      })()}

      {/* MODAIS */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center" style={{ background: "rgba(3,6,11,.72)", backdropFilter: "blur(6px)" }} onClick={() => !busy && setModal(null)}>
          <div className="w-full max-w-[480px] rounded-t-3xl p-5 pb-7" style={{ background: "linear-gradient(180deg,#0d1420,#080c13)", border: `1px solid ${FT.border}`, borderBottom: "none", maxHeight: "92vh", overflowY: "auto" }} onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto mb-4 h-1 w-10 rounded-full" style={{ background: FT.border2 }} />

            {modal === "auto" && (
              <div>
                <div className="flex items-center gap-2.5"><div className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: "rgba(124,140,255,.18)", color: "#9fb0ff", border: "1px solid rgba(124,140,255,.3)" }}><Sparkles className="h-5 w-5" /></div><div className="text-base font-extrabold">Gerar modelo I.A</div></div>
                <p className="mt-2 text-[12px] leading-relaxed" style={{ color: FT.muted }}>A I.A monta um padrão e mede a assertividade no histórico de <b style={{ color: FT.text }}>{assetSym}</b>. O gatilho fica protegido — você acompanha só a entrada e o resultado.</p>
                <div className="mt-4 text-[11px] font-bold uppercase tracking-wide" style={{ color: FT.faint }}>Perfil de risco</div>
                <div className="mt-2 space-y-2">
                  {([["conservador", "Conservador", "Entradas mais raras e seguras, alvo menor"], ["moderado", "Moderado", "Equilíbrio entre frequência e alvo"], ["agressivo", "Agressivo", "Mais entradas, alvo maior, mais gale"]] as const).map(([k, t, d]) => (
                    <button key={k} onClick={() => setAutoRisk(k)} className="flex w-full items-center gap-3 rounded-2xl p-3 text-left transition" style={{ background: autoRisk === k ? "rgba(124,140,255,.14)" : "#0a0f18", border: `1px solid ${autoRisk === k ? "#7c8cff" : FT.border}` }}>
                      <div className="h-4 w-4 shrink-0 rounded-full border-2" style={{ borderColor: autoRisk === k ? "#9fb0ff" : FT.border2, background: autoRisk === k ? "#9fb0ff" : "transparent" }} />
                      <div><div className="text-[13px] font-extrabold">{t}</div><div className="text-[11px]" style={{ color: FT.muted }}>{d}</div></div>
                    </button>
                  ))}
                </div>
                <button disabled={busy} onClick={async () => { await genAuto(autoRisk); setModal(null); }} className="mt-5 flex h-13 w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[15px] font-extrabold disabled:opacity-60" style={{ background: "linear-gradient(135deg,#7c8cff,#4bd7ff)", color: "#071018" }}>
                  {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Sparkles className="h-5 w-5" />} {busy ? "Gerando…" : "Gerar modelo"}
                </button>
              </div>
            )}

            {modal === "manual" && (
              <div>
                <div className="flex items-center gap-2.5"><div className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: "rgba(25,224,142,.16)", color: FT.up, border: "1px solid rgba(25,224,142,.3)" }}><Star className="h-5 w-5" /></div><div className="text-base font-extrabold">Criar estratégia manual</div><button onClick={() => setModal(null)} className="ml-auto text-[color:var(--m)]" style={{ color: FT.muted }}><X className="h-5 w-5" /></button></div>
                <p className="mt-1.5 text-[12px]" style={{ color: FT.muted }}>Ativo <b style={{ color: FT.text }}>{assetSym}</b> (troque nos chips acima).</p>

                <div className="mt-4 text-[11px] font-bold uppercase tracking-wide" style={{ color: FT.faint }}>Nome (opcional)</div>
                <input value={form.name} onChange={(e) => upd({ name: e.target.value })} placeholder="Minha estratégia" className="mt-1.5 h-11 w-full px-3 text-sm outline-none" style={ninp} />

                <div className="mt-4 text-[11px] font-bold uppercase tracking-wide" style={{ color: FT.faint }}>Gatilho de entrada</div>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {([["always", "Toda rodada"], ["absence", "Ausência"], ["streak", "Sequência"]] as const).map(([k, t]) => (
                    <button key={k} onClick={() => upd({ kind: k })} className="rounded-xl py-2.5 text-[12px] font-bold" style={{ background: form.kind === k ? "rgba(25,224,142,.14)" : "#0a0f18", border: `1px solid ${form.kind === k ? FT.up : FT.border}`, color: form.kind === k ? FT.up : FT.text }}>{t}</button>
                  ))}
                </div>
                {form.kind === "absence" && (
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <label className="text-[11px]" style={{ color: FT.muted }}>Abaixo de (x)<input type="number" step="0.1" value={form.below} onChange={(e) => upd({ below: +e.target.value })} className="mt-1 h-10 w-full px-3 text-sm outline-none" style={ninp} /></label>
                    <label className="text-[11px]" style={{ color: FT.muted }}>Por N rodadas<input type="number" value={form.count} onChange={(e) => upd({ count: +e.target.value })} className="mt-1 h-10 w-full px-3 text-sm outline-none" style={ninp} /></label>
                  </div>
                )}
                {form.kind === "streak" && (
                  <div className="mt-2 space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      {([["low", "Abaixo"], ["high", "Acima"]] as const).map(([k, t]) => (
                        <button key={k} onClick={() => upd({ dir: k })} className="rounded-xl py-2.5 text-[12px] font-bold" style={{ background: form.dir === k ? "rgba(25,224,142,.14)" : "#0a0f18", border: `1px solid ${form.dir === k ? FT.up : FT.border}`, color: form.dir === k ? FT.up : FT.text }}>{t}</button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="text-[11px]" style={{ color: FT.muted }}>Limite (x)<input type="number" step="0.1" value={form.thr} onChange={(e) => upd({ thr: +e.target.value })} className="mt-1 h-10 w-full px-3 text-sm outline-none" style={ninp} /></label>
                      <label className="text-[11px]" style={{ color: FT.muted }}>Por N rodadas<input type="number" value={form.count} onChange={(e) => upd({ count: +e.target.value })} className="mt-1 h-10 w-full px-3 text-sm outline-none" style={ninp} /></label>
                    </div>
                  </div>
                )}

                <div className="mt-4 grid grid-cols-2 gap-2">
                  <label className="text-[11px]" style={{ color: FT.muted }}>Sai em (x)<input type="number" step="0.1" value={form.target} onChange={(e) => upd({ target: +e.target.value })} className="mt-1 h-10 w-full px-3 text-sm outline-none" style={ninp} /></label>
                  <label className="text-[11px]" style={{ color: FT.muted }}>Entrada R$ (0 = banca)<input type="number" step="0.5" value={form.stake} onChange={(e) => upd({ stake: +e.target.value })} className="mt-1 h-10 w-full px-3 text-sm outline-none" style={ninp} /></label>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <label className="text-[11px]" style={{ color: FT.muted }}>Gale (qtd)<input type="number" value={form.gales} onChange={(e) => upd({ gales: +e.target.value })} className="mt-1 h-10 w-full px-3 text-sm outline-none" style={ninp} /></label>
                  <label className="text-[11px]" style={{ color: FT.muted }}>Mult. do gale<input type="number" step="0.1" value={form.galeMult} onChange={(e) => upd({ galeMult: +e.target.value })} className="mt-1 h-10 w-full px-3 text-sm outline-none" style={ninp} /></label>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <label className="text-[11px]" style={{ color: FT.muted }}>Stop win R$ (0 = off)<input type="number" step="1" value={form.stopWin} onChange={(e) => upd({ stopWin: +e.target.value })} className="mt-1 h-10 w-full px-3 text-sm outline-none" style={ninp} /></label>
                  <label className="text-[11px]" style={{ color: FT.muted }}>Stop loss R$ (0 = off)<input type="number" step="1" value={form.stopLoss} onChange={(e) => upd({ stopLoss: +e.target.value })} className="mt-1 h-10 w-full px-3 text-sm outline-none" style={ninp} /></label>
                </div>

                <button disabled={busy} onClick={async () => { await createManual(form); setModal(null); }} className="mt-5 flex h-13 w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[15px] font-extrabold disabled:opacity-60" style={{ background: "linear-gradient(135deg,#19e08e,#4bd7ff)", color: "#071018" }}>
                  {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Zap className="h-5 w-5" />} {busy ? "Criando…" : "Criar estratégia"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      <OppiPresenter />
    </div>
  );
}
