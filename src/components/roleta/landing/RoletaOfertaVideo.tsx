import { useEffect, useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import videoAsset from '@/assets/oferta-video.mp4.asset.json';

interface RoletaOfertaVideoProps {
  /** Caminho de um WebVTT a carregar como legenda padrão (ex.: /subtitles/oferta-en.vtt) */
  subtitleSrc?: string;
  /** Rótulo da faixa de legenda mostrado pelo player */
  subtitleLabel?: string;
  /** Idioma da legenda (BCP-47) */
  subtitleLang?: string;
  /** Textos do botão de áudio, traduzidos pela página que usa o componente */
  soundCtaLabel?: string;
  mutedNoteLabel?: string;
}

/**
 * Vídeo de vendas da página de oferta.
 * Tenta autoplay com som; se o navegador bloquear (política de autoplay),
 * inicia mudo e mostra botão para ativar o áudio.
 * Sem props, comporta-se exatamente como antes (uso brasileiro, sem legenda).
 */
export function RoletaOfertaVideo({
  subtitleSrc,
  subtitleLabel = 'English',
  subtitleLang = 'en',
  soundCtaLabel = 'TOQUE PARA ATIVAR O SOM',
  mutedNoteLabel = 'O vídeo está sem som — toque no botão acima para ouvir',
}: RoletaOfertaVideoProps = {}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    // Tenta autoplay com áudio
    video.muted = false;
    const tryWithSound = video.play();
    if (tryWithSound) {
      tryWithSound.catch(() => {
        // Navegador bloqueou som: toca mudo
        video.muted = true;
        setMuted(true);
        video.play().catch(() => {});
      });
    }
  }, []);

  // Ativa a legenda por padrão quando houver faixa
  useEffect(() => {
    if (!subtitleSrc) return;
    const video = videoRef.current;
    if (!video) return;
    const enable = () => {
      const tracks = video.textTracks;
      for (let i = 0; i < tracks.length; i += 1) {
        if (tracks[i].kind === 'subtitles') tracks[i].mode = 'showing';
      }
    };
    enable();
    const timer = window.setTimeout(enable, 400);
    return () => window.clearTimeout(timer);
  }, [subtitleSrc]);

  const enableSound = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = false;
    video.volume = 1;
    setMuted(false);
    video.play().catch(() => {});
  };

  return (
    <section className="relative z-10 px-4 pt-10 pb-2">
      <div className="max-w-3xl mx-auto">
        <div className="relative rounded-2xl overflow-hidden border border-roleta-red/40 shadow-2xl shadow-roleta-red/20 bg-black">
          <video
            ref={videoRef}
            src={videoAsset.url}
            autoPlay
            loop
            playsInline
            controls
            preload="auto"
            className="w-full h-auto max-h-[70vh] object-contain bg-black"
          >
            {subtitleSrc && (
              <track
                kind="subtitles"
                src={subtitleSrc}
                srcLang={subtitleLang}
                label={subtitleLabel}
                default
              />
            )}
          </video>
          {muted && (
            <button
              onClick={enableSound}
              className="absolute inset-x-0 bottom-14 mx-auto w-fit flex items-center gap-2 px-5 py-3 rounded-full bg-roleta-red text-white font-bold text-sm shadow-lg shadow-roleta-red/40 animate-pulse hover:scale-105 transition-transform"
            >
              <Volume2 className="w-5 h-5" />
              {soundCtaLabel}
            </button>
          )}
        </div>
        {muted && (
          <p className="flex items-center justify-center gap-1.5 mt-3 text-xs text-muted-foreground">
            <VolumeX className="w-3.5 h-3.5" />
            {mutedNoteLabel}
          </p>
        )}
      </div>
    </section>
  );
}
