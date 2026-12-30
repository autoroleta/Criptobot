import { useCallback, useEffect, useRef } from 'react';
import { MessageCircle, Sparkles } from 'lucide-react';
import {
  captureCommunityAttribution,
  trackCommunityEvent,
  type CommunityCtaPosition,
} from '@/lib/communityAnalytics';
import { initMetaPixel } from '@/lib/metaPixel';
import './community.css';

const COMMUNITY_URL = 'https://chat.whatsapp.com/EUkeHPaherQ4TDCtXwrZtp?mode=gi_t';

function setMeta(selector: string, content: string) {
  const element = document.querySelector<HTMLMetaElement>(selector);
  if (element) element.content = content;
}

export default function Comunidade() {
  const trackedView = useRef(false);
  const redirecting = useRef(false);

  useEffect(() => {
    captureCommunityAttribution(window.location.search);
    if (!trackedView.current) {
      trackedView.current = true;
      void trackCommunityEvent('community_page_view');
    }

    const previous = {
      title: document.title,
      description: document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content,
      ogTitle: document.querySelector<HTMLMetaElement>('meta[property="og:title"]')?.content,
      ogDescription: document.querySelector<HTMLMetaElement>('meta[property="og:description"]')?.content,
      ogUrl: document.querySelector<HTMLMetaElement>('meta[property="og:url"]')?.content,
      canonical: document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href,
    };

    document.title = 'Comunidade IA Roleta | Acesso Gratuito';
    setMeta('meta[name="description"]', 'Entre gratuitamente na comunidade IA Roleta e acompanhe análises, backtests e testes de padrões da roleta.');
    setMeta('meta[property="og:title"]', 'Comunidade IA Roleta | Acesso Gratuito');
    setMeta('meta[property="og:description"]', 'Veja o que acontece quando uma IA analisa milhares de resultados da roleta. Acesso gratuito pelo WhatsApp.');
    setMeta('meta[property="og:url"]', 'https://iaroleta.com/comunidade');
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    canonical?.setAttribute('href', 'https://iaroleta.com/comunidade');

    return () => {
      document.title = previous.title;
      if (previous.description) setMeta('meta[name="description"]', previous.description);
      if (previous.ogTitle) setMeta('meta[property="og:title"]', previous.ogTitle);
      if (previous.ogDescription) setMeta('meta[property="og:description"]', previous.ogDescription);
      if (previous.ogUrl) setMeta('meta[property="og:url"]', previous.ogUrl);
      if (previous.canonical) canonical?.setAttribute('href', previous.canonical);
    };
  }, []);

  const openCommunity = useCallback(async (position: CommunityCtaPosition) => {
    // Block repeated clicks while a redirect is in progress (single Lead per click).
    if (redirecting.current) return;
    redirecting.current = true;

    const MAX_SLACK_MS = 350;

    try {
      const startedAt = Date.now();
      await Promise.allSettled([
        trackCommunityEvent('community_cta_click', position),
        trackCommunityEvent('community_whatsapp_click', position),
      ]);

      // Give the Lead request a short, capped window to leave the page — but
      // only when the Meta pixel is actually active. Blocked/unavailable
      // pixel (region gate, load failure) redirects immediately.
      const pixelReady = await Promise.race([
        initMetaPixel(),
        new Promise<false>((resolve) => setTimeout(() => resolve(false), MAX_SLACK_MS)),
      ]);
      if (pixelReady) {
        const remaining = MAX_SLACK_MS - (Date.now() - startedAt);
        if (remaining > 0) {
          await new Promise((resolve) => setTimeout(resolve, remaining));
        }
      }
    } catch {
      /* tracking failures must never block the redirect */
    }

    window.location.assign(COMMUNITY_URL);
  }, []);

  return (
    <main className="community-page roleta-theme">
      <div className="community-bg" aria-hidden="true">
        <span className="community-bg__num" style={{ top: '16%', left: '6%' }}>7</span>
        <span className="community-bg__num" style={{ top: '30%', right: '8%' }}>23</span>
        <span className="community-bg__num" style={{ bottom: '22%', left: '10%' }}>0</span>
        <span className="community-bg__num" style={{ bottom: '12%', right: '12%' }}>32</span>
        <span className="community-bg__ring" style={{ top: '-90px', right: '-90px' }} />
        <span className="community-bg__ring community-bg__ring--small" style={{ bottom: '-70px', left: '-70px' }} />
      </div>

      <header className="community-warning">
        <div className="community-warning__side">
          <span className="community-warning__age">18+</span>
          <span className="community-warning__text">
            Jogue com<br />responsabilidade
          </span>
        </div>
        <span className="community-warning__divider" aria-hidden="true" />
        <div className="community-warning__side community-warning__side--right">
          <span className="community-warning__text">
            Ministério da Fazenda adverte:<br />
            <strong>aposta não é investimento</strong>
          </span>
        </div>
      </header>

      <section className="community-main">
        <div className="community-card">
          <div className="community-card__badge">
            <Sparkles aria-hidden="true" />
            Comunidade gratuita
          </div>

          <h1>
            Comunidade<br />
            <strong>IA Roleta</strong>
          </h1>

          <span className="community-card__divider" aria-hidden="true" />

          <p className="community-card__copy">
            Veja o que acontece quando uma IA analisa milhares de resultados da roleta.
          </p>

          <p className="community-card__benefits">Análises da IA • Backtests • Padrões</p>

          <button type="button" className="community-cta" onClick={() => void openCommunity('hero')}>
            <MessageCircle aria-hidden="true" />
            Entrar gratuitamente
          </button>

          <p className="community-card__sub">Gratuito • Acesso pelo WhatsApp</p>
          <p className="community-card__legal">Ao entrar na comunidade, você declara ter 18 anos ou mais.</p>
        </div>

        <footer className="community-notices">
          <p>🔞 Conteúdo destinado exclusivamente a maiores de 18 anos.</p>
          <p>⚠️ Apostas envolvem riscos. Resultados históricos e análises estatísticas não garantem resultados futuros.</p>
          <p>Jogue com responsabilidade.</p>
        </footer>
      </section>
    </main>
  );
}
