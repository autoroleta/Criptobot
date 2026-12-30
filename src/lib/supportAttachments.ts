import { supabase } from '@/integrations/supabase/client';

/**
 * Anexos do chat de suporte (imagens, vídeos e PDFs).
 * Módulo isolado — usado pelo widget do cliente e pela caixa de entrada admin.
 */

export const SUPPORT_BUCKET = 'support-uploads';

export const SUPPORT_ACCEPT = 'image/*,video/*,application/pdf';

export const SUPPORT_MAX_BYTES = 50 * 1024 * 1024;
export const WHATSAPP_SUPPORT_ACCEPT = `${SUPPORT_ACCEPT},audio/*`;
export const WHATSAPP_SUPPORT_MAX_BYTES = 10 * 1024 * 1024;

export interface SupportAttachment {
  path: string;
  name: string;
  type: string;
  size: number;
}

const isAllowed = (file: File) =>
  file.type.startsWith('image/') || file.type.startsWith('video/') || file.type === 'application/pdf';

const safeName = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(-60);

/**
 * Envia arquivos para o bucket privado.
 * `folderUserId` é o dono do ticket — o admin também grava nessa pasta
 * para que o cliente consiga visualizar o anexo da equipe.
 */
export async function uploadSupportFiles(
  files: File[],
  folderUserId: string,
  options: { maxBytes?: number; allowAudio?: boolean; onProgress?: (completed: number, total: number) => void } = {},
): Promise<{ attachments: SupportAttachment[]; errors: string[] }> {
  const attachments: SupportAttachment[] = [];
  const errors: string[] = [];

  for (const file of files) {
    if (!isAllowed(file) && !(options.allowAudio && file.type.startsWith('audio/'))) {
      errors.push(`${file.name}: formato não suportado (envie imagem, vídeo ou PDF).`);
      continue;
    }
    if (file.size > (options.maxBytes ?? SUPPORT_MAX_BYTES)) {
      errors.push(`${file.name}: arquivo acima de ${(options.maxBytes ?? SUPPORT_MAX_BYTES) / 1024 / 1024} MB.`);
      continue;
    }
    const path = `${folderUserId}/${crypto.randomUUID()}-${safeName(file.name)}`;
    const { error } = await supabase.storage.from(SUPPORT_BUCKET).upload(path, file, {
      contentType: file.type || 'application/octet-stream',
      upsert: false,
    });
    if (error) {
      errors.push(`${file.name}: falha no envio.`);
      continue;
    }
    attachments.push({ path, name: file.name, type: file.type, size: file.size });
    options.onProgress?.(attachments.length, files.length);
  }

  return { attachments, errors };
}

const urlCache = new Map<string, { url: string; expires: number }>();

/** URL assinada (1h) com cache simples em memória. */
export async function getSupportFileUrl(path: string): Promise<string | null> {
  const cached = urlCache.get(path);
  if (cached && cached.expires > Date.now()) return cached.url;
  const { data } = await supabase.storage.from(SUPPORT_BUCKET).createSignedUrl(path, 3600);
  if (!data?.signedUrl) return null;
  urlCache.set(path, { url: data.signedUrl, expires: Date.now() + 50 * 60 * 1000 });
  return data.signedUrl;
}

/** Extrai arquivos colados (Ctrl+V) de um evento de clipboard. */
export function filesFromClipboard(e: React.ClipboardEvent): File[] {
  const items = Array.from(e.clipboardData?.items ?? []);
  return items
    .filter((i) => i.kind === 'file')
    .map((i) => i.getAsFile())
    .filter((f): f is File => !!f && isAllowed(f));
}

export const parseAttachments = (value: unknown): SupportAttachment[] =>
  Array.isArray(value) ? (value as SupportAttachment[]).filter((a) => a && typeof a.path === 'string') : [];
