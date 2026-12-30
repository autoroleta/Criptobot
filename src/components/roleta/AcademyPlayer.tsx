import { useEffect, useState } from 'react';
import { signedVideo } from '@/lib/academy';
import { Button } from '@/components/ui/button';

export function AcademyPlayer({ path, title, poster, onEnded, autoPlay = false }: { path: string; title: string; poster?: string; onEnded?: () => void; autoPlay?: boolean }) {
  const [url, setUrl] = useState('');
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    setFailed(false); setUrl('');
    signedVideo(path).then(value => { if (current) setUrl(value); }).catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [path, attempt]);
  return <div className="grid aspect-video w-full place-items-center overflow-hidden rounded-xl bg-black text-white">
    {failed ? <div className="space-y-2 p-4 text-center text-sm"><p>Não foi possível reproduzir o vídeo.</p><Button type="button" variant="secondary" onClick={() => setAttempt(n => n + 1)}>Recarregar vídeo</Button></div>
      : url ? <video key={url} controls playsInline autoPlay={autoPlay} preload="metadata" aria-label={title} className="h-full w-full" poster={poster} src={url} onError={() => setFailed(true)} onEnded={onEnded} />
      : <span className="text-sm">Carregando vídeo…</span>}
  </div>;
}
