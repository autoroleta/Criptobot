import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SpaFooter } from "@/components/SpaFooter";
import { useUtmTracking } from "@/hooks/useUtmTracking";
import { useExitIntent } from "@/hooks/useExitIntent";
import {
  ArrowRight,
  CheckCircle2,
  Target,
  Play,
  Crown,
  Star,
  Zap,
  MessageCircle,
} from "lucide-react";
import { RoletaSalesChat } from "@/components/roleta/RoletaSalesChat";
import { RoletaGuaranteeNote } from "@/components/roleta/landing/RoletaGuaranteeNote";
import { RoletaFaqItem } from "@/components/roleta/landing/RoletaFaqItem";
import { RoletaUrgencyBar } from "@/components/roleta/landing/RoletaUrgencyBar";
import { RoletaOfertaVideo } from "@/components/roleta/landing/RoletaOfertaVideo";
import { useInternationalRedirect } from "@/hooks/useInternationalRedirect";
import { writeLocaleHandoff } from "@/lib/localeHandoff";

const RoletaLanding = () => {
  useUtmTracking();
  useInternationalRedirect();
  const navigate = useNavigate();

  // Oferta brasileira: leva pt-BR/BR para a plataforma.
  useEffect(() => {
    writeLocaleHandoff({ market: "BR", locale: "pt-BR", source: "offer-br" });
  }, []);

  const { showExitIntent, closeExitIntent } = useExitIntent({
    threshold: 20,
    delay: 5000,
  });

  const handlePlan = (plan: "mensal" | "anual" | "vitalicio") => {
    writeLocaleHandoff({ market: "BR", locale: "pt-BR", source: "offer-br" });
    navigate(`/autoroleta?plan=${plan}`);
  };

  return (
    <div className="min-h-screen roleta-theme bg-roleta-dark relative overflow-x-hidden">
      {/* Exit Intent */}
      {showExitIntent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
          <div className="my-auto max-h-[calc(100svh-2rem)] overflow-y-auto bg-roleta-dark border border-roleta-red/50 rounded-2xl p-6 sm:p-8 max-w-sm w-full text-center">
            <span className="text-6xl mb-4 block">🎯</span>
            <h2 className="text-2xl font-black text-roleta-red font-['Orbitron'] mb-2">
              ESPERA!
            </h2>
            <p className="text-roleta-foreground mb-2">
              Ainda dá tempo de garantir seu acesso com <span className="text-amber-400 font-bold">desconto especial</span>.
            </p>
            <p className="text-sm text-roleta-muted mb-4">
              Escolha o plano que cabe no seu bolso e comece a operar hoje.
            </p>
            <Button
              onClick={() => { closeExitIntent(); const el = document.getElementById('planos'); el?.scrollIntoView({ behavior: 'smooth' }); closeExitIntent(); }}
              className="w-full bg-roleta-red text-white font-bold text-lg py-6"
            >
              VER PLANOS COM DESCONTO
            </Button>
          </div>
        </div>
      )}

      {/* Barra de Urgência Fixa */}
      <RoletaUrgencyBar
        timerMinutes={15}
        timerStorageKey="roleta_oferta_deadline"
        vagasStorageKey="roleta_oferta_vagas"
      />

      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-b from-roleta-red/5 via-transparent to-black/50 pointer-events-none" />

      {/* ===== HERO ===== */}
      <section className="relative z-10 px-4 pt-12 pb-16">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 mb-6">
            <Star className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
              +12.847 pessoas já usaram
            </span>
          </div>

          <h1 className="text-3xl md:text-5xl font-black font-['Orbitron'] mb-5 leading-tight text-roleta-foreground">
            Nossa IA invade a roleta e diz{" "}
            <span className="text-roleta-red roleta-glow-text">
              EXATAMENTE onde apostar
            </span>
          </h1>

          <p className="text-lg md:text-xl text-roleta-muted mb-4 max-w-2xl mx-auto leading-relaxed">
            O sistema se conecta à roleta ao vivo, analisa até{" "}
            <span className="text-roleta-foreground font-semibold">
              100 mil rodadas
            </span>
            , identifica o Croupier que está na mesa, mede a força e a velocidade média da bolinha e entrega o sinal pronto.{" "}
            <span className="text-roleta-foreground font-semibold">
              Você só copia e joga.
            </span>
          </p>

          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {["98.5% de acerto", "Sinal em 40 segundos", "4 estratégias prontas"].map((b) => (
              <span key={b} className="text-xs font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded-full px-3 py-1">
                {b}
              </span>
            ))}
          </div>

          <Button
            onClick={() => {
              const el = document.getElementById('planos');
              el?.scrollIntoView({ behavior: 'smooth' });
            }}
            size="lg"
            className="relative group text-lg px-10 py-7 bg-roleta-red hover:bg-roleta-red/80 text-white transition-all duration-300 hover:scale-105 rounded-xl font-black shadow-2xl shadow-roleta-red/30 animate-pulse-glow"
          >
            <span className="flex items-center gap-2">
              🎯 QUERO ACESSAR AGORA
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </span>
          </Button>

          <RoletaGuaranteeNote className="mt-4" />
        </div>
      </section>

      {/* ===== VÍDEO ===== */}
      <RoletaOfertaVideo />

      {/* ===== COMO FUNCIONA ===== */}
      <section className="relative z-10 px-4 py-14 bg-black/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold font-['Orbitron'] text-center mb-10 text-roleta-foreground">
            COMO <span className="text-roleta-red">FUNCIONA</span>
          </h2>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                step: "1",
                icon: Target,
                title: "Escolha a roleta e a estratégia",
                desc: "Meia mesa, dúzia e coluna ou números exatos + vizinhos",
              },
              {
                step: "2",
                icon: Play,
                title: 'Clique em "JOGAR"',
                desc: "A IA invade o terminal, analisa até 100 mil rodadas, identifica o Croupier e mede força e velocidade da bolinha",
              },
              {
                step: "3",
                icon: CheckCircle2,
                title: "Copie o sinal e lucre",
                desc: "Aposte exatamente onde o sistema indicou",
              },
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-roleta-red/15 border border-roleta-red/30 flex items-center justify-center">
                  <item.icon className="w-8 h-8 text-roleta-red" />
                </div>
                <div className="text-xs font-bold text-roleta-red mb-1 font-['Orbitron']">
                  PASSO {item.step}
                </div>
                <h3 className="font-bold text-roleta-foreground text-lg mb-1">
                  {item.title}
                </h3>
                <p className="text-sm text-roleta-muted">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== BENEFÍCIOS ===== */}
      <section className="relative z-10 px-4 py-14 bg-black/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold font-['Orbitron'] text-center mb-8 text-roleta-foreground">
            POR QUE <span className="text-roleta-red">FUNCIONA</span>
          </h2>

          <div className="grid md:grid-cols-2 gap-4">
            {[
              {
                icon: Target,
                title: "98.5% de acerto",
                desc: "IA que analisa até 100 mil rodadas, identifica o Croupier e mede força e velocidade da bolinha",
              },
              {
                icon: Zap,
                title: "Zero esforço",
                desc: "Escolheu a roleta, clicou em jogar, copiou o sinal. Só isso",
              },
              {
                icon: CheckCircle2,
                title: "Sinal pronto pra usar",
                desc: "Receba a entrada exata e aplique direto na mesa",
              },
              {
                icon: MessageCircle,
                title: "Suporte pelo Telegram",
                desc: "Qualquer dúvida, a gente te ajuda na hora",
              },
            ].map((item, i) => (
              <Card
                key={i}
                className="p-4 bg-black/50 border-roleta-red/20 flex items-start gap-4 hover:border-roleta-red/50 transition-colors"
              >
                <div className="p-2.5 bg-roleta-red/15 rounded-lg shrink-0">
                  <item.icon className="w-6 h-6 text-roleta-red" />
                </div>
                <div>
                  <h3 className="font-bold text-roleta-foreground">{item.title}</h3>
                  <p className="text-sm text-roleta-muted">{item.desc}</p>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ===== ESTRATÉGIAS ===== */}
      <section className="relative z-10 px-4 py-14">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold font-['Orbitron'] text-center mb-3 text-roleta-foreground">
            4 ESTRATÉGIAS <span className="text-roleta-red">VALIDADAS</span>
          </h2>
          <p className="text-center text-roleta-muted mb-10">
            Você escolhe o estilo, a IA entrega os números exatos
          </p>

          <div className="grid sm:grid-cols-2 gap-4">
            {[
              {
                title: "Meia Mesa",
                desc: "Cobre metade da roda em uma única entrada. O estilo mais seguro e constante.",
                tag: "SEGURO",
              },
              {
                title: "Dúzia + Coluna Seca",
                desc: "Ataque seco em uma dúzia e uma coluna ao mesmo tempo. Equilíbrio entre risco e retorno.",
                tag: "EQUILIBRADO",
              },
              {
                title: "Dúzia + Coluna Dupla",
                desc: "Duas dúzias e duas colunas cobertas de uma vez. Máxima cobertura da mesa.",
                tag: "AGRESSIVO",
              },
              {
                title: "Números Exatos + Vizinhos",
                desc: "A IA escolhe 2 números quentes e puxa de 3 a 6 vizinhos de cada lado na roda. O sinal mais preciso do sistema.",
                tag: "SNIPER",
              },
            ].map((s) => (
              <Card
                key={s.title}
                className="p-5 bg-black/50 border-roleta-red/20 hover:border-roleta-red/60 transition-colors relative overflow-hidden"
              >
                <span className="absolute top-3 right-3 text-[10px] font-black text-roleta-red bg-roleta-red/10 border border-roleta-red/30 rounded-full px-2.5 py-0.5 tracking-widest">
                  {s.tag}
                </span>
                <h3 className="font-bold text-roleta-foreground text-lg mb-1.5 font-['Orbitron']">
                  {s.title}
                </h3>
                <p className="text-sm text-roleta-muted leading-relaxed">{s.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ===== ROLETA SUPORTADAS ===== */}
      <section className="relative z-10 px-4 py-14 bg-black/30">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold font-['Orbitron'] mb-3 text-roleta-foreground">
            FUNCIONA NAS MELHORES <span className="text-roleta-red">ROLETAS AO VIVO</span>
          </h2>
          <p className="text-roleta-muted mb-8">
            Escolha a sua favorita direto no sistema — a IA adapta a análise para cada uma
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {[
              "Roleta em Dobro | Cashback no Zero",
              "Roleta Brasileira",
              "Roleta com Multiplicador",
              "Roleta Cashback no Zero",
              "Roleta Imersiva",
              "Roleta Automática",
            ].map((r) => (
              <span
                key={r}
                className="text-sm font-semibold text-roleta-foreground bg-black/60 border border-roleta-red/30 rounded-full px-4 py-2"
              >
                🎰 {r}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* ===== PLANOS ===== */}
      <section className="relative z-10 px-4 py-16" id="planos">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold font-['Orbitron'] text-center mb-3 text-roleta-foreground">
            ESCOLHA SEU <span className="text-roleta-red">PLANO</span>
          </h2>
          <p className="text-center text-roleta-muted mb-6">
            Acesso completo. Pague uma vez ou em parcela leve. Você escolhe.
          </p>

          {/* Comparativo objetivo: custo no primeiro ano */}
          <div className="max-w-3xl mx-auto mb-10 grid grid-cols-3 gap-2 text-center">
            {[
              { label: "Mensal", total: "R$ 1.164", per: "R$ 97,00/mês" },
              { label: "Anual", total: "R$ 147", per: "R$ 12,25/mês" },
              { label: "Vitalício", total: "R$ 297", per: "R$ 24,75/mês" },
            ].map((c) => (
              <div
                key={c.label}
                className="rounded-lg border border-roleta-red/20 bg-black/50 px-2 py-3"
              >
                <p className="text-[11px] uppercase tracking-wider text-roleta-muted">
                  {c.label}
                </p>
                <p className="text-lg font-black text-roleta-foreground font-mono">{c.total}</p>
                <p className="text-[11px] text-roleta-muted">no 1º ano • {c.per}</p>
              </div>
            ))}
          </div>



          <div className="grid md:grid-cols-3 gap-5">
            {/* MENSAL */}
            <Card className="p-6 bg-black/60 border-roleta-red/20 flex flex-col">
              <div className="mb-4">
                <Star className="w-8 h-8 text-roleta-red mb-2" />
                <h3 className="text-xl font-bold text-roleta-foreground font-['Orbitron']">
                  MENSAL
                </h3>
                <p className="text-sm text-roleta-muted mt-1">Comece hoje sem compromisso</p>
              </div>
              <p className="text-sm text-roleta-muted line-through">R$ 197</p>
              <p className="text-4xl font-black text-roleta-foreground mb-1">R$ 97,00</p>
              <p className="text-xs text-roleta-muted mb-6">por mês</p>
              <ul className="space-y-2 mb-6 flex-1">
                {[
                  "Jogadas ILIMITADAS",
                  "Todas as 4 estratégias",
                  "Todas as roletas ao vivo",
                  "Suporte por Telegram",
                  "Cancele quando quiser",
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-roleta-foreground">
                    <CheckCircle2 className="w-4 h-4 text-roleta-red shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                onClick={() => handlePlan("mensal")}
                variant="outline"
                className="w-full border-roleta-red/50 text-roleta-foreground hover:bg-roleta-red/10 font-bold"
              >
                ASSINAR MENSAL
              </Button>
              <RoletaGuaranteeNote compact className="mt-2" />
              <p className="text-[10px] text-center text-roleta-muted mt-1">
                51% de desconto
              </p>
            </Card>

            {/* ANUAL */}
            <Card className="p-6 bg-black/60 border-roleta-red/20 flex flex-col">
              <div className="mb-4">
                <Zap className="w-8 h-8 text-amber-400 mb-2" />
                <h3 className="text-xl font-bold text-roleta-foreground font-['Orbitron']">
                  ANUAL
                </h3>
                <p className="text-sm text-roleta-muted mt-1">O melhor custo-benefício</p>
              </div>
              <p className="text-sm text-roleta-muted line-through">R$ 1.164</p>
              <p className="text-4xl font-black text-roleta-foreground mb-1">R$ 147,00</p>
              <p className="text-xs text-roleta-muted mb-1">por ano</p>
              <p className="text-xs text-amber-400 font-bold mb-6">
                equivale a R$ 12,25/mês
              </p>
              <ul className="space-y-2 mb-6 flex-1">
                {[
                  "Jogadas ILIMITADAS",
                  "Todas as 4 estratégias",
                  "Todas as roletas ao vivo",
                  "Suporte prioritário",
                  "Atualizações incluídas",
                  "Economia de 12 meses",
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-roleta-foreground">
                    <CheckCircle2 className="w-4 h-4 text-roleta-red shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                onClick={() => handlePlan("anual")}
                variant="outline"
                className="w-full border-roleta-red/50 text-roleta-foreground hover:bg-roleta-red/10 font-bold"
              >
                QUERO O ANUAL
              </Button>
              <RoletaGuaranteeNote compact className="mt-2" />
              <p className="text-[10px] text-center text-roleta-muted mt-1">
                87% de desconto
              </p>
            </Card>

            {/* VITALÍCIO - Destaque */}
            <Card className="p-6 bg-gradient-to-b from-roleta-red/20 to-black/60 border-roleta-red/60 flex flex-col relative ring-2 ring-roleta-red/50 shadow-2xl shadow-roleta-red/20 md:scale-105">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-roleta-red text-white text-[10px] font-bold px-4 py-1 rounded-full uppercase tracking-wider">
                ⭐ Mais popular
              </div>
              <div className="mb-4 pt-2">
                <Crown className="w-8 h-8 text-roleta-red mb-2" />
                <h3 className="text-xl font-bold text-roleta-foreground font-['Orbitron']">
                  VITALÍCIO
                </h3>
                <p className="text-sm text-roleta-muted mt-1">Pague uma vez, use para sempre</p>
              </div>
              <p className="text-sm text-roleta-muted line-through">R$ 997</p>
              <p className="text-4xl font-black text-roleta-red mb-1">R$ 297,00</p>
              <p className="text-xs text-roleta-muted mb-1">pagamento único</p>
              <p className="text-xs text-amber-400 font-bold mb-6">
                equivale a R$ 24,75/mês no 1º ano
              </p>
              <ul className="space-y-2 mb-6 flex-1">
                {[
                  "Jogadas ILIMITADAS",
                  "Todas as 4 estratégias",
                  "Todas as roletas ao vivo",
                  "Suporte prioritário",
                  "Atualizações vitalícias",
                  "Sem mensalidade",
                ].map((f) => (
                  <li key={f} className="flex items-center gap-2 text-sm text-roleta-foreground">
                    <CheckCircle2 className="w-4 h-4 text-roleta-red shrink-0" />
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                onClick={() => handlePlan("vitalicio")}
                className="w-full bg-roleta-red hover:bg-roleta-red/80 text-white font-bold text-base py-5"
              >
                QUERO VITALÍCIO
              </Button>
              <p className="text-[10px] text-center text-roleta-muted mt-2">
                70% de desconto • Oferta limitada
              </p>
            </Card>
          </div>
        </div>
      </section>

      {/* ===== FAQ ===== */}
      <section className="relative z-10 px-4 py-14 bg-black/30">
        <div className="max-w-2xl mx-auto">
          <h2 className="text-2xl font-bold font-['Orbitron'] text-center mb-8 text-roleta-foreground">
            PERGUNTAS <span className="text-roleta-red">FREQUENTES</span>
          </h2>

          <div className="space-y-2">
            {[
              {
                q: "Preciso saber jogar roleta?",
                a: "Não! O sistema te diz exatamente onde apostar. É só seguir a recomendação.",
              },
              {
                q: "Como funciona o pagamento dos planos?",
                a: "Pagamento via PIX ou cartão. Após o pagamento, seu acesso é liberado instantaneamente.",
              },
              {
                q: "Posso cancelar o plano mensal?",
                a: "Sim, pode cancelar a qualquer momento. Sem multa, sem burocracia.",
              },
              {
                q: "A IA realmente acerta 98.5%?",
                a: "Sim. Nossa IA foi treinada com milhões de rodadas reais e mantém essa taxa de acerto consistente.",
              },
              {
                q: "O plano vitalício tem mensalidade escondida?",
                a: "Nenhuma. Você paga uma única vez e usa o sistema para sempre, com todas as atualizações incluídas.",
              },
            ].map((item, i) => (
              <RoletaFaqItem key={i} question={item.q} answer={item.a} />
            ))}
          </div>
        </div>
      </section>

      {/* ===== CTA FINAL ===== */}
      <section className="relative z-10 px-4 py-16">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl md:text-4xl font-black font-['Orbitron'] mb-4 text-roleta-foreground">
            Enquanto você pensa,{" "}
            <span className="text-roleta-red roleta-glow-text">
              outros estão lucrando
            </span>
          </h2>
          <p className="text-lg text-roleta-muted max-w-xl mx-auto mb-8">
            Comece agora e descubra por que milhares de pessoas confiam na IA Roleta
          </p>

          <div className="flex justify-center mb-6">
          </div>

          <Button
            onClick={() => {
              const el = document.getElementById('planos');
              el?.scrollIntoView({ behavior: 'smooth' });
            }}
            size="lg"
            className="relative group text-xl px-12 py-8 bg-roleta-red hover:bg-roleta-red/80 text-white transition-all duration-300 hover:scale-105 rounded-2xl font-black shadow-2xl shadow-roleta-red/30"
          >
            <span className="flex items-center gap-3">
              🎯 GARANTIR MEU ACESSO
              <ArrowRight className="w-6 h-6 group-hover:translate-x-2 transition-transform" />
            </span>
          </Button>

          <RoletaGuaranteeNote className="mt-4" />
        </div>
      </section>

      <SpaFooter variant="roleta" />

      <RoletaSalesChat onSelectPlan={handlePlan} autoOpen={false} />
    </div>
  );
};

export default RoletaLanding;
