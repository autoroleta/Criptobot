import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { applyLiveEvent, expireCrashed, splitSse, type LiveState } from '@/lib/crashLive';

export type LiveStatus = 'connecting' | 'live' | 'offline';

/** Multiplicador ao vivo dos 4 jogos via função `crash-live`. Reconecta sozinho. Só visual. */
export function useCrashLive() {
  const [state, setState] = useState<LiveState>({});
  const [status, setStatus] = useState<LiveStatus>('connecting');

  useEffect(() => {
    let alive = true;
    let ctrl: AbortController | null = null;
    let retry = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const connect = async () => {
      if (!alive) return;
      ctrl = new AbortController();
      try {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        if (!token) throw new Error('sem sessão');
        const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/crash-live`, {
          headers: { Authorization: `Bearer ${token}`, apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, Accept: 'text/event-stream' },
          signal: ctrl.signal,
        });
        if (!res.ok || !res.body) throw new Error(`status ${res.status}`);
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = '';
        while (alive) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          const { events, rest } = splitSse(buf);
          buf = rest;
          if (!events.length) continue;
          retry = 0;
          setStatus('live');
          const now = Date.now();
          const parsed = events.map((t) => { try { return JSON.parse(t); } catch { return null; } });
          setState((s) => parsed.reduce((acc, ev) => applyLiveEvent(acc, ev, now), s));
        }
      } catch {
        if (!alive) return;
        setStatus('offline');
      }
      if (!alive) return;
      // Fim normal da janela: reconecta logo; erro: espera crescente até 10s.
      const wait = retry === 0 ? 300 : Math.min(10_000, 1000 * 2 ** (retry - 1));
      retry++;
      timer = setTimeout(connect, wait);
    };

    connect();
    const tick = setInterval(() => setState((s) => expireCrashed(s, Date.now())), 250);
    return () => { alive = false; ctrl?.abort(); if (timer) clearTimeout(timer); clearInterval(tick); };
  }, []);

  return { live: state, status };
}
