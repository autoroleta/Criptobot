// Utilitário interno e temporário: upload de video-aulas e capas (thumbnails) para o bucket
// operai-academy, e manutenção da linha correspondente em academy_lessons.
// Autenticação via verificação nativa de JWT do Supabase (ver supabase/config.toml:
// verify_jwt = true para esta função) — sem segredo próprio em código.
// Uso único (população inicial da Academy) — pode ser removido depois.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/iautobet.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ ok: false, error: 'method_not_allowed' }, 405);

  const url = new URL(req.url);
  const kind = url.searchParams.get('kind') ?? 'lesson'; // 'lesson' | 'cover'
  const position = Number(url.searchParams.get('position') ?? '0');
  const filename = url.searchParams.get('filename') ?? `lesson_${position}.${kind === 'cover' ? 'jpg' : 'mp4'}`;
  const contentType = kind === 'cover' ? 'image/jpeg' : 'video/mp4';

  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length === 0) return json({ ok: false, error: 'empty_body' }, 400);

  const path = `lessons/${filename}`;
  const { error: upErr } = await db.storage.from('operai-academy').upload(path, bytes, { contentType, upsert: true });
  if (upErr) return json({ ok: false, step: 'upload', error: upErr.message }, 500);

  const { data: pub } = db.storage.from('operai-academy').getPublicUrl(path);

  if (kind === 'cover') {
    const { error: updErr } = await db.from('academy_lessons').update({ cover_path: path }).eq('position', position);
    if (updErr) return json({ ok: false, step: 'update', error: updErr.message }, 500);
    return json({ ok: true, path, public_url: pub?.publicUrl });
  }

  const title = url.searchParams.get('title') ?? '';
  const summary = url.searchParams.get('summary') ?? '';
  const explanation = url.searchParams.get('explanation') ?? '';
  const duration = Math.round(Number(url.searchParams.get('duration') ?? '0'));

  const { error: insErr } = await db.from('academy_lessons').insert({
    title, summary, explanation,
    video_path: path,
    duration_seconds: duration,
    position,
    published: true,
  });
  if (insErr) return json({ ok: false, step: 'insert', error: insErr.message }, 500);

  return json({ ok: true, path, public_url: pub?.publicUrl });
});
