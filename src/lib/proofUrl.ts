import { supabase } from '@/integrations/supabase/client';

const BUCKETS = ['deposit-proofs', 'roleta-proofs'] as const;

/**
 * Comprovantes ficam em buckets privados. Aceita tanto o valor legado
 * (URL pública salva no banco) quanto um caminho relativo, e devolve
 * uma URL assinada de curta duração — só funciona para admins logados.
 */
export async function getProofUrl(value: string | null | undefined): Promise<string | null> {
  if (!value) return null;

  let bucket: string | null = null;
  let path: string | null = null;

  for (const b of BUCKETS) {
    const marker = `/object/public/${b}/`;
    const idx = value.indexOf(marker);
    if (idx !== -1) {
      bucket = b;
      path = decodeURIComponent(value.slice(idx + marker.length));
      break;
    }
    if (value.startsWith(`${b}/`)) {
      bucket = b;
      path = value.slice(b.length + 1);
      break;
    }
  }

  if (!bucket || !path) return value;

  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 120);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

export async function openProof(value: string | null | undefined): Promise<boolean> {
  const url = await getProofUrl(value);
  if (!url) return false;
  window.open(url, '_blank', 'noopener,noreferrer');
  return true;
}
