import { useEffect, useMemo, useState } from "react";
import { useCripTradeAuth, useCatalog, useSinais, ASSETS, type AssetKey, toMult } from "@/lib/sinais/useIndicadores";

const CSS = `
.ind{--bg:#070a0f;--panel:#10151f;--panel2:#151b27;--line:rgba(255,255,255,.07);--line2:rgba(255,255,255,.12);
 --ink:#eef2f8;--muted:#8793a6;--gold:#f0b24a;--gold2:#ffd27a;--goldglow:rgba(240,178,74,.18);--up:#1fc17a;--down:#f04a52;--blue:#4d8dff;
 --mono:ui-monospace,Menlo,Consolas,monospace;min-height:100vh;color:var(--ink);
 font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;
 background:radial-gradient(1200px 600px at 80% -10%,rgba(240,178,74,.06),transparent 60%),radial-gradient(900px 500px at -10% 110%,rgba(77,141,255,.05),transparent 55%),var(--bg);}
.ind *{box-sizing:border-box}
.ind .wrap{max-width:460px;margin:0 auto;padding:0 0 48px}
.ind .topbar{display:flex;align-items:center;justify-content:space-between;padding:18px 20px 10px}
.ind .brand{display:flex;align-items:center;gap:10px}
.ind .coin{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;font-weight:800;color:#3a2600;background:linear-gradient(145deg,var(--gold2),var(--gold));box-shadow:0 0 0 1px rgba(255,255,255,.12),0 6px 18px var(--goldglow)}
.ind .bname{font-weight:800;font-size:16px}.ind .bname b{color:var(--gold2)}
.ind .bsub{font-size:10px;color:var(--muted);letter-spacing:.14em;text-transform:uppercase;margin-top:1px}
.ind .secure{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--muted);background:var(--panel);border:1px solid var(--line);padding:6px 10px;border-radius:999px}
.ind .dot{width:7px;height:7px;border-radius:50%;background:var(--up);display:inline-block}
.ind .hero{padding:26px 22px 8px;text-align:center}
.ind .mark{width:62px;height:62px;margin:0 auto 16px;border-radius:20px;display:grid;place-items:center;background:linear-gradient(160deg,#1a2233,#0d131e);border:1px solid var(--line2);box-shadow:0 10px 40px rgba(0,0,0,.6)}
.ind .mark div{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:19px;color:#3a2600;background:linear-gradient(145deg,var(--gold2),var(--gold))}
.ind h1{font-size:24px;line-height:1.15;font-weight:800;letter-spacing:-.2px}.ind h1 span{color:var(--gold2)}
.ind .hero p{color:var(--muted);font-size:14px;margin-top:10px;line-height:1.5}
.ind .trust{display:flex;gap:7px;justify-content:center;flex-wrap:wrap;margin:16px 0 6px}
.ind .chip{font-size:11px;color:#c7d0de;background:var(--panel);border:1px solid var(--line);padding:7px 11px;border-radius:999px;display:flex;align-items:center;gap:6px}
.ind .chip i{width:6px;height:6px;border-radius:50%;background:var(--up)}.ind .chip.g i{background:var(--gold)}.ind .chip.b i{background:var(--blue)}
.ind .choices{padding:20px;display:grid;gap:12px}
.ind .choice{display:flex;align-items:center;gap:14px;text-align:left;width:100%;cursor:pointer;background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line2);border-radius:16px;padding:16px;color:var(--ink);transition:.18s}
.ind .choice:active{transform:scale(.99)}.ind .choice.primary{border-color:rgba(240,178,74,.5);box-shadow:0 8px 30px rgba(240,178,74,.1)}
.ind .choice .ic{width:42px;height:42px;border-radius:12px;display:grid;place-items:center;flex:0 0 auto;background:#0c1118;border:1px solid var(--line);font-size:20px;color:var(--gold2)}
.ind .choice.primary .ic{background:linear-gradient(145deg,var(--gold2),var(--gold));color:#3a2600}
.ind .choice h3{font-size:15px;font-weight:700}.ind .choice small{display:block;color:var(--muted);font-size:12.5px;margin-top:3px;font-weight:400;line-height:1.35}
.ind .choice .arw{margin-left:auto;color:var(--muted);font-size:20px}
.ind .footnote{text-align:center;color:var(--muted);font-size:11.5px;padding:16px 26px;line-height:1.5}.ind .footnote b{color:#aeb8c7}
.ind .card{background:linear-gradient(180deg,var(--panel2),var(--panel));border:1px solid var(--line2);border-radius:18px;margin:8px 18px;padding:22px}
.ind .note{display:flex;gap:10px;background:rgba(77,141,255,.08);border:1px solid rgba(77,141,255,.25);border-radius:12px;padding:12px 13px;font-size:12.5px;color:#cfe0ff;line-height:1.45;margin-bottom:18px}
.ind .field{margin-bottom:14px}.ind .field label{font-size:12px;color:var(--muted);display:block;margin-bottom:7px}
.ind .field input{width:100%;background:#0a0e15;border:1px solid var(--line2);border-radius:12px;color:var(--ink);font-size:15px;padding:13px 12px;outline:none;font-family:inherit}
.ind .field input:focus{border-color:var(--gold);box-shadow:0 0 0 3px var(--goldglow)}
.ind .btn{width:100%;border:none;cursor:pointer;border-radius:12px;padding:15px;font-size:15px;font-weight:800;color:#3a2600;background:linear-gradient(145deg,var(--gold2),var(--gold));box-shadow:0 8px 24px var(--goldglow);transition:.15s}
.ind .btn:active{transform:translateY(1px)}.ind .btn:disabled{opacity:.6}
.ind .btn.ghost{background:none;color:var(--muted);box-shadow:none;font-weight:600;font-size:13px;padding:10px}
.ind .err{color:#ff9aa0;font-size:12.5px;text-align:center;margin-top:10px;min-height:16px}
.ind .back{display:inline-flex;gap:6px;color:var(--muted);font-size:13px;padding:6px 14px;margin:6px 8px;cursor:pointer;background:none;border:none}
.ind .lhelp{text-align:center;color:var(--muted);font-size:12px;margin-top:14px}.ind .lhelp a{color:var(--gold2);cursor:pointer}
/* room */
.ind .assets{display:flex;gap:8px;padding:6px 16px 12px;overflow-x:auto}
.ind .asset{flex:0 0 auto;display:flex;align-items:center;gap:8px;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:9px 12px;cursor:pointer}
.ind .asset.sel{border-color:var(--gold);background:linear-gradient(180deg,rgba(240,178,74,.12),var(--panel))}
.ind .asset .nm{font-size:13px;font-weight:700}.ind .asset .tk{font-size:10px;color:var(--muted);font-family:var(--mono)}
.ind .analyze{margin:4px 16px 0;background:linear-gradient(180deg,#0e1420,#0a0f18);border:1px solid var(--line2);border-radius:18px;padding:22px 18px;overflow:hidden}
.ind .radar{display:flex;align-items:center;gap:14px}
.ind .ring{width:52px;height:52px;border-radius:50%;flex:0 0 auto;position:relative;border:2px solid rgba(240,178,74,.25)}
.ind .ring::before{content:"";position:absolute;inset:-2px;border-radius:50%;border:2px solid transparent;border-top-color:var(--gold);animation:indspin 1s linear infinite}
@keyframes indspin{to{transform:rotate(360deg)}}
.ind .analyze h4{font-size:15px;font-weight:800}.ind .analyze .st{font-size:12.5px;color:var(--muted);margin-top:2px}
.ind .leitura{margin:14px 16px 0;border-radius:18px;padding:2px;background:linear-gradient(145deg,rgba(240,178,74,.6),rgba(240,178,74,.05) 40%,rgba(31,193,122,.4));box-shadow:0 14px 40px rgba(0,0,0,.5)}
.ind .leitura-in{background:linear-gradient(180deg,#121826,#0d131d);border-radius:16px;padding:18px}
.ind .lt-top{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}
.ind .lt-tag{font-size:11px;font-weight:800;letter-spacing:.1em;display:flex;align-items:center;gap:6px;color:var(--up)}
.ind .lt-tag i{width:7px;height:7px;border-radius:50%;background:var(--up);box-shadow:0 0 0 4px rgba(31,193,122,.18);animation:indpulse 1.4s infinite}
@keyframes indpulse{50%{opacity:.4}}
.ind .lt-time{font-size:11px;color:var(--muted);font-family:var(--mono)}
.ind .sync{display:flex;align-items:center;gap:12px;background:linear-gradient(180deg,rgba(31,193,122,.12),#0a0e16);border:1px solid rgba(31,193,122,.5);border-radius:13px;padding:12px 14px;margin-bottom:14px}
.ind .sync-k{font-size:13px;font-weight:700;color:var(--up)}.ind .sync-prev{font-size:11.5px;color:var(--muted);margin-top:3px}.ind .sync-prev b{color:var(--gold2);font-family:var(--mono)}
.ind .sync-cd{width:46px;height:46px;border-radius:12px;display:grid;place-items:center;font-family:var(--mono);font-weight:800;font-size:18px;background:linear-gradient(145deg,#1fc17a,#56e39f);color:#05231a}
.ind .lt-main{display:flex;align-items:flex-end;gap:14px}
.ind .lt-target{font-family:var(--mono);font-size:44px;font-weight:800;line-height:.9;background:linear-gradient(180deg,var(--gold2),var(--gold));-webkit-background-clip:text;background-clip:text;color:transparent}
.ind .lt-main .k{font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.08em}.ind .lt-main .v{font-size:15px;font-weight:700;margin-top:2px}
.ind .lt-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}
.ind .lt-cell{background:#0a0e16;border:1px solid var(--line);border-radius:12px;padding:11px 12px}
.ind .lt-cell .k{font-size:10px;color:var(--muted);text-transform:uppercase}.ind .lt-cell .v{font-size:16px;font-weight:800;margin-top:3px;font-family:var(--mono)}.ind .lt-cell .v.up{color:var(--up)}
.ind .odds{margin-top:14px}.ind .oline{display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px}.ind .oline .muted{color:var(--muted)}
.ind .track{height:8px;border-radius:999px;background:#0a0e16;border:1px solid var(--line);overflow:hidden}.ind .track i{display:block;height:100%;background:linear-gradient(90deg,var(--up),#56e39f)}
.ind .disc{display:flex;gap:8px;margin-top:14px;font-size:11px;color:var(--muted);line-height:1.45;background:rgba(255,255,255,.02);border:1px solid var(--line);border-radius:10px;padding:10px 11px}
.ind .sec{margin:22px 16px 0}.ind .sec-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:11px}.ind .sec-h h4{font-size:14px;font-weight:800}.ind .sec-h .more{font-size:11px;color:var(--muted)}
.ind .cat{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:13px}
.ind .cat-grid{display:grid;grid-template-columns:repeat(8,1fr);gap:6px}
.ind .mx{font-family:var(--mono);font-size:11px;font-weight:700;text-align:center;border-radius:7px;padding:7px 2px;background:#0b0f17;border:1px solid var(--line)}
.ind .mx.lo{color:#ff7a7f;border-color:rgba(240,74,82,.25)}.ind .mx.mid{color:#ffd27a;border-color:rgba(240,178,74,.22)}.ind .mx.hi{color:#56e39f;border-color:rgba(31,193,122,.3);background:rgba(31,193,122,.06)}
.ind .cat-foot{display:flex;justify-content:space-between;margin-top:11px;font-size:11px;color:var(--muted)}
.ind .stats{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.ind .stat{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:13px}.ind .stat .k{font-size:11px;color:var(--muted)}
.ind .stat .row{display:flex;align-items:center;gap:8px;margin-top:9px}.ind .stat .bt{flex:1;height:7px;border-radius:999px;background:#0a0e16;overflow:hidden}.ind .stat .bt i{display:block;height:100%}
.ind .stat .pc{font-family:var(--mono);font-size:12px;font-weight:700;width:42px;text-align:right}.ind .stat .sm{font-size:10px;color:var(--muted);margin-top:8px}
.ind .feed{display:grid;gap:9px}
.ind .fi{display:flex;align-items:center;gap:12px;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:11px 13px}
.ind .rz{width:34px;height:34px;border-radius:10px;display:grid;place-items:center;font-family:var(--mono);font-weight:800;font-size:12px;flex:0 0 auto}
.ind .rz.g{background:rgba(31,193,122,.12);color:var(--up);border:1px solid rgba(31,193,122,.3)}.ind .rz.r{background:rgba(240,74,82,.12);color:var(--down);border:1px solid rgba(240,74,82,.3)}
.ind .ft{flex:1}.ind .ft .a{font-size:13px;font-weight:700}.ind .ft .b{font-size:11px;color:var(--muted);margin-top:2px}
.ind .fv{font-family:var(--mono);font-size:13px;font-weight:700}.ind .fv.g{color:var(--up)}.ind .fv.r{color:var(--down)}
.ind .empty{text-align:center;color:var(--muted);font-size:13px;padding:26px 16px}
`;

const C = { up: "#1fc17a" };
const pct = (n: number) => `${Math.round(n * 100)}%`;
const fmt = (m: number) => `${m.toFixed(2)}×`;

function Coin() { return <div className="coin">₿</div>; }

export default function IndicadoresModule() {
  const { session, loading, login, logout } = useCripTradeAuth();
  const [screen, setScreen] = useState<"onb" | "nocta" | "login">("onb");

  useEffect(() => { document.title = "CripTrade · Indicadores"; }, []);

  if (loading) {
    return <div className="ind"><style>{CSS}</style><div className="empty" style={{ paddingTop: 80 }}>Carregando…</div></div>;
  }
  if (session) return <Sala onLogout={logout} />;

  return (
    <div className="ind">
      <style>{CSS}</style>
      <div className="wrap">
        <div className="topbar">
          <div className="brand"><Coin /><div><div className="bname">Crip<b>Trade</b> · Indicadores</div><div className="bsub">Leitura de mercado ao vivo</div></div></div>
          <div className="secure"><span className="dot" />Seguro</div>
        </div>

        {screen === "onb" && (
          <>
            <div className="hero">
              <div className="mark"><div>₿</div></div>
              <h1>Leia o jogo antes<br />de <span>operar</span>.</h1>
              <p>Catalogador ao vivo, estatística real das rodadas e as leituras de entrada — tudo dos ativos do CripTrade.</p>
              <div className="trust">
                <span className="chip"><i />Dados reais das rodadas</span>
                <span className="chip g"><i />Provably-fair</span>
                <span className="chip b"><i />BTC · ETH · SOL · MEME</span>
              </div>
            </div>
            <div className="choices">
              <button className="choice primary" onClick={() => setScreen("login")}>
                <span className="ic">→</span>
                <span><h3>Já tenho conta na CripTrade</h3><small>Entre com o mesmo login e senha da sua conta</small></span>
                <span className="arw">›</span>
              </button>
              <button className="choice" onClick={() => setScreen("nocta")}>
                <span className="ic">+</span>
                <span><h3>Não tenho conta na CripTrade</h3><small>Crie a sua conta — é ela que destrava os indicadores</small></span>
                <span className="arw">›</span>
              </button>
            </div>
            <div className="footnote">O acesso usa <b>a mesma conta do CripTrade</b>. Sem cadastro novo, sem senha separada.</div>
          </>
        )}

        {screen === "nocta" && (
          <>
            <button className="back" onClick={() => setScreen("onb")}>‹ Voltar</button>
            <div className="hero" style={{ paddingTop: 8 }}>
              <div className="mark"><div>₿</div></div>
              <h1>Você precisa de uma<br />conta <span>CripTrade</span></h1>
              <p>Os indicadores funcionam com o <b style={{ color: "#c7d0de" }}>mesmo login</b> do CripTrade. Crie a conta e volte aqui para entrar.</p>
            </div>
            <div className="card">
              <div className="note"><span>ⓘ</span><div>Ao criar a conta, guarde <b>login e senha</b>: você vai usar os mesmos aqui nos indicadores.</div></div>
              <a className="btn" style={{ display: "block", textAlign: "center", textDecoration: "none" }} href="https://criptrade.lat" target="_blank" rel="noreferrer">Criar conta na CripTrade</a>
              <div className="lhelp" style={{ marginTop: 16 }}>Já criou? <a onClick={() => setScreen("login")}>Fazer login nos indicadores</a></div>
            </div>
          </>
        )}

        {screen === "login" && <Login onBack={() => setScreen("onb")} onNoConta={() => setScreen("nocta")} login={login} />}
      </div>
    </div>
  );
}

function Login({ onBack, onNoConta, login }: { onBack: () => void; onNoConta: () => void; login: (e: string, p: string) => Promise<void> }) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);

  const entrar = async () => {
    setErro(""); setBusy(true);
    try { await login(email, senha); } catch (e) { setErro((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <>
      <button className="back" onClick={onBack}>‹ Voltar</button>
      <div className="hero" style={{ padding: "10px 22px 4px" }}>
        <div className="mark"><div>₿</div></div>
        <h1>Entrar nos <span>indicadores</span></h1>
      </div>
      <div className="card">
        <div className="note"><span>🛡️</span><div>Use o <b>mesmo login e senha da sua conta CripTrade</b>. É a sua conta do jogo que dá acesso.</div></div>
        <div className="field"><label>Login CripTrade (e-mail)</label>
          <input type="email" inputMode="email" autoComplete="email" placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div className="field"><label>Senha CripTrade</label>
          <input type="password" autoComplete="current-password" placeholder="••••••••" value={senha} onChange={(e) => setSenha(e.target.value)} onKeyDown={(e) => e.key === "Enter" && entrar()} /></div>
        <button className="btn" onClick={entrar} disabled={busy || !email || !senha}>{busy ? "Entrando…" : "Entrar"}</button>
        <div className="err">{erro}</div>
      </div>
      <div className="footnote">Não tem conta? <a style={{ color: "var(--gold2)", cursor: "pointer" }} onClick={onNoConta}>Criar conta na CripTrade</a></div>
    </>
  );
}

function Sala({ onLogout }: { onLogout: () => void }) {
  const [asset, setAsset] = useState<AssetKey>("btc");
  const { rounds, stats } = useCatalog(asset);
  const { atual, historico, novoSinal, ackNovo } = useSinais(asset);
  const [analisando, setAnalisando] = useState(false);

  // animação de análise breve quando chega um novo sinal
  useEffect(() => {
    if (novoSinal) { setAnalisando(true); const t = setTimeout(() => { setAnalisando(false); ackNovo(); }, 2200); return () => clearTimeout(t); }
  }, [novoSinal, ackNovo]);

  const catClass = (m: number) => (m >= 5 ? "hi" : m >= 2 ? "mid" : "lo");

  return (
    <div className="ind">
      <style>{CSS}</style>
      <div className="wrap">
        <div className="topbar">
          <div className="brand"><Coin /><div><div className="bname">Crip<b>Trade</b></div><div className="bsub">Sala de indicadores</div></div></div>
          <div className="secure"><span className="dot" />ao vivo</div>
        </div>

        <div className="assets">
          {ASSETS.map((a) => (
            <div key={a.key} className={`asset${asset === a.key ? " sel" : ""}`} onClick={() => setAsset(a.key)}>
              <div><div className="nm">{a.nome}</div><div className="tk">{a.ticker}</div></div>
            </div>
          ))}
        </div>

        {analisando || !atual ? (
          <div className="analyze">
            <div className="radar">
              <div className="ring" />
              <div style={{ flex: 1 }}>
                <h4>Analisando {ASSETS.find((a) => a.key === asset)?.nome}</h4>
                <div className="st">{analisando ? "Indicador chegando…" : "Lendo as rodadas · aguardando o próximo indicador"}</div>
              </div>
            </div>
          </div>
        ) : (
          <div className="leitura">
            <div className="leitura-in">
              <div className="lt-top"><span className="lt-tag"><i />SUA RODADA CHEGOU</span><span className="lt-time">{asset.toUpperCase()} · Modelo IA {atual.pattern_code}</span></div>
              <div className="sync">
                <div style={{ flex: 1 }}>
                  <div className="sync-k">Entre agora</div>
                  <div className="sync-prev">após o resultado <b>{atual.referencia_mult != null ? fmt(atual.referencia_mult) : "—"}</b></div>
                </div>
                <div className="sync-cd">●</div>
              </div>
              <div className="lt-main">
                <div className="lt-target">{fmt(Number(atual.alvo))}</div>
                <div style={{ paddingBottom: 6 }}><div className="k">Alvo</div><div className="v">Posição de {Math.round(Number(atual.alvo) * 100)}%</div></div>
              </div>
              <div className="lt-grid">
                <div className="lt-cell"><div className="k">Proteções</div><div className="v">até {atual.protecoes}</div></div>
                <div className="lt-cell"><div className="k">Indicador</div><div className="v up">{asset.toUpperCase()}</div></div>
              </div>
              {atual.chance != null && (
                <div className="odds">
                  <div className="oline"><span>Chance real de bater {fmt(Number(atual.alvo))} <span className="muted">(pelo histórico)</span></span><b style={{ fontFamily: "var(--mono)" }}>{pct(Number(atual.chance))}</b></div>
                  <div className="track"><i style={{ width: pct(Number(atual.chance)) }} /></div>
                </div>
              )}
              <div className="disc"><span>ⓘ</span><div>Leitura de timing para jogo de resultado aleatório (provably-fair, 5% de borda). Não é garantia de ganho — opere com gestão.</div></div>
            </div>
          </div>
        )}

        <div className="sec">
          <div className="sec-h"><h4>Catalogador · últimas rodadas</h4><span className="more">{asset.toUpperCase()} · ao vivo</span></div>
          <div className="cat">
            {rounds.length === 0 ? <div className="empty">Carregando rodadas…</div> : (
              <div className="cat-grid">
                {rounds.slice(0, 48).map((r, i) => { const m = toMult(r.crash_percent); return <div key={i} className={`mx ${catClass(m)}`}>{m.toFixed(2)}</div>; })}
              </div>
            )}
            <div className="cat-foot"><span>🟥 &lt;2× · 🟨 2×–5× · 🟩 5×+</span><span>{rounds.length} rodadas</span></div>
          </div>
        </div>

        {stats && stats.amostra > 0 && (
          <div className="sec">
            <div className="sec-h"><h4>Estatística real</h4><span className="more">amostra: {stats.amostra} rodadas</span></div>
            <div className="stats">
              <div className="stat"><div className="k">Deram 2× ou mais</div><div className="row"><div className="bt"><i style={{ width: pct(stats.pct2x), background: "linear-gradient(90deg,#1fc17a,#56e39f)" }} /></div><div className="pc" style={{ color: C.up }}>{pct(stats.pct2x)}</div></div><div className="sm">chance real de alvo 2×</div></div>
              <div className="stat"><div className="k">Deram 5× ou mais</div><div className="row"><div className="bt"><i style={{ width: pct(stats.pct5x), background: "linear-gradient(90deg,#f0b24a,#ffd27a)" }} /></div><div className="pc" style={{ color: "#ffd27a" }}>{pct(stats.pct5x)}</div></div><div className="sm">mais raro</div></div>
              <div className="stat"><div className="k">Deram 10× ou mais</div><div className="row"><div className="bt"><i style={{ width: pct(stats.pct10x), background: "linear-gradient(90deg,#f0b24a,#ffd27a)" }} /></div><div className="pc" style={{ color: "#ffd27a" }}>{pct(stats.pct10x)}</div></div><div className="sm">alto risco</div></div>
              <div className="stat"><div className="k">Sequência &lt; 2×</div><div className="row"><div className="bt"><i style={{ width: `${Math.min(100, stats.streakAbaixo2x * 12)}%`, background: "linear-gradient(90deg,#f04a52,#ff7a7f)" }} /></div><div className="pc" style={{ color: "#ff7a7f" }}>{stats.streakAbaixo2x}</div></div><div className="sm">seguidas agora</div></div>
            </div>
          </div>
        )}

        <div className="sec">
          <div className="sec-h"><h4>Histórico de leituras</h4><span className="more">resultado real</span></div>
          {historico.length === 0 ? <div className="empty">As leituras aparecem aqui conforme os indicadores disparam.</div> : (
            <div className="feed">
              {historico.slice(0, 12).map((e) => (
                <div className="fi" key={e.id}>
                  <div className={`rz ${e.green ? "g" : "r"}`}>{fmt(Number(e.alvo))}</div>
                  <div className="ft"><div className="a">Alvo {fmt(Number(e.alvo))} · {e.asset.toUpperCase()}</div><div className="b">{e.green ? "bateu" : "parou em"} {e.resultado_mult != null ? fmt(Number(e.resultado_mult)) : "—"}</div></div>
                  <div className={`fv ${e.green ? "g" : "r"}`}>{e.green ? "GREEN" : "RED"}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="footnote"><a style={{ color: "var(--muted)", cursor: "pointer" }} onClick={onLogout}>Sair da conta</a></div>
      </div>
    </div>
  );
}
