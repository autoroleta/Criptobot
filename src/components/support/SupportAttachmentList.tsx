import { useEffect, useState } from 'react';
import { FileText, Download } from 'lucide-react';
import { getSupportFileUrl, SupportAttachment } from '@/lib/supportAttachments';

interface Props {
  attachments: SupportAttachment[];
  compact?: boolean;
}

/** Renderiza anexos do suporte (imagem, vídeo ou PDF) com URL assinada. */
export function SupportAttachmentList({ attachments, compact }: Props) {
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    (async () => {
      const entries = await Promise.all(
        attachments.map(async (a) => [a.path, (await getSupportFileUrl(a.path)) ?? ''] as const),
      );
      if (active) setUrls(Object.fromEntries(entries));
    })();
    return () => {
      active = false;
    };
  }, [attachments]);

  if (attachments.length === 0) return null;

  return (
    <div className={`flex flex-col gap-2 ${compact ? 'mt-1.5' : 'mt-2'}`}>
      {attachments.map((a) => {
        const url = urls[a.path];
        if (a.type.startsWith('image/')) {
          return (
            <a key={a.path} href={url} target="_blank" rel="noopener noreferrer" className="block">
              {url ? (
                <img
                  src={url}
                  alt={a.name}
                  loading="lazy"
                  className="max-h-56 w-auto max-w-full rounded-lg border border-border object-contain"
                />
              ) : (
                <div className="h-24 w-40 animate-pulse rounded-lg bg-muted" />
              )}
            </a>
          );
        }
        if (a.type.startsWith('video/')) {
          return url ? (
            <video key={a.path} src={url} controls className="max-h-56 w-full max-w-full rounded-lg border border-border" />
          ) : (
            <div key={a.path} className="h-24 w-40 animate-pulse rounded-lg bg-muted" />
          );
        }
        if (a.type.startsWith('audio/')) {
          return url ? <audio key={a.path} src={url} controls preload="metadata" className="w-full max-w-full" aria-label={a.name} /> : <div key={a.path} className="h-10 w-40 animate-pulse rounded-lg bg-muted" />;
        }
        return (
          <a
            key={a.path}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-border bg-background/60 px-3 py-2 text-xs font-medium hover:bg-muted"
          >
            <FileText className="h-4 w-4 flex-shrink-0" />
            <span className="truncate max-w-[180px]">{a.name}</span>
            <Download className="h-3.5 w-3.5 opacity-60" />
          </a>
        );
      })}
    </div>
  );
}

export default SupportAttachmentList;
