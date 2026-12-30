// ============================================================================
// CripToBot — identidade visual própria. Mascote (robozinho) + wordmark.
// Cores da marca: verde #19e08e (ação/CripTrade), ciano #4bd7ff (tech/robô),
// dourado #d9b86a (cripto/Bitcoin), sobre fundo escuro.
// ============================================================================

type MarkProps = { size?: number; className?: string };

// Robozinho — cabeça com tela, olhos que brilham, antena com moeda dourada.
export function CriptoBotMark({ size = 40, className }: MarkProps) {
  const id = "cb";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-body`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#223450" />
          <stop offset="1" stopColor="#0d1526" />
        </linearGradient>
        <linearGradient id={`${id}-eye`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#27ec9b" />
          <stop offset="1" stopColor="#4bd7ff" />
        </linearGradient>
        <radialGradient id={`${id}-coin`} cx="0.35" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffe6a8" />
          <stop offset="1" stopColor="#d9a93f" />
        </radialGradient>
      </defs>
      {/* antena + moeda */}
      <line x1="32" y1="4.5" x2="32" y2="13" stroke="#d9b86a" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="32" cy="5" r="3.4" fill={`url(#${id}-coin)`} />
      {/* orelhas */}
      <rect x="5.5" y="27" width="5" height="11" rx="2.5" fill="#1b2840" />
      <rect x="53.5" y="27" width="5" height="11" rx="2.5" fill="#1b2840" />
      <circle cx="8" cy="32.5" r="1.4" fill="#27ec9b" />
      <circle cx="56" cy="32.5" r="1.4" fill="#27ec9b" />
      {/* cabeça */}
      <rect x="10" y="13" width="44" height="39" rx="13" fill={`url(#${id}-body)`} stroke="#33486b" strokeWidth="1.4" />
      {/* tela do rosto */}
      <rect x="15.5" y="19.5" width="33" height="25" rx="10" fill="#060f18" stroke="rgba(39,236,155,.22)" strokeWidth="1" />
      {/* olhos */}
      <rect x="22" y="26.5" width="7" height="10" rx="3.5" fill={`url(#${id}-eye)`} />
      <rect x="35" y="26.5" width="7" height="10" rx="3.5" fill={`url(#${id}-eye)`} />
      {/* brilho dos olhos */}
      <circle cx="24.4" cy="29.2" r="1.1" fill="#eafff6" opacity="0.9" />
      <circle cx="37.4" cy="29.2" r="1.1" fill="#eafff6" opacity="0.9" />
      {/* sorriso */}
      <path d="M26 40.2 Q32 43.6 38 40.2" stroke="#27ec9b" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.75" />
      {/* chip do peito */}
      <rect x="25" y="53" width="14" height="6.5" rx="3.25" fill="#101d30" stroke="#33486b" strokeWidth="1" />
      <path d="M28.5 56.2 l2 2 3.5-3.8" stroke="#27ec9b" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Mascote do hero — maior, com halo/brilho e leve flutuação.
export function CriptoBotHero({ size = 112 }: { size?: number }) {
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <div
        className="absolute inset-0 rounded-full"
        style={{ background: "radial-gradient(circle at 50% 42%, rgba(39,236,155,.32), rgba(75,215,255,.12) 45%, transparent 70%)" }}
      />
      <div style={{ animation: "cbfloat 3.6s ease-in-out infinite" }}>
        <CriptoBotMark size={size} />
      </div>
      <style>{`@keyframes cbfloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}`}</style>
    </div>
  );
}

// Wordmark "CripToBot" — Cripto claro + Bot verde-ciano.
export function CriptoBotWordmark({ className }: { className?: string }) {
  return (
    <span className={className} style={{ fontWeight: 800, letterSpacing: "-0.01em" }}>
      <span style={{ background: "linear-gradient(90deg,#eaf1f8,#9fb2c9)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>CripTo</span>
      <span style={{ background: "linear-gradient(90deg,#19e08e,#4bd7ff)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>Bot</span>
    </span>
  );
}
