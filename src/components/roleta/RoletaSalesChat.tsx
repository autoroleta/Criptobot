import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { X, Send, Crown, Loader2, Copy, Check, Upload } from "lucide-react";
import { toast } from "sonner";
import QRCode from "qrcode";
import { generatePixPayload } from "@/lib/pix";
import { useCaktoCheckout } from "@/hooks/useCaktoCheckout";
import { CaktoCheckoutModal } from "@/components/roleta/CaktoCheckoutModal";
import { supabase } from "@/integrations/supabase/client";

const ATTENDANT_AVATAR = "/atendente-iaroleta-avatar.jpg";

const TELEGRAM_LINK = "https://t.me/RoletaIAbot_bot";
const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/roleta-chat`;

const QUICK_QUESTIONS = [
  "Como funciona?",
  "Quanto custa?",
  "Funciona mesmo?",
  "Quero comprar agora",
];

type Plan = "mensal" | "anual" | "vitalicio";

const PLANS: Record<Plan, { label: string; price: number; suffix: string }> = {
  mensal: { label: "Mensal", price: 97, suffix: "/mês" },
  anual: { label: "Anual", price: 147, suffix: "/ano" },
  vitalicio: { label: "Vitalício", price: 297, suffix: "único" },
};

type Msg = { role: "user" | "assistant"; content: string };
type SaleStage = "idle" | "phone" | "pix" | "proof" | "done";

const WELCOME: Msg = {
  role: "assistant",
  content:
    "Olá! 👋 Sou a IA Roleta. Posso te explicar como o sistema encontra os sinais e te ajudar a escolher o melhor plano. O que você quer saber?",
};

interface Props {
  onSelectPlan?: (plan: Plan) => void;
  /** Abre o chat automaticamente ao carregar (padrão: true) */
  autoOpen?: boolean;
}

const formatPhone = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
};

export const RoletaSalesChat = ({ onSelectPlan, autoOpen = true }: Props) => {
  const [open, setOpen] = useState(false);
  const [teaser, setTeaser] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Checkout no chat
  const [stage, setStage] = useState<SaleStage>("idle");
  const [plan, setPlan] = useState<Plan>("vitalicio");
  const { links: caktoLinks } = useCaktoCheckout();
  const [checkoutPlan, setCheckoutPlan] = useState<Plan | null>(null);
  const [phone, setPhone] = useState("");
  const [pixPayload, setPixPayload] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setTeaser(true), autoOpen ? 6000 : 20000);
    return () => clearTimeout(t);
  }, [autoOpen]);

  useEffect(() => {
    if (!autoOpen) return;
    const alreadyOpened = sessionStorage.getItem("roleta_chat_opened");
    if (alreadyOpened) return;

    const t = setTimeout(() => {
      setOpen(true);
      sessionStorage.setItem("roleta_chat_opened", "1");
    }, 1500);

    return () => clearTimeout(t);
  }, [autoOpen]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading, stage, qrDataUrl]);

  useEffect(() => {
    if (open && stage === "idle") inputRef.current?.focus();
  }, [open, stage]);

  const pushBot = (content: string) =>
    setMessages((prev) => [...prev, { role: "assistant", content }]);

  const startSale = (p: Plan) => {
    setPlan(p);
    if (caktoLinks[p]) {
      setCheckoutPlan(p);
      setStage("idle");
      setMessages((prev) => [
        ...prev,
        { role: "user", content: `Quero o plano ${PLANS[p].label}` },
        {
          role: "assistant",
          content: `Show! Abri o pagamento seguro do plano ${PLANS[p].label} — R$ ${PLANS[p].price.toFixed(2)} ${PLANS[p].suffix} aqui mesmo na página.\n\nVocê pode pagar no Pix ou cartão. Assim que o pagamento for aprovado, seu acesso é liberado na hora: é só entrar no sistema com seu melhor número de telefone.`,
        },
      ]);
      return;
    }
    setStage("phone");
    setMessages((prev) => [
      ...prev,
      { role: "user", content: `Quero o plano ${PLANS[p].label}` },
      {
        role: "assistant",
        content: `Perfeito! Plano ${PLANS[p].label} — R$ ${PLANS[p].price.toFixed(2)} ${PLANS[p].suffix}.\n\nMe passa seu melhor número de telefone com DDD para eu gerar o PIX e liberar seu acesso.`,
      },
    ]);
  };

  const confirmPhone = async () => {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 10) {
      toast.error("Informe um telefone válido com DDD");
      return;
    }
    const payload = generatePixPayload(PLANS[plan].price);
    setPixPayload(payload);
    try {
      setQrDataUrl(await QRCode.toDataURL(payload, { width: 256, margin: 2 }));
    } catch {
      /* segue sem QR */
    }
    setMessages((prev) => [
      ...prev,
      { role: "user", content: phone },
      {
        role: "assistant",
        content: `Prontinho! Aqui está seu PIX de R$ ${PLANS[plan].price.toFixed(
          2,
        )}. Escaneie o QR Code ou copie o código, pague e depois me envie o comprovante aqui mesmo.`,
      },
    ]);
    setStage("pix");
  };

  const copyPix = () => {
    navigator.clipboard.writeText(pixPayload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const digits = phone.replace(/\D/g, "");
      const buffer = await file.arrayBuffer();
      let binary = "";
      const view = new Uint8Array(buffer);
      for (let i = 0; i < view.length; i += 8192) {
        binary += String.fromCharCode(...view.subarray(i, i + 8192));
      }
      const { data, error } = await supabase.functions.invoke("roleta-submit-proof", {
        body: {
          phone: digits,
          plan,
          mimeType: file.type,
          fileBase64: btoa(binary),
        },
      });
      if (error || !data?.ok) throw new Error("Falha ao enviar o comprovante");

      setMessages((prev) => [
        ...prev,
        { role: "user", content: "📎 Comprovante enviado" },
        {
          role: "assistant",
          content:
            "Recebi seu comprovante! ✅ Estamos confirmando o pagamento e seu acesso é liberado em instantes.\n\nDepois é só se cadastrar no sistema usando **seu melhor número de telefone** que sua licença é ativada automaticamente. Qualquer coisa, fale com o suporte no Telegram.",
        },
      ]);
      setStage("done");
    } catch (err) {
      pushBot(
        err instanceof Error
          ? `Não consegui enviar o comprovante (${err.message}). Tente novamente ou fale com o suporte no Telegram.`
          : "Não consegui enviar o comprovante. Tente novamente.",
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const send = async (text: string) => {
    const content = text.trim();
    if (!content || loading) return;
    setInput("");

    if (/comprar|quero (o )?(plano|acesso)|assinar|pagar/i.test(content) && stage === "idle") {
      setMessages((prev) => [...prev, { role: "user", content }]);
      setStage("phone");
      pushBot(
        "Boa escolha! 🔥 Escolha o plano abaixo e me passe seu melhor número de telefone com DDD que eu gero o PIX aqui mesmo no chat.",
      );
      return;
    }

    const history = [...messages, { role: "user" as const, content }];
    setMessages(history);
    setLoading(true);

    try {
      const res = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          messages: history.filter((m) => m !== WELCOME).map(({ role, content }) => ({ role, content })),
        }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Falha na conexão.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let assistant = "";
      setMessages([...history, { role: "assistant", content: "" }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const payload = line.slice(6).trim();
          if (payload === "[DONE]") continue;
          try {
            const json = JSON.parse(payload);
            const delta = json.choices?.[0]?.delta?.content;
            if (delta) {
              assistant += delta;
              setMessages([...history, { role: "assistant", content: assistant }]);
            }
          } catch {
            /* ignora chunks parciais */
          }
        }
      }

      if (!assistant) {
        setMessages([
          ...history,
          {
            role: "assistant",
            content: "Não consegui responder agora. Fale com a gente no Telegram que resolvemos na hora.",
          },
        ]);
      }
    } catch (e) {
      setMessages([
        ...history,
        {
          role: "assistant",
          content:
            e instanceof Error ? e.message : "Não consegui responder agora. Tente novamente em instantes.",
        },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  return (
    <>
      {/* Botão flutuante */}
      {!open && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2">
          {teaser && (
            <button
              onClick={() => setOpen(true)}
              className="hidden sm:block bg-black/90 border border-roleta-red/40 text-roleta-foreground text-xs px-3 py-2 rounded-xl shadow-lg animate-fade-in"
            >
              Dúvidas? Fale com a <span className="text-roleta-red font-bold">IA</span>
            </button>
          )}
          <button
            onClick={() => setOpen(true)}
            aria-label="Abrir chat com a IA"
            className="relative w-14 h-14 rounded-full overflow-hidden border-2 border-roleta-red shadow-[0_0_25px_rgba(239,68,68,0.5)] hover:scale-105 transition-transform"
          >
            <img
              src={ATTENDANT_AVATAR}
              alt="Atendente IA Roleta"
              className="w-full h-full object-cover"
              width={56}
              height={56}
            />
            <span className="absolute top-0 right-0 w-3 h-3 rounded-full bg-emerald-400 border-2 border-roleta-dark animate-pulse" />
          </button>
        </div>
      )}

      {/* Painel */}
      {open && (
        <div className="fixed inset-x-0 bottom-0 z-50 flex h-[min(88svh,700px)] w-full flex-col overflow-hidden border border-roleta-red/40 bg-roleta-dark shadow-2xl sm:inset-x-auto sm:bottom-4 sm:right-4 sm:h-[600px] sm:w-[380px] sm:rounded-2xl">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-3 bg-roleta-red/15 border-b border-roleta-red/30">
            <div className="flex items-center gap-2">
              <div className="relative">
                <img
                  src={ATTENDANT_AVATAR}
                  alt="Atendente IA Roleta"
                  className="w-10 h-10 rounded-full object-cover border-2 border-roleta-red/60 shadow-[0_0_12px_rgba(239,68,68,0.35)]"
                  width={40}
                  height={40}
                />
                <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-roleta-dark" />
              </div>
              <div>
                <p className="text-sm font-bold text-roleta-foreground font-['Orbitron']">IA ROLETA</p>
                <p className="text-[11px] text-emerald-400">online agora</p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Fechar chat" className="text-roleta-muted hover:text-roleta-foreground">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Mensagens */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-3 space-y-3">
            {messages.map((m, i) => (
              <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start gap-2"}>
                {m.role === "assistant" && (
                  <img
                    src={ATTENDANT_AVATAR}
                    alt="Atendente"
                    className="w-7 h-7 rounded-full object-cover border border-roleta-red/40 self-end mb-1"
                    width={28}
                    height={28}
                  />
                )}
                <div
                  className={
                    m.role === "user"
                      ? "max-w-[85%] bg-roleta-red text-white text-sm rounded-2xl rounded-br-sm px-3 py-2 whitespace-pre-wrap"
                      : "max-w-[80%] bg-roleta-dark/60 border border-roleta-red/20 text-roleta-foreground text-sm rounded-2xl rounded-bl-sm px-3 py-2 whitespace-pre-wrap leading-relaxed"
                  }
                >
                  {m.content}
                </div>
              </div>
            ))}
            {loading && messages[messages.length - 1]?.role === "user" && (
              <div className="flex items-center gap-2 text-roleta-muted text-sm">
                <Loader2 className="w-4 h-4 animate-spin" /> digitando...
              </div>
            )}

            {messages.length <= 1 && stage === "idle" && (
              <div className="flex flex-wrap gap-2 pt-2">
                {QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    onClick={() => send(q)}
                    className="text-xs px-3 py-1.5 rounded-full border border-roleta-red/40 text-roleta-foreground hover:bg-roleta-red/15 transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {/* Etapa: telefone */}
            {stage === "phone" && (
              <div className="bg-black/50 border border-roleta-red/30 rounded-2xl p-3 space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  {(Object.keys(PLANS) as Plan[]).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPlan(p)}
                      className={`text-[11px] py-2 rounded-lg border transition-colors ${
                        plan === p
                          ? "border-roleta-red bg-roleta-red/20 text-roleta-foreground"
                          : "border-roleta-red/25 text-roleta-muted"
                      }`}
                    >
                      {PLANS[p].label}
                      <br />
                      <span className="font-bold">R$ {PLANS[p].price}</span>
                    </button>
                  ))}
                </div>
                <input
                  value={phone}
                  onChange={(e) => setPhone(formatPhone(e.target.value))}
                  inputMode="numeric"
                  placeholder="(11) 99999-9999"
                  className="w-full bg-black/60 border border-roleta-red/30 rounded-lg px-3 py-2 text-sm text-roleta-foreground placeholder:text-roleta-muted focus:outline-none focus:border-roleta-red"
                />
                <Button onClick={confirmPhone} className="w-full bg-roleta-red text-white font-bold h-10">
                  Gerar PIX de R$ {PLANS[plan].price.toFixed(2)}
                </Button>
              </div>
            )}

            {/* Etapa: PIX */}
            {(stage === "pix" || stage === "proof") && (
              <div className="bg-black/50 border border-roleta-red/30 rounded-2xl p-3 space-y-3 text-center">
                {qrDataUrl && (
                  <img src={qrDataUrl} alt="QR Code do PIX" className="w-40 h-40 mx-auto rounded-lg bg-white p-2" />
                )}
                <button
                  onClick={copyPix}
                  className="w-full flex items-center justify-center gap-2 text-xs px-3 py-2 rounded-lg border border-roleta-red/40 text-roleta-foreground hover:bg-roleta-red/15"
                >
                  {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  {copied ? "Código copiado!" : "Copiar código PIX"}
                </button>
                <input ref={fileRef} type="file" accept="image/*" onChange={handleProof} className="hidden" />
                <Button
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold h-10"
                >
                  {uploading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Enviando...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 mr-2" /> Já paguei — enviar comprovante
                    </>
                  )}
                </Button>
              </div>
            )}

            {/* Etapa: concluída */}
            {stage === "done" && (
              <Button
                variant="outline"
                className="w-full border-roleta-red/40 text-xs"
                onClick={() => window.open(TELEGRAM_LINK, "_blank")}
              >
                Falar com o suporte no Telegram
              </Button>
            )}
          </div>

          {/* CTAs */}
          {stage === "idle" && (
            <div className="px-3 pt-2 border-t border-roleta-red/20 space-y-2">
              <Button
                onClick={() => startSale("vitalicio")}
                className="w-full bg-roleta-red text-white font-bold h-10"
              >
                <Crown className="w-4 h-4 mr-2" /> Vitalício R$ 297 — comprar no chat
              </Button>
              <div className="grid grid-cols-3 gap-2">
                <Button variant="outline" size="sm" className="border-roleta-red/40 text-xs" onClick={() => startSale("mensal")}>
                  Mensal R$ 97
                </Button>
                <Button variant="outline" size="sm" className="border-roleta-red/40 text-xs" onClick={() => startSale("anual")}>
                  Anual R$ 147
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-roleta-red/40 text-xs"
                  onClick={() => window.open(TELEGRAM_LINK, "_blank")}
                >
                  Suporte
                </Button>
              </div>
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex items-center gap-2 p-3"
          >
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Digite sua dúvida..."
              className="flex-1 bg-black/60 border border-roleta-red/30 rounded-full px-4 py-2 text-sm text-roleta-foreground placeholder:text-roleta-muted focus:outline-none focus:border-roleta-red"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Enviar mensagem"
              className="w-10 h-10 shrink-0 rounded-full bg-roleta-red text-white flex items-center justify-center disabled:opacity-40"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Embedded Cakto checkout */}
      {checkoutPlan && caktoLinks[checkoutPlan] && (
        <CaktoCheckoutModal
          open
          onClose={() => setCheckoutPlan(null)}
          url={caktoLinks[checkoutPlan]}
          planLabel={PLANS[checkoutPlan].label}
          price={PLANS[checkoutPlan].price}
          suffix={PLANS[checkoutPlan].suffix}
        />
      )}
    </>
  );
};

export default RoletaSalesChat;
