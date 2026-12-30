import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ShieldCheck, ExternalLink, Loader2, Smartphone } from 'lucide-react';
import { useIsMobile } from '@/hooks/use-mobile';
import { useRoletaT } from '@/i18n/RoletaI18nContext';

interface Props {
  open: boolean;
  onClose: () => void;
  url: string;
  planLabel: string;
  price: number;
  suffix: string;
}

/** Opens a centered popup (same pattern used for external links that block iframes). */
function openCenteredPopup(url: string) {
  const w = 420;
  const h = 750;
  const left = Math.max(0, window.screenX + (window.outerWidth - w) / 2);
  const top = Math.max(0, window.screenY + (window.outerHeight - h) / 2);
  const win = window.open(url, '_blank', `width=${w},height=${h},left=${left},top=${top}`);
  if (!win) window.location.href = url;
}

/**
 * Checkout Cakto.
 * Mobile: navega direto para o checkout (iframe/popup falham em muitos apps
 * e navegadores mobile, o que travava a compra).
 * Desktop: iframe em portal no topo de tudo, com fallback para popup.
 */
export function CaktoCheckoutModal({ open, onClose, url, planLabel, price, suffix }: Props) {
  const t = useRoletaT();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const isMobile = useIsMobile();
  const [blocked, setBlocked] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Mobile: redireciona imediatamente — nada pode ficar preso atrás de modais.
  useEffect(() => {
    if (open && isMobile && url) {
      window.location.href = url;
    }
  }, [open, isMobile, url]);

  useEffect(() => {
    if (!open) return;
    setBlocked(false);
    setLoaded(false);
    // Garante que nenhum modal Radix deixe a página sem cliques
    document.body.style.pointerEvents = 'auto';
    document.body.removeAttribute('aria-hidden');
    document.body.removeAttribute('inert');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, url, onClose]);

  // Se o checkout não renderizar (X-Frame-Options), abre popup automaticamente.
  useEffect(() => {
    if (!open || isMobile) return;
    const t = setTimeout(() => {
      if (!loaded) {
        setBlocked(true);
        openCenteredPopup(url);
      }
    }, 4000);
    return () => clearTimeout(t);
  }, [open, isMobile, loaded, url]);

  if (!open) return null;

  if (isMobile) {
    return createPortal(
      <div className="fixed inset-0 z-[9999] bg-[#0a0a12] flex flex-col items-center justify-center gap-4 px-6 text-center">
        <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
        <p className="text-sm text-gray-200 font-bold">{t('Abrindo pagamento seguro...')}</p>
        <button
          onClick={() => { window.location.href = url; }}
          className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm flex items-center gap-2"
        >
          <ExternalLink className="w-4 h-4" /> {t('Abrir pagamento')}
        </button>
        <button onClick={onClose} className="text-xs text-gray-500 hover:text-gray-300">
          {t('Voltar')}
        </button>
      </div>,
      document.body
    );
  }

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex min-w-0 flex-col overflow-y-auto bg-black/80 backdrop-blur-sm" style={{ pointerEvents: 'auto' }}>
      {/* Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#0a0a12] border-b border-green-500/30 shrink-0">
        <div className="min-w-0">
          <p className="text-sm font-bold text-white truncate">
            {t('Plano')} {t(planLabel)} — <span className="text-amber-400">R$ {price.toFixed(2)}</span>
            <span className="text-[10px] text-gray-400 ml-1">{suffix === 'único' ? t('único') : suffix}</span>
          </p>
          <p className="text-[10px] text-gray-400 flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-green-400" /> {t('Pagamento seguro via Cakto')}
          </p>
          <p className="text-[10px] text-amber-300/90 flex items-center gap-1">
            <Smartphone className="w-3 h-3 shrink-0" /> {t('Use seu melhor número de telefone para liberar a licença')}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => openCenteredPopup(url)}
            className="text-[10px] text-amber-300 hover:text-amber-200 flex items-center gap-1 px-2 py-1 rounded border border-amber-500/40"
          >
            <ExternalLink className="w-3 h-3" /> {t('Não abriu?')}
          </button>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-gray-800 hover:bg-gray-700 flex items-center justify-center text-gray-300"
            aria-label={t('Fechar')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Checkout body */}
      <div className="relative flex-1 bg-white">
        {!loaded && !blocked && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a12]">
            <Loader2 className="w-8 h-8 text-amber-400 animate-spin" />
          </div>
        )}
        {blocked ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#0a0a12] text-center px-6">
            <p className="text-sm text-gray-200 font-bold">{t('O pagamento abriu em uma janela separada')}</p>
            <p className="text-xs text-gray-400">
              {t('Este checkout não pode ser exibido dentro do sistema. Abrimos a página segura da Cakto em uma janela centralizada para você concluir o pagamento.')}
            </p>
            <button
              onClick={() => openCenteredPopup(url)}
              className="px-5 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm flex items-center gap-2"
            >
              <ExternalLink className="w-4 h-4" /> {t('Abrir pagamento novamente')}
            </button>
            <button onClick={onClose} className="text-xs text-gray-500 hover:text-gray-300">
              {t('Fechar')}
            </button>
          </div>
        ) : (
          <iframe
            ref={iframeRef}
            src={url}
            title={t('Pagamento Cakto')}
            className="w-full h-full border-0"
            onLoad={() => setLoaded(true)}
            onError={() => {
              setBlocked(true);
              openCenteredPopup(url);
            }}
            allow="payment; clipboard-write"
          />
        )}
      </div>
    </div>,
    document.body
  );
}
