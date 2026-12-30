// Repassa o SSE de multiplicador ao vivo do gamedev-gateway (VPS) para o app.
// Só leitura e decorativo: não grava nada e não participa da execução de apostas.
// O token da VPS fica só no servidor; o app precisa estar logado.
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';

const MAX_STREAM_MS = 110_000; // o app reconecta sozinho ao fim de cada janela

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const json = (b: unknown, s: number) =>
    new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!jwt) return json({ error: 'unauthorized' }, 401);
  const auth = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false } });
  const { data: u, error: uErr } = await auth.auth.getUser(jwt);
  if (uErr || !u?.user) return json({ error: 'unauthorized' }, 401);

  const base = Deno.env.get('CRASH_LIVE_URL');
  const token = Deno.env.get('CRASH_LIVE_TOKEN');
  if (!base || !token) return json({ error: 'feed não configurado' }, 503);

  const ctrl = new AbortController();
  const stop = setTimeout(() => ctrl.abort(), MAX_STREAM_MS);
  // Se o feed da VPS não responder em 12s, desiste e deixa o app tentar de novo.
  const connectTimer = setTimeout(() => ctrl.abort(), 12_000);
  req.signal.addEventListener('abort', () => ctrl.abort());
  // Feed fora do ar não é erro do app: responde "sem conteúdo" e o app reconecta sozinho.
  const unavailable = () => new Response(null, { status: 204, headers: { ...corsHeaders, 'X-Feed-Status': 'unavailable' } });

  let upstream: Response;
  try {
    const url = new URL(base);
    url.searchParams.set('token', token);
    upstream = await fetch(url, {
      headers: { Accept: 'text/event-stream', 'User-Agent': 'Mozilla/5.0 (OperAI crash-live)' },
      signal: ctrl.signal,
    });
    clearTimeout(connectTimer);
  } catch (e) {
    clearTimeout(stop); clearTimeout(connectTimer);
    if (!req.signal.aborted) console.warn('crash-live feed sem resposta', e instanceof Error ? e.name : String(e));
    return unavailable();
  }
  if (!upstream.ok || !upstream.body) {
    clearTimeout(stop);
    console.warn('crash-live feed status', upstream.status);
    try { await upstream.body?.cancel(); } catch { /* ignore */ }
    return unavailable();
  }

  const reader = upstream.body.getReader();
  const body = new ReadableStream<Uint8Array>({
    async pull(c) {
      try {
        const { value, done } = await reader.read();
        if (done) { clearTimeout(stop); c.close(); return; }
        c.enqueue(value);
      } catch {
        clearTimeout(stop);
        try { c.close(); } catch { /* já fechado */ }
      }
    },
    cancel() { clearTimeout(stop); ctrl.abort(); },
  });

  return new Response(body, {
    headers: { ...corsHeaders, 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' },
  });
});
