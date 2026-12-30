// ============================================================================
// FastTradeChart — PORTADO do gráfico premium do FastFlight (MarketChart).
// ----------------------------------------------------------------------------
// Mesma mecânica do jogo: série contínua de velas ancoradas no histórico real
// (cada rodada vira uma vela OHLC via moveFromMult), vela viva que cresce em
// tempo real, fluxo de micro-velas durante a subida (emoção de corretora) que
// colapsa na vela única no estouro, escala de preço focada e suavizada, grade,
// eixo, flash/shake no crash, linha do último preço, contagem na janela de
// apostas e headline do multiplicador. Sem as ferramentas de desenho de desktop
// e sem o selo de "você saiu" (o card de resultado do módulo já cobre isso).
// O múltiplo vivo é ancorado no performance.now() local (imune a clock skew).
// ============================================================================

import { useEffect, useRef, useState, type RefObject } from "react";
import type { FTAssetKey } from "@/lib/fasttrade-config";
import type { FTLiveState } from "@/hooks/useFastTradeLive";
import { FT_ASSET_COLOR } from "@/lib/fasttrade-theme";
import { FT_ASSET_MAP } from "@/lib/fasttrade-config";

const C = {
  up: "#19e08e", down: "#ff4a61",
  grid: "rgba(255,255,255,0.05)", axis: "rgba(148,163,178,0.62)",
  ink: "#0a0e13", muted: "#6b7888",
};
const NUM = "ui-monospace,'JetBrains Mono','SF Mono',monospace";
const UI = "-apple-system,'Segoe UI',Inter,sans-serif";

const MB = 2.0;            // múltiplo neutro: acima = verde, abaixo = vermelho
const SEED_PRICE = 1000;
const seedRnd = (k: number) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const moveFromMult = (mult: number) => 0.085 * Math.tanh(Math.log(Math.max(mult, 1) / MB) / 1.05);
const MICRO_MS = 190, MICRO_MAX = 240, MICRO_W = 10, MICRO_GAP = 6, MICRO_FILL = 0.82;
const VOL: Record<FTAssetKey, number> = { btc: 0.9, eth: 1.05, sol: 1.2, meme: 1.5 };

interface Candle { id: number; o: number; h: number; l: number; c: number; up: boolean; born: number; live?: boolean; }

export function FastTradeChart({
  asset, state, history = [], liveMultRef, heightClass = "h-[260px]",
}: { asset: FTAssetKey; state: FTLiveState; history?: { roundId: number; crashPct: number }[]; liveMultRef?: RefObject<HTMLSpanElement | null>; heightClass?: string }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const color = FT_ASSET_COLOR[asset];
  const sym = FT_ASSET_MAP[asset].symbol;
  const vol = VOL[asset] ?? 1;

  const liveRef = useRef(state); liveRef.current = state;
  const histRef = useRef(history); histRef.current = history;
  const colRef = useRef({ color, sym, vol, asset }); colRef.current = { color, sym, vol, asset };

  // reinicia a série ao trocar de ativo
  const [resetKey, setResetKey] = useState(asset);
  useEffect(() => { setResetKey(asset); }, [asset]);

  useEffect(() => {
    const wrap = wrapRef.current!, canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let cssW = 0, cssH = 0, raf = 0;

    const CAP = 100;
    const candles: Candle[] = [];
    let prevClose = SEED_PRICE, seeded = false, liveId = -1, lastPhase = "idle";
    let flash = 0, shakeT = 0, yMinS = NaN, yMaxS = NaN;
    let liveStart = 0, curMult = 1;
    let micros: { o: number; h: number; l: number; c: number; born: number }[] = [];
    let lastMicroT = 0;

    const finalize = (id: number, mult: number, openOverride?: number) => {
      const o = openOverride ?? prevClose;
      const mv = moveFromMult(mult) * colRef.current.vol;
      const c = o * (1 + mv);
      const top = Math.max(o, c), bot = Math.min(o, c);
      const r1 = seedRnd(id), r2 = seedRnd(id + 7);
      const upWick = top * (1 + 0.012 + 0.05 * r1 + 0.05 * Math.max(0, mv / 0.085));
      const loWick = bot * (1 - (0.01 + 0.03 * r2));
      const cd: Candle = { id, o, h: Math.max(top, upWick), l: Math.min(bot, loWick), c, up: c >= o, born: performance.now() };
      candles.push(cd); if (candles.length > CAP) candles.shift();
      prevClose = c;
      return cd;
    };
    const seed = () => {
      const h = histRef.current;
      if (!h || !h.length) return;
      seeded = true; prevClose = SEED_PRICE;
      const chrono = [...h].reverse(); // mais novo -> mais antigo vira antigo -> novo
      for (const row of chrono) finalize(row.roundId, (row.crashPct || 100) / 100);
    };

    // arrastar para o histórico (toque)
    const view = { offset: 0, follow: true, dragging: false, startX: 0, startOffset: 0, maxOffset: 0 };
    const step = { px: 22 };
    const pd = (e: PointerEvent) => { view.dragging = true; view.startX = e.clientX; view.startOffset = view.offset; canvas.setPointerCapture(e.pointerId); };
    const pm = (e: PointerEvent) => { if (!view.dragging) return; const d = (e.clientX - view.startX) / step.px; view.offset = Math.max(0, Math.min(view.maxOffset, view.startOffset + d)); view.follow = view.offset < 0.5; };
    const pu = () => { view.dragging = false; if (view.offset < 0.5) { view.offset = 0; view.follow = true; } };
    canvas.addEventListener("pointerdown", pd);
    canvas.addEventListener("pointermove", pm);
    canvas.addEventListener("pointerup", pu);
    canvas.addEventListener("pointercancel", pu);
    canvas.style.touchAction = "pan-y";

    const resize = () => { const r = wrap.getBoundingClientRect(); cssW = r.width; cssH = r.height; canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(cssH * dpr); canvas.style.width = cssW + "px"; canvas.style.height = cssH + "px"; };
    const ro = new ResizeObserver(resize); ro.observe(wrap); resize();
    const roundRect = (x: number, y: number, w: number, h: number, r: number) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };

    const draw = (ts: number) => {
      const L = liveRef.current; const col = colRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH); ctx.fillStyle = C.ink; ctx.fillRect(0, 0, cssW, cssH);
      if (!seeded) seed();

      const running = L.phase === "running", crashed = L.phase === "crashed";
      if (running) { if (liveStart === 0) liveStart = ts; curMult = L.growth > 0 ? Math.exp(L.growth * Math.max(0, ts - liveStart)) : 1; }
      else { curMult = 1; if (!running) liveStart = running ? liveStart : (L.phase === "betting" ? 0 : liveStart); }

      // máquina de estados das velas (série NÃO reinicia)
      if (L.phase !== lastPhase) {
        if (L.phase === "running") {
          liveStart = ts; curMult = 1;
          liveId = L.roundId ?? Math.floor(ts);
          const cd: Candle = { id: liveId, o: prevClose, h: prevClose, l: prevClose, c: prevClose, up: true, born: performance.now(), live: true };
          candles.push(cd); if (candles.length > CAP) candles.shift();
          micros = []; lastMicroT = 0; if (view.follow) view.offset = 0;
        }
        if (L.phase === "crashed" && liveId >= 0) {
          const idx = candles.findIndex((k) => k.id === liveId);
          const open = idx >= 0 ? candles[idx].o : prevClose;
          if (idx >= 0) candles.splice(idx, 1);
          const cd = finalize(liveId, (L.crashPct || 100) / 100, open);
          cd.born = performance.now(); liveId = -1; micros = []; flash = 1; shakeT = ts;
        }
        lastPhase = L.phase;
      }
      // vela viva em tempo real
      if (running && liveId >= 0) {
        const cd = candles.find((k) => k.id === liveId);
        if (cd) {
          const mv = moveFromMult(curMult);
          cd.c = cd.o * (1 + mv); cd.up = cd.c >= cd.o;
          cd.h = Math.max(cd.h, cd.c, cd.o); cd.l = Math.min(cd.l, cd.c, cd.o);
          if (ts - lastMicroT >= MICRO_MS) {
            lastMicroT = ts;
            const n = micros.length, prev = micros.length ? micros[micros.length - 1].c : cd.o;
            const amp = cd.o * 0.012;
            const noise = (seedRnd(liveId * 0.37 + n * 7.13) - 0.5) * 2 * amp;
            const climb = cd.o * 0.032 * Math.log(Math.max(1, curMult));
            const c2 = Math.max(cd.o * 0.9, cd.o + climb + noise);
            const hi = Math.max(prev, c2) + seedRnd(n * 3.1 + 1) * amp * 0.35;
            const lo = Math.min(prev, c2) - seedRnd(n * 5.7 + 2) * amp * 0.35;
            micros.push({ o: prev, h: hi, l: lo, c: c2, born: performance.now() });
            if (micros.length > MICRO_MAX) micros.shift();
          }
        }
      }

      const rightPad = 50, padL = 10, padTop = 14, padBot = 14;
      const plotRight = cssW - rightPad, plotW = plotRight - padL;
      const CW = 13, GAP = 9; step.px = CW + GAP;
      const microOn = running && liveId >= 0 && micros.length > 0;
      const microPitch = MICRO_W + MICRO_GAP;
      const microFit = Math.max(6, Math.floor((plotW * MICRO_FILL) / microPitch));
      const LZN = microOn ? Math.min(micros.length, microFit) : 0;
      const liveZoneW = microOn ? LZN * microPitch + 12 : 0;
      const histRight = plotRight - liveZoneW;
      const commit = microOn ? candles.slice(0, candles.length - 1) : candles;
      const visCount = Math.max(4, Math.floor((histRight - padL) / step.px));
      view.maxOffset = Math.max(0, commit.length - visCount);
      if (view.follow) view.offset = 0;
      const off = Math.round(view.offset);
      const endIdx = commit.length - off, startIdx = Math.max(0, endIdx - visCount);
      const visible = commit.slice(startIdx, endIdx);

      let pMin = Infinity, pMax = -Infinity;
      for (const k of visible) { if (k.l < pMin) pMin = k.l; if (k.h > pMax) pMax = k.h; }
      if (microOn) {
        pMin = Infinity; pMax = -Infinity;
        for (let j = micros.length - LZN; j < micros.length; j++) { const mi = micros[j]; if (mi.l < pMin) pMin = mi.l; if (mi.h > pMax) pMax = mi.h; }
        const lc2 = candles[candles.length - 1];
        const floor = (lc2 ? lc2.o : prevClose) * 0.055;
        if (pMax - pMin < floor) { const mid = (pMin + pMax) / 2; pMin = mid - floor / 2; pMax = mid + floor / 2; }
      }
      if (!isFinite(pMin)) { pMin = prevClose * 0.98; pMax = prevClose * 1.02; }
      const spanMin = ((pMin + pMax) / 2) * 0.012;
      if (pMax - pMin < spanMin) { const m = (pMin + pMax) / 2; pMin = m - spanMin / 2; pMax = m + spanMin / 2; }
      const tMin = pMin - (pMax - pMin) * 0.14, tMax = pMax + (pMax - pMin) * 0.14;
      yMinS = isNaN(yMinS) ? tMin : yMinS + (tMin - yMinS) * 0.12;
      yMaxS = isNaN(yMaxS) ? tMax : yMaxS + (tMax - yMaxS) * 0.12;
      const Y = (p: number) => padTop + (1 - (p - yMinS) / (yMaxS - yMinS)) * (cssH - padTop - padBot);
      const xOf = (i: number) => histRight - (visible.length - 1 - i) * step.px - CW / 2 - 4;
      const priceAt = (y: number) => yMinS + (1 - (y - padTop) / (cssH - padTop - padBot)) * (yMaxS - yMinS);

      // grade (linhas agora; os rótulos saem depois, para não colidir com a etiqueta viva)
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1;
      for (let i = 0; i <= 4; i++) { const p = yMinS + ((yMaxS - yMinS) * i) / 4, y = Y(p); ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(plotRight, y); ctx.stroke(); }

      let sx = 0, sy = 0;
      if (ts - shakeT < 380) { const kk = (1 - (ts - shakeT) / 380) * 5; sx = (Math.random() - 0.5) * kk; sy = (Math.random() - 0.5) * kk; }
      ctx.save(); ctx.translate(sx, sy);

      const tms = performance.now();
      let lastY = Y(prevClose);
      if (microOn) ctx.globalAlpha = 0.18;
      visible.forEach((k, i) => {
        const cx = xOf(i); const cc = k.up ? C.up : C.down; const isLive = !!k.live;
        const birth = Math.min(1, (tms - k.born) / 220);
        const yO = Y(k.o), yC = Y(k.c), yH = Y(k.h), yL = Y(k.l);
        const top = Math.min(yO, yC), bot = Math.max(yO, yC);
        const bodyH = Math.max(2, (bot - top) * (0.5 + 0.5 * birth));
        const bodyMid = (top + bot) / 2;
        const w = Math.max(3, Math.round(CW * (0.9 + 0.2 * seedRnd(k.id))));
        const wickX = isLive ? Math.round(cx) : Math.round(cx) + 0.5;
        ctx.strokeStyle = cc; ctx.lineWidth = isLive ? 2 : 1;
        if (isLive) { ctx.shadowColor = cc; ctx.shadowBlur = 6; } else { ctx.shadowBlur = 0; }
        ctx.beginPath(); ctx.moveTo(wickX, Math.round(yH)); ctx.lineTo(wickX, Math.round(yL)); ctx.stroke();
        const bx = Math.round(cx - w / 2), byTop = Math.round(bodyMid - bodyH / 2), byH = Math.max(2, Math.round(bodyH));
        ctx.fillStyle = cc; ctx.fillRect(bx, byTop, w, byH); ctx.shadowBlur = 0;
        if (isLive) { ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.fillRect(bx, Math.round(Math.min(yO, yC)) - 1, w, 2); }
        lastY = yC;
      });
      ctx.globalAlpha = 1;
      if (microOn) {
        const base = micros.length - LZN;
        for (let j = 0; j < LZN; j++) {
          const mi = micros[base + j]; const cc = mi.c >= mi.o ? C.up : C.down;
          const mx = histRight + 12 + j * microPitch + MICRO_W / 2;
          const yO = Y(mi.o), yC = Y(mi.c), yH = Y(mi.h), yL = Y(mi.l);
          const top = Math.min(yO, yC), bot = Math.max(yO, yC);
          const birth = Math.min(1, (tms - mi.born) / 150); const newest = j === LZN - 1;
          const wx = Math.round(mx) + 0.5;
          ctx.strokeStyle = cc; ctx.lineWidth = newest ? 2 : 1.4;
          if (newest) { ctx.shadowColor = cc; ctx.shadowBlur = 9; } else { ctx.shadowBlur = 0; }
          ctx.beginPath(); ctx.moveTo(wx, Math.round(yH)); ctx.lineTo(wx, Math.round(yL)); ctx.stroke();
          const bh = Math.max(7, Math.round((bot - top) * (0.5 + 0.5 * birth)));
          const byTop = Math.round((top + bot) / 2 - bh / 2);
          ctx.fillStyle = cc; ctx.fillRect(Math.round(mx - MICRO_W / 2), byTop, MICRO_W, bh); ctx.shadowBlur = 0;
          if (newest) { ctx.fillStyle = "rgba(255,255,255,0.92)"; ctx.fillRect(Math.round(mx - MICRO_W / 2), Math.round(yC) - 1, MICRO_W, 2); lastY = yC; }
        }
      }
      ctx.restore();

      // linha do último preço + etiqueta
      if (visible.length || microOn) {
        const liveCol = crashed ? C.down : (candles[candles.length - 1]?.up ? C.up : C.down);
        const ly = Math.round(lastY) + 0.5;
        ctx.strokeStyle = liveCol; ctx.globalAlpha = 0.5; ctx.setLineDash([3, 4]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(padL, ly); ctx.lineTo(plotRight, ly); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
        const lbl = priceAt(lastY).toFixed(2);
        ctx.font = `600 11px ${NUM}`; const tw = ctx.measureText(lbl).width + 12;
        roundRect(cssW - rightPad + 2, lastY - 9, Math.min(tw, rightPad - 4), 18, 4);
        ctx.fillStyle = liveCol; ctx.fill(); ctx.fillStyle = "#07140d"; ctx.textAlign = "left"; ctx.fillText(lbl, cssW - rightPad + 7, lastY + 4);
      }

      // rótulos do eixo (pulando o que colidiria com a etiqueta do último preço)
      ctx.textAlign = "right"; ctx.font = `500 10px ${NUM}`; ctx.fillStyle = C.axis;
      for (let i = 0; i <= 4; i++) { if (i === 4) continue; /* topo livre pro multiplicador vivo */ const p = yMinS + ((yMaxS - yMinS) * i) / 4, y = Y(p); if ((visible.length || microOn) && Math.abs(y - lastY) < 12) continue; ctx.fillText(p.toFixed(2), cssW - 6, y + 3); }

      // overlays
      if (L.phase === "betting") {
        const leftS = Math.max(0, (L.bettingUntil - Date.now()) / 1000), frac = Math.min(1, leftS / 8);
        const cx = cssW / 2, cy = cssH / 2, R = 34;
        ctx.fillStyle = "rgba(6,10,14,0.62)"; ctx.fillRect(0, 0, cssW, cssH);
        const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 3.4);
        rg.addColorStop(0, "rgba(9,14,20,0.92)"); rg.addColorStop(1, "rgba(9,14,20,0)");
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(cx, cy, R * 3.4, 0, Math.PI * 2); ctx.fill();
        ctx.textAlign = "center"; ctx.fillStyle = "rgba(255,255,255,0.65)"; ctx.font = `700 11px ${UI}`;
        ctx.fillText("PRÓXIMO PREGÃO EM", cx, cy - R - 16);
        ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.strokeStyle = "rgba(255,255,255,0.12)"; ctx.lineWidth = 4; ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
        ctx.strokeStyle = col.color; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.shadowColor = col.color; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0; ctx.lineCap = "butt";
        ctx.fillStyle = "#fff"; ctx.font = `800 34px ${NUM}`; ctx.fillText(Math.ceil(leftS).toString(), cx, cy + 12);
      } else if (L.phase === "idle") {
        ctx.textAlign = "center"; ctx.fillStyle = C.muted; ctx.font = `500 13px ${UI}`;
        ctx.fillText("Conectando ao mercado…", cssW / 2, cssH / 2);
      }

      // headline removido; o multiplicador vivo vai pro elemento pequeno do módulo (sem re-render)
      if (liveMultRef?.current) {
        const el = liveMultRef.current;
        if (running) { el.textContent = "▲ " + Math.round(100 * curMult) + "%"; el.style.color = C.up; el.style.opacity = "1"; }
        else if (crashed) { el.textContent = Math.round(L.crashPct || 100) + "%"; el.style.color = C.down; el.style.opacity = "1"; }
        else { el.textContent = ""; el.style.opacity = "0"; }
      }

      if (flash > 0) { ctx.fillStyle = "rgba(240,77,99," + (flash * 0.12) + ")"; ctx.fillRect(0, 0, cssW, cssH); flash = Math.max(0, flash - 0.02); }

      if (view.follow && candles.length > visCount) {
        ctx.textAlign = "center"; ctx.globalAlpha = 0.4 + 0.2 * Math.sin(tms / 600);
        ctx.fillStyle = "#8b97a6"; ctx.font = `500 10px ${UI}`; ctx.fillText("← arraste para ver o histórico", cssW / 2, cssH - 6); ctx.globalAlpha = 1;
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); canvas.removeEventListener("pointerdown", pd); canvas.removeEventListener("pointermove", pm); canvas.removeEventListener("pointerup", pu); canvas.removeEventListener("pointercancel", pu); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey]);

  return (
    <div ref={wrapRef} className={`relative ${heightClass} w-full overflow-hidden rounded-[20px]`}
      style={{ background: C.ink, border: "1px solid rgba(255,255,255,.08)", boxShadow: "0 20px 50px -24px rgba(0,0,0,.8),inset 0 1px 0 rgba(255,255,255,.05)" }}>
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
