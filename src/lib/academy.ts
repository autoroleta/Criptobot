import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

export type Lesson = Database['public']['Tables']['academy_lessons']['Row'];
export const media = supabase.storage.from('operai-academy');
export async function listLessons(publishedOnly: boolean) {
  let q = supabase.from('academy_lessons').select('*');
  if (publishedOnly) q = q.eq('published', true);
  const { data, error } = await q.order('position').order('created_at').order('id');
  if (error) throw error;
  return data;
}

export function lessonDuration(seconds: number) {
  return seconds > 0 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : 'Vídeo';
}

export async function signedVideo(path: string) {
  const { data, error } = await media.createSignedUrl(path, 3600);
  if (error) throw error;
  return data.signedUrl;
}

const formats = { video: { 'video/mp4': 'mp4', 'video/webm': 'webm' }, cover: { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' } } as const;
export function checkMedia(file: File, kind: keyof typeof formats) {
  const ext = (formats[kind] as Record<string, string>)[file.type];
  if (!ext) throw new Error(kind === 'video' ? 'Escolha um vídeo MP4 ou WebM.' : 'Escolha uma capa JPG, PNG ou WebP.');
  const max = kind === 'video' ? 50 : 5;
  if (!file.size || file.size > max * 1024 * 1024) throw new Error(`O arquivo deve ter conteúdo e no máximo ${max} MB.`);
  return ext;
}

export async function uploadMedia(file: File, kind: keyof typeof formats, onProgress: (p: number) => void, signal: AbortSignal) {
  const path = `${kind}/${crypto.randomUUID()}.${checkMedia(file, kind)}`;
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error('Sua sessão expirou. Entre novamente.');
  return new Promise<string>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const abort = () => xhr.abort();
    if (signal.aborted) return reject(new Error('Envio cancelado.'));
    xhr.open('POST', `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/operai-academy/${path}`);
    xhr.setRequestHeader('Authorization', `Bearer ${data.session.access_token}`);
    xhr.setRequestHeader('apikey', import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY);
    xhr.setRequestHeader('Content-Type', file.type);
    xhr.upload.onprogress = e => { if (e.lengthComputable) onProgress(Math.round(e.loaded / e.total * 100)); };
    xhr.onload = () => xhr.status >= 200 && xhr.status < 300 ? resolve(path) : reject(new Error('O armazenamento recusou o envio. Confira o tamanho do arquivo e sua sessão.'));
    xhr.onerror = () => reject(new Error('O envio falhou. Verifique sua conexão e tente novamente.'));
    xhr.onabort = () => reject(new Error('Envio cancelado.'));
    xhr.onloadend = () => signal.removeEventListener('abort', abort);
    signal.addEventListener('abort', abort, { once: true });
    xhr.send(file);
  });
}
