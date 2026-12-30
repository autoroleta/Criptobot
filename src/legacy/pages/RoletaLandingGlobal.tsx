import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SpaFooter } from "@/components/SpaFooter";
import {
  ArrowRight,
  CheckCircle2,
  Target,
  Play,
  Crown,
  Star,
  Zap,
  MessageCircle,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { RoletaFaqItem } from "@/components/roleta/landing/RoletaFaqItem";
import { RoletaOfertaVideo } from "@/components/roleta/landing/RoletaOfertaVideo";
import { getOfferCopy, MARKET_OPTIONS } from "@/i18n/offerGlobal";
import { useOfferLocale } from "@/hooks/useOfferLocale";
import { usePurchaseCheckout, type PurchasePlan } from "@/hooks/usePurchaseCheckout";
import { Loader2 } from "lucide-react";

type StripePlanKey = "monthly" | "annual" | "lifetime";

const PLAN_MAP: Record<StripePlanKey, PurchasePlan> = {
  monthly: "mensal",
  annual: "anual",
  lifetime: "vitalicio",
};
import { useGeoPricing } from "@/hooks/useGeoPricing";
import { trackOfferEvent } from "@/lib/offerAnalytics";
import { toast } from "sonner";

const BASE_PRICES: Record<StripePlanKey, { price: number; old: number }> = {
  monthly: { price: 97, old: 197 },
  annual: { price: 147, old: 1164 },
  lifetime: { price: 297, old: 997 },
};

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];

const CountdownBar = ({ label }: { label: string }) => {
  const [left, setLeft] = useState(15 * 60);
  useEffect(() => {
    const i = setInterval(() => setLeft((v) => Math.max(0, v - 1)), 1000);
    return () => clearInterval(i);
  }, []);
  const m = String(Math.floor(left / 60)).padStart(2, "0");
  const s = String(left % 60).padStart(2, "0");
  return (
    <div className="sticky top-0 z-40 bg-[hsl(0,65%,22%)] border-b border-white/10 shadow-lg shadow-black/25">
      <div className="max-w-5xl mx-auto px-3 py-2 flex items-center justify-center gap-3">
        <Clock className="w-5 h-5 text-amber-300 shrink-0" />
        <span className="text-[10px] sm:text-xs uppercase tracking-wider text-white/80 font-semibold">
          {label}
        </span>
        <span className="text-xl sm:text-2xl font-black font-mono text-white">
          {m}:{s}
        </span>
      </div>
    </div>
  );
};

const RoletaLandingGlobal = () => {
  const location = useLocation();
  const { locale, market, select } = useOfferLocale(location.search);
  const t = getOfferCopy(locale);
  // Mercado escolhido define a moeda exibida (apenas estimativa de exibição).
  const marketCurrency: Record<string, string> = {
    AO: "AOA",
    GB: "GBP",
    US: "USD",
    ES: "EUR",
    PT: "EUR",
    FR: "EUR",
  };
  const geo = useGeoPricing(location.search, market ? marketCurrency[market] ?? null : null);
  // Serviço central de compra: fora do Brasil sempre Stripe.
  const { pendingPlan, startCheckout } = usePurchaseCheckout({
    market: market ?? "INTL",
    locale,
    source: "oferta-global",
    cancelPath: "/oferta-global",
  });

  useEffect(() => {
    // guarda UTMs localmente para futura atribuição
    try {
      const params = new URLSearchParams(location.search);
      const utms: Record<string, string> = {};
      UTM_KEYS.forEach((k) => {
        const v = params.get(k);
        if (v) utms[k] = v;
      });
      if (Object.keys(utms).length) {
        localStorage.setItem("iaroleta_utms", JSON.stringify({ ...utms, ts: Date.now() }));
      }
    } catch {
      // ignore
    }
  }, [location.search]);

  useEffect(() => {
    if (geo.loading) return;
    trackOfferEvent("offer_global_view", {
      country: geo.country,
      currency: geo.currency,
      locale,
      market,
    });
  }, [geo.loading, geo.country, geo.currency, locale, market]);

  const scrollToPlans = () => {
    document.getElementById("plans")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleCheckout = async (plan: StripePlanKey) => {
    trackOfferEvent("offer_global_checkout_click", {
      plan,
      country: geo.country,
      currency: geo.currency,
      locale,
      market,
    });

    const result = await startCheckout(PLAN_MAP[plan]);
    if (result.redirected) return;

    trackOfferEvent("offer_global_checkout_unavailable", {
      plan,
      country: geo.country,
      currency: geo.currency,
      locale,
      market,
      reason: result.error ?? "unknown",
    });
    toast.error(t.checkoutUnavailableTitle, {
      description: t.checkoutUnavailable,
      duration: 8000,
    });
  };

  const planCards: {
    key: StripePlanKey;
    copy: {
      name: string;
      tagline: string;
      period: string;
      cta: string;
      discount: string;
      features: readonly string[];
    };
    highlight: boolean;
    icon: typeof Crown;
  }[] = [
    { key: "monthly", copy: t.plans.monthly, highlight: false, icon: Zap },
    { key: "annual", copy: t.plans.annual, highlight: true, icon: Star },
    { key: "lifetime", copy: t.plans.lifetime, highlight: false, icon: Crown },
  ];

  return (
    <div className="min-h-screen roleta-theme bg-roleta-dark relative overflow-x-hidden">
      <CountdownBar label={t.urgency} />

      {/* LANGUAGE / MARKET SELECTOR */}
      <div className="relative z-30 border-b border-roleta-red/20 bg-black/50 backdrop-blur">
        <div className="max-w-4xl mx-auto px-3 py-2.5">
          <p className="text-[10px] uppercase tracking-[0.18em] text-roleta-muted text-center mb-2">
            {t.languageTitle}
          </p>
          <div className="flex gap-2 overflow-x-auto sm:justify-center pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {MARKET_OPTIONS.map((opt) => {
              const active = market === opt.market;
              return (
                <button
                  key={opt.market}
                  type="button"
                  onClick={() => select(opt.market)}
                  aria-pressed={active}
                  className={`shrink-0 flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "border-roleta-red bg-roleta-red/20 text-roleta-foreground shadow-lg shadow-roleta-red/20"
                      : "border-white/10 bg-white/5 text-roleta-muted hover:border-roleta-red/40 hover:text-roleta-foreground"
                  }`}
                >
                  <span className="text-base leading-none">{opt.flag}</span>
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="absolute inset-0 bg-gradient-to-b from-roleta-red/5 via-transparent to-black/50 pointer-events-none" />

      {/* HERO */}
      <section className="relative z-10 px-4 pt-10 pb-14">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 mb-6">
            <Star className="w-4 h-4 text-amber-400" />
            <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
              {t.heroBadge}
            </span>
          </div>

          <h1 className="text-3xl md:text-5xl font-black font-['Orbitron'] mb-5 leading-tight text-roleta-foreground">
            {t.heroTitle}{" "}
            <span className="text-roleta-red roleta-glow-text">{t.heroTitleHighlight}</span>
          </h1>

          <p className="text-lg md:text-xl text-roleta-muted mb-4 max-w-2xl mx-auto leading-relaxed">
            {t.heroSubtitle}{" "}
            <span className="text-roleta-foreground font-semibold">{t.heroSubtitleStrong}</span>
          </p>

          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {t.heroChips.map((b) => (
              <span
                key={b}
                className="text-xs font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded-full px-3 py-1"
              >
                {b}
              </span>
            ))}
          </div>

          <Button
            onClick={scrollToPlans}
            size="lg"
            className="relative group text-lg px-10 py-7 bg-roleta-red hover:bg-roleta-red/80 text-white transition-all duration-300 hover:scale-105 rounded-xl font-black shadow-2xl shadow-roleta-red/30"
          >
            <span className="flex items-center gap-2">
              🎯 {t.heroCta}
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
            </span>
          </Button>

          <p className="mt-4 flex items-center justify-center gap-2 text-xs text-roleta-muted">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            {t.guarantee}
          </p>
          <p className="mt-2 text-[11px] text-roleta-muted/80 max-w-xl mx-auto">{t.responsible}</p>
        </div>
      </section>

      <RoletaOfertaVideo
        subtitleSrc="/subtitles/oferta-en.vtt"
        subtitleLabel={t.videoSubtitleLabel}
        subtitleLang="en"
        soundCtaLabel={t.videoSoundCta}
        mutedNoteLabel={t.videoMutedNote}
      />

      {/* HOW IT WORKS */}
      <section className="relative z-10 px-4 py-14 bg-black/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold font-['Orbitron'] text-center mb-10 text-roleta-foreground">
            {t.howTitle} <span className="text-roleta-red">{t.howTitleHighlight}</span>
          </h2>
          <div className="grid md:grid-cols-3 gap-6">
            {t.steps.map((item, i) => {
              const Icon = [Target, Play, CheckCircle2][i];
              return (
                <div key={item.step} className="text-center">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-roleta-red/15 border border-roleta-red/30 flex items-center justify-center">
                    <Icon className="w-8 h-8 text-roleta-red" />
                  </div>
                  <div className="text-xs font-bold text-roleta-red mb-1 font-['Orbitron']">
                    {t.stepLabel} {item.step}
                  </div>
                  <h3 className="font-bold text-roleta-foreground text-lg mb-1">{item.title}</h3>
                  <p className="text-sm text-roleta-muted">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* BENEFITS */}
      <section className="relative z-10 px-4 py-14">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold font-['Orbitron'] text-center mb-8 text-roleta-foreground">
            {t.whyTitle} <span className="text-roleta-red">{t.whyTitleHighlight}</span>
          </h2>
          <div className="grid md:grid-cols-2 gap-4">
            {t.benefits.map((item, i) => {
              const Icon = [Target, Zap, CheckCircle2, MessageCircle][i];
              return (
                <Card
                  key={item.title}
                  className="p-4 bg-black/50 border-roleta-red/20 flex items-start gap-4 hover:border-roleta-red/50 transition-colors"
                >
                  <div className="p-2.5 bg-roleta-red/15 rounded-lg shrink-0">
                    <Icon className="w-6 h-6 text-roleta-red" />
                  </div>
                  <div>
                    <h3 className="font-bold text-roleta-foreground">{item.title}</h3>
                    <p className="text-sm text-roleta-muted">{item.desc}</p>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* STRATEGIES */}
      <section className="relative z-10 px-4 py-14 bg-black/30">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold font-['Orbitron'] text-center mb-3 text-roleta-foreground">
            {t.strategiesTitle} <span className="text-roleta-red">{t.strategiesTitleHighlight}</span>
          </h2>
          <p className="text-center text-roleta-muted mb-10">{t.strategiesSubtitle}</p>
          <div className="grid sm:grid-cols-2 gap-4">
            {t.strategies.map((s) => (
              <Card
                key={s.title}
                className="p-5 bg-black/50 border-roleta-red/20 hover:border-roleta-red/60 transition-colors relative overflow-hidden"
              >
                <span className="absolute top-3 right-3 text-[10px] font-black text-roleta-red bg-roleta-red/10 border border-roleta-red/30 rounded-full px-2.5 py-0.5 tracking-widest">
                  {s.tag}
                </span>
                <h3 className="font-bold text-roleta-foreground text-lg mb-1.5 pr-24 font-['Orbitron']">
                  {s.title}
                </h3>
                <p className="text-sm text-roleta-muted leading-relaxed">{s.desc}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* TABLES */}
      <section className="relative z-10 px-4 py-14">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl md:text-3xl font-bold font-['Orbitron'] mb-3 text-roleta-foreground">
            {t.tablesTitle} <span className="text-roleta-red">{t.tablesTitleHighlight}</span>
          </h2>
          <p className="text-roleta-muted mb-8">{t.tablesSubtitle}</p>
          <div className="flex flex-wrap justify-center gap-3">
            {t.tables.map((r) => (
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

      {/* PLANS */}
      <section className="relative z-10 px-4 py-16 bg-black/30" id="plans">
        <div className="max-w-5xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold font-['Orbitron'] text-center mb-3 text-roleta-foreground">
            {t.plansTitle} <span className="text-roleta-red">{t.plansTitleHighlight}</span>
          </h2>
          <p className="text-center text-roleta-muted mb-10">{t.plansSubtitle}</p>

          <div className="grid md:grid-cols-3 gap-5 items-start">
            {planCards.map(({ key, copy, highlight, icon: Icon }) => {
              const base = BASE_PRICES[key];
              return (
                <Card
                  key={key}
                  className={`relative p-6 bg-black/60 flex flex-col ${
                    highlight
                      ? "border-2 border-roleta-red shadow-2xl shadow-roleta-red/20 md:-mt-3"
                      : "border border-roleta-red/25"
                  }`}
                >
                  {highlight && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 whitespace-nowrap text-[11px] font-black bg-roleta-red text-white rounded-full px-3 py-1">
                      {t.mostPopular}
                    </span>
                  )}

                  <div className="flex items-center gap-2 mb-1">
                    <Icon className="w-5 h-5 text-roleta-red" />
                    <h3 className="font-black font-['Orbitron'] text-roleta-foreground tracking-wide">
                      {copy.name}
                    </h3>
                  </div>
                  <p className="text-xs text-roleta-muted mb-4">{copy.tagline}</p>

                  <p className="text-sm text-roleta-muted line-through">
                    {geo.format(base.old)}
                  </p>
                  <p className="text-3xl font-black text-roleta-foreground font-mono leading-none">
                    {geo.format(base.price)}
                  </p>
                  <p className="text-xs text-roleta-muted mt-1">{copy.period}</p>
                  <span className="mt-2 w-fit text-[11px] font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded-full px-2.5 py-0.5">
                    {copy.discount}
                  </span>

                  <ul className="mt-5 space-y-2 flex-1">
                    {copy.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm text-roleta-muted">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        {f}
                      </li>
                    ))}
                  </ul>

                  <Button
                    onClick={() => { void handleCheckout(key); }}
                    disabled={!!pendingPlan}
                    className={`mt-6 w-full font-black py-6 rounded-xl ${
                      highlight
                        ? "bg-roleta-red hover:bg-roleta-red/80 text-white"
                        : "bg-white/10 hover:bg-white/20 text-roleta-foreground border border-roleta-red/30"
                    }`}
                  >
                    {pendingPlan === PLAN_MAP[key] ? (
                      <span className="flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" /> {t.checkoutLoading}
                      </span>
                    ) : (
                      copy.cta
                    )}
                  </Button>
                </Card>
              );
            })}
          </div>

          <p className="text-center text-[11px] text-roleta-muted mt-6">{t.estimatedNote}</p>
          <p className="text-center text-[11px] text-roleta-muted/80 mt-2">{t.responsible}</p>
        </div>
      </section>

      {/* FAQ */}
      <section className="relative z-10 px-4 py-14">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-2xl md:text-3xl font-bold font-['Orbitron'] text-center mb-8 text-roleta-foreground">
            {t.faqTitle} <span className="text-roleta-red">{t.faqTitleHighlight}</span>
          </h2>
          <div className="space-y-3">
            {t.faq.map((item) => (
              <RoletaFaqItem key={item.q} question={item.q} answer={item.a} />
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="relative z-10 px-4 py-16 bg-black/30">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl md:text-4xl font-black font-['Orbitron'] mb-4 text-roleta-foreground">
            {t.finalTitle}{" "}
            <span className="text-roleta-red roleta-glow-text">{t.finalTitleHighlight}</span>
          </h2>
          <p className="text-lg text-roleta-muted max-w-xl mx-auto mb-8">{t.finalSubtitle}</p>
          <Button
            onClick={scrollToPlans}
            size="lg"
            className="text-xl px-12 py-8 bg-roleta-red hover:bg-roleta-red/80 text-white rounded-2xl font-black shadow-2xl shadow-roleta-red/30"
          >
            <span className="flex items-center gap-3">
              🎯 {t.finalCta}
              <ArrowRight className="w-6 h-6" />
            </span>
          </Button>
          <p className="mt-4 flex items-center justify-center gap-2 text-xs text-roleta-muted">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            {t.guarantee}
          </p>
          <p className="mt-2 text-[11px] text-roleta-muted/80 max-w-xl mx-auto">{t.responsible}</p>
        </div>
      </section>

      <SpaFooter variant="roleta" />
    </div>
  );
};

export default RoletaLandingGlobal;
