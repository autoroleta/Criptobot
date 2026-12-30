// ============================================================================
// useFastTradeLive — feed ao vivo do FastFlight para o módulo FastTrade.
// ----------------------------------------------------------------------------
// Lê o estado da rodada e o histórico de multiplicadores direto dos endpoints
// REST públicos do FastFlight, por POLLING (o OperAI, por arquitetura, não abre
// socket de jogo no browser; e o feed/histórico do FastFlight é público).
//
// O histórico é a FONTE DE VERDADE dos resultados: a cada ciclo pegamos a cabeça
// do /fast-trade/history e emitimos "crashed" para cada round_id novo — assim
// nenhum resultado se perde entre dois polls. O /fast-trade/state dá a fase atual
// (betting/running/crashed) e o betting_until, usados para cronometrar entradas.
//
// Expõe, por ativo: estado ao vivo + histórico, e um subscribe() que os motores
// de padrão/demo/real consomem (eventos betting / running / crashed).
// ============================================================================

import { useEffect, useRef, useState, useCallback } from "react";
import {
  FASTFLIGHT_API,
  type FTAssetKey,
  type FTPhase,
  type FTRound,
  pctToMult,
} from "@/lib/fasttrade-config";

export interface FTLiveState {
  phase: FTPhase;
  roundId: number | null;
  crashPct: number | null; // último crash conhecido (quando phase === 'crashed')
  bettingUntil: number;    // epoch ms do fim da janela de apostas (0 se n/a)
  startedAt: number;       // epoch ms do início da subida (running)
  growth: number;          // taxa de crescimento do múltiplo (running)
  updatedAt: number;       // epoch ms do último poll bem-sucedido
}

export type FTFeedEvent =
  | { kind: "betting"; asset: FTAssetKey; roundId: number; bettingUntil: number }
  | { kind: "running"; asset: FTAssetKey; roundId: number; startedAt: number; growth: number }
  | { kind: "crashed"; asset: FTAssetKey; round: FTRound };

const EMPTY_STATE: FTLiveState = {
  phase: "idle", roundId: null, crashPct: null,
  bettingUntil: 0, startedAt: 0, growth: 0, updatedAt: 0,
};

const STATE_EVERY_MS = 900;    // poll do estado
const HISTORY_EVERY_MS = 1500; // poll do histórico (fonte de verdade dos resultados)
const HISTORY_LIMIT = 120;

async function getJSON(url: string, signal?: AbortSignal): Promise<any | null> {
  try {
    const r = await fetch(url, { signal });
    if (!r.ok) return null;
    return await r.json();
  } catch {
    return null;
  }
}

/**
 * Acompanha um ou mais ativos do FastFlight ao vivo.
 * @param assets lista de ativos a monitorar (vazia = nenhum poll).
 */
export function useFastTradeLive(assets: FTAssetKey[]) {
  const [connected, setConnected] = useState(false);
  const [states, setStates] = useState<Record<string, FTLiveState>>({});
  const [histories, setHistories] = useState<Record<string, FTRound[]>>({});

  // chave estável da lista de ativos (evita re-subscrição a cada render)
  const assetsKey = [...assets].sort().join(",");

  // assinantes dos eventos do feed (motores de padrão/demo/real)
  const subsRef = useRef(new Set<(e: FTFeedEvent) => void>());
  const emit = useCallback((e: FTFeedEvent) => {
    subsRef.current.forEach((fn) => { try { fn(e); } catch { /* assinante não derruba o feed */ } });
  }, []);
  const subscribe = useCallback((fn: (e: FTFeedEvent) => void) => {
    subsRef.current.add(fn);
    return () => { subsRef.current.delete(fn); };
  }, []);

  useEffect(() => {
    const list = assetsKey ? (assetsKey.split(",") as FTAssetKey[]) : [];
    if (!list.length) { setConnected(false); return; }

    const ctrl = new AbortController();
    let alive = true;
    // por ativo: última fase/rodada vista e maior round_id já emitido como crash
    const seen: Record<string, { phase: FTPhase | null; roundId: number | null; maxCrashRound: number }> = {};
    list.forEach((a) => { seen[a] = { phase: null, roundId: null, maxCrashRound: 0 }; });

    let okAny = false;

    async function pollState(asset: FTAssetKey) {
      const raw = await getJSON(`${FASTFLIGHT_API}/fast-trade/state?asset=${asset}`, ctrl.signal);
      // o endpoint devolve { status, data:{...} }; o estado real está em .data
      const d = raw?.data ?? raw;
      if (!alive || !d) return;
      okAny = true;
      const phase = (d.phase as FTPhase) || "idle";
      const roundId: number | null = d.round_id ?? null;
      const next: FTLiveState = {
        phase,
        roundId,
        crashPct: phase === "crashed" ? (d.crash_percent ?? d.percent ?? null) : null,
        bettingUntil: d.betting_until ?? 0,
        startedAt: d.started_at ?? 0,
        growth: d.growth ?? 0,
        updatedAt: Date.now(),
      };
      setStates((s) => ({ ...s, [asset]: next }));

      // transições de fase → eventos betting / running
      const sv = seen[asset];
      const changed = sv.phase !== phase || sv.roundId !== roundId;
      if (changed && roundId != null) {
        if (phase === "betting") emit({ kind: "betting", asset, roundId, bettingUntil: next.bettingUntil });
        else if (phase === "running") emit({ kind: "running", asset, roundId, startedAt: next.startedAt, growth: next.growth });
      }
      sv.phase = phase; sv.roundId = roundId;
    }

    async function pollHistory(asset: FTAssetKey) {
      const h = await getJSON(`${FASTFLIGHT_API}/fast-trade/history?asset=${asset}&limit=${HISTORY_LIMIT}`, ctrl.signal);
      if (!alive || !Array.isArray(h?.data)) return;
      okAny = true;
      const rounds: FTRound[] = h.data
        .map((r: any) => ({
          roundId: r.round_id,
          asset,
          crashPct: r.crash_percent,
          crashMult: pctToMult(r.crash_percent),
          at: r.ended_at ?? r.at ?? Date.now(),
        }))
        .filter((r: FTRound) => Number.isFinite(r.roundId) && Number.isFinite(r.crashPct));
      setHistories((s) => ({ ...s, [asset]: rounds }));

      // emite "crashed" para cada round_id realmente novo (ordem cronológica)
      const sv = seen[asset];
      if (sv.maxCrashRound === 0 && rounds.length) {
        // primeira carga: não dispara eventos retroativos, só marca o topo
        sv.maxCrashRound = Math.max(...rounds.map((r) => r.roundId));
        return;
      }
      const fresh = rounds.filter((r) => r.roundId > sv.maxCrashRound).sort((a, b) => a.roundId - b.roundId);
      for (const r of fresh) { emit({ kind: "crashed", asset, round: r }); sv.maxCrashRound = r.roundId; }
    }

    // carga inicial
    (async () => {
      await Promise.all(list.flatMap((a) => [pollState(a), pollHistory(a)]));
      if (alive) setConnected(okAny);
    })();

    const stateTimer = setInterval(() => { list.forEach((a) => pollState(a)); }, STATE_EVERY_MS);
    const histTimer = setInterval(() => {
      okAny = false;
      Promise.all(list.map((a) => pollHistory(a))).then(() => { if (alive) setConnected(okAny); });
    }, HISTORY_EVERY_MS);

    return () => {
      alive = false;
      ctrl.abort();
      clearInterval(stateTimer);
      clearInterval(histTimer);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assetsKey, emit]);

  const getState = useCallback((a: FTAssetKey): FTLiveState => states[a] ?? EMPTY_STATE, [states]);
  const getHistory = useCallback((a: FTAssetKey): FTRound[] => histories[a] ?? [], [histories]);

  return { connected, states, histories, getState, getHistory, subscribe };
}
