import { useEffect, useState } from "react";
import { useOppi } from "@/hooks/useOppi";

// Apresentador Oppi — camada 2D sobre o FastTrade. Fase 1: personagem SVG animado
// (corpo branco, headset, rosto de LED ciano, antena, "Oppi" no peito, jato ciano),
// flutuando no canto, com balão de fala e selo fixo de compliance.
// Aparece/some conforme useOppi (liberação + chave ao vivo). Narração/voz e
// marcação de velas entram nas próximas fases, alimentando `headline`/estado.

const CY = "#22d3ee";
const CY_SOFT = "#67e8f9";

export default function OppiPresenter() {
  const { visible, headline } = useOppi();
  const [mounted, setMounted] = useState(false);
  const [say, setSay] = useState<string | null>(null);

  // monta/desmonta com transição suave
  useEffect(() => {
    if (visible) setMounted(true);
  }, [visible]);

  // balão: usa a headline da chave, senão uma linha neutra de "analisando"
  useEffect(() => {
    setSay(headline?.trim() ? headline.trim() : "Analisando o pregão ao vivo…");
  }, [headline]);

  if (!mounted) return null;

  return (
    <div
      aria-hidden
      style={{
        position: "fixed",
        right: 14,
        bottom: 96,
        zIndex: 40,
        pointerEvents: "none",
        transition: "opacity .45s ease, transform .45s ease",
        opacity: visible ? 1 : 0,
        transform: visible ? "translateY(0)" : "translateY(14px)",
      }}
      onTransitionEnd={() => { if (!visible) setMounted(false); }}
    >
      <style>{`
        @keyframes oppiFloat { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-8px)} }
        @keyframes oppiAntenna { 0%,100%{opacity:.55;filter:drop-shadow(0 0 2px ${CY})} 50%{opacity:1;filter:drop-shadow(0 0 7px ${CY})} }
        @keyframes oppiJet { 0%,100%{transform:scaleY(.8);opacity:.75} 50%{transform:scaleY(1.15);opacity:1} }
        @keyframes oppiBubble { 0%{opacity:0;transform:translateY(6px) scale(.96)} 100%{opacity:1;transform:none} }
        @keyframes oppiBlink { 0%,92%,100%{transform:scaleY(1)} 96%{transform:scaleY(.1)} }
      `}</style>

      {/* balão de fala */}
      <div
        style={{
          maxWidth: 230,
          marginBottom: 10,
          marginLeft: "auto",
          animation: "oppiBubble .3s ease both",
        }}
      >
        <div
          style={{
            position: "relative",
            background: "linear-gradient(180deg,rgba(13,22,28,.97),rgba(8,15,20,.97))",
            border: `1px solid ${CY}55`,
            borderRadius: 14,
            padding: "9px 12px",
            color: "#eafcff",
            fontSize: 12.5,
            fontWeight: 600,
            lineHeight: 1.35,
            boxShadow: `0 10px 30px -12px ${CY}55`,
          }}
        >
          {say}
          <span
            style={{
              position: "absolute",
              right: 26,
              bottom: -7,
              width: 13,
              height: 13,
              background: "rgba(10,17,22,.97)",
              borderRight: `1px solid ${CY}55`,
              borderBottom: `1px solid ${CY}55`,
              transform: "rotate(45deg)",
            }}
          />
        </div>
      </div>

      {/* personagem */}
      <div style={{ width: 128, marginLeft: "auto", animation: "oppiFloat 3.4s ease-in-out infinite" }}>
        <svg viewBox="0 0 128 150" width="128" height="150" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="oppiBody" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ffffff" />
              <stop offset="1" stopColor="#d7e3ea" />
            </linearGradient>
            <radialGradient id="oppiFace" cx="0.5" cy="0.4" r="0.7">
              <stop offset="0" stopColor="#0b2a33" />
              <stop offset="1" stopColor="#061319" />
            </radialGradient>
            <linearGradient id="oppiJet" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={CY_SOFT} />
              <stop offset="1" stopColor={CY} stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* jato */}
          <g style={{ transformOrigin: "64px 128px", animation: "oppiJet 0.4s ease-in-out infinite" }}>
            <path d="M54 126 H74 L64 150 Z" fill="url(#oppiJet)" />
          </g>

          {/* antena */}
          <line x1="64" y1="20" x2="64" y2="7" stroke="#c6d3da" strokeWidth="3" strokeLinecap="round" />
          <circle cx="64" cy="6" r="4.5" fill={CY} style={{ animation: "oppiAntenna 1.8s ease-in-out infinite" }} />

          {/* headset band */}
          <path d="M26 56 A38 40 0 0 1 102 56" fill="none" stroke="#c6d3da" strokeWidth="6" strokeLinecap="round" />

          {/* cabeça */}
          <rect x="26" y="22" width="76" height="66" rx="22" fill="url(#oppiBody)" stroke="#c3d0d7" strokeWidth="1.5" />

          {/* rosto LED */}
          <rect x="36" y="34" width="56" height="42" rx="15" fill="url(#oppiFace)" />
          {/* olhos */}
          <g fill={CY} style={{ filter: `drop-shadow(0 0 5px ${CY})` }}>
            <rect x="48" y="46" width="9" height="13" rx="4.5" style={{ transformOrigin: "52px 52px", animation: "oppiBlink 4.6s ease-in-out infinite" }} />
            <rect x="71" y="46" width="9" height="13" rx="4.5" style={{ transformOrigin: "75px 52px", animation: "oppiBlink 4.6s ease-in-out infinite" }} />
          </g>
          {/* sorriso */}
          <path d="M52 64 Q64 72 76 64" fill="none" stroke={CY} strokeWidth="3.5" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 4px ${CY})` }} />

          {/* ear cups */}
          <rect x="18" y="46" width="12" height="20" rx="5" fill="#b9c7cf" />
          <rect x="98" y="46" width="12" height="20" rx="5" fill="#b9c7cf" />
          {/* mic boom */}
          <path d="M24 64 Q22 80 40 82" fill="none" stroke="#b9c7cf" strokeWidth="3.5" strokeLinecap="round" />
          <circle cx="42" cy="82" r="4" fill={CY} style={{ filter: `drop-shadow(0 0 4px ${CY})` }} />

          {/* corpo/peito */}
          <rect x="40" y="90" width="48" height="34" rx="13" fill="url(#oppiBody)" stroke="#c3d0d7" strokeWidth="1.5" />
          <rect x="47" y="98" width="34" height="18" rx="6" fill="url(#oppiFace)" />
          <text x="64" y="110" textAnchor="middle" fontFamily="system-ui, sans-serif" fontWeight="800" fontSize="10" fill={CY} style={{ filter: `drop-shadow(0 0 3px ${CY})` }}>Oppi</text>

          {/* braços */}
          <circle cx="34" cy="104" r="7" fill="url(#oppiBody)" stroke="#c3d0d7" strokeWidth="1.5" />
          <circle cx="94" cy="104" r="7" fill="url(#oppiBody)" stroke="#c3d0d7" strokeWidth="1.5" />
        </svg>
      </div>

      {/* selo fixo de compliance */}
      <div style={{ marginTop: 2, marginLeft: "auto", width: "fit-content" }}>
        <span
          style={{
            display: "inline-block",
            fontSize: 8.5,
            fontWeight: 800,
            letterSpacing: ".06em",
            color: "#9fb4bd",
            background: "rgba(8,15,20,.9)",
            border: "1px solid rgba(120,150,160,.25)",
            borderRadius: 6,
            padding: "2px 7px",
          }}
        >
          ANÁLISE · NÃO É RECOMENDAÇÃO · +18
        </span>
      </div>
    </div>
  );
}
