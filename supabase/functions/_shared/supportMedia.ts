export const WHATSAPP_MAX_BYTES = 10 * 1024 * 1024;
export const WHATSAPP_MAX_FILES = 5;
export type Attachment = { path: string; name: string; type: string; size: number };
export type MediaType = 'image' | 'video' | 'audio' | 'document';
export function mediaType(mime: string): MediaType | null {
  if (mime.startsWith('image/')) return 'image';
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  return mime === 'application/pdf' ? 'document' : null;
}
export const safeFileName = (name: string) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]/g, '_').slice(-100) || 'arquivo';
export function validateAttachments(raw: unknown, prefix: string): Attachment[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > WHATSAPP_MAX_FILES) throw new Error('Envie no máximo 5 anexos.');
  const seen = new Set<string>();
  return raw.map((value) => {
    if (!value || typeof value !== 'object') throw new Error('Anexo inválido.');
    const a = value as Record<string, unknown>;
    if (typeof a.path !== 'string' || !a.path.startsWith(`${prefix}/`) || a.path.includes('..') || !/^[a-zA-Z0-9/_-]+[a-zA-Z0-9._-]*$/.test(a.path) || seen.has(a.path)) throw new Error('O anexo não pertence a esta conversa.');
    if (typeof a.name !== 'string' || !a.name || a.name.length > 255 || typeof a.type !== 'string' || !mediaType(a.type) || typeof a.size !== 'number' || !Number.isInteger(a.size) || a.size <= 0 || a.size > WHATSAPP_MAX_BYTES) throw new Error('Anexo inválido: use imagem, vídeo, áudio ou PDF de até 10 MB.');
    seen.add(a.path);
    return { path: a.path, name: safeFileName(a.name), type: a.type, size: a.size };
  });
}