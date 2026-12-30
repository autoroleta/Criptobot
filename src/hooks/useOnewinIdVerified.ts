import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

const listeners = new Set<() => void>();
let cache: { userId: string; verified: boolean } | null = null;

/** Marca na hora (após integrar o ID) para todas as telas abertas. */
export function markOnewinIdVerified(userId: string) {
  cache = { userId, verified: true };
  listeners.forEach((fn) => fn());
}

/** true quando o ID 1win do usuário já foi confirmado na nossa base. null enquanto carrega. */
export function useOnewinIdVerified(): boolean | null {
  const [state, setState] = useState<boolean | null>(cache?.verified ?? null);
  useEffect(() => {
    let alive = true;
    const sync = () => { if (alive && cache) setState(cache.verified); };
    listeners.add(sync);
    void supabase.auth.getUser().then(async ({ data }) => {
      const uid = data.user?.id;
      if (!uid) { if (alive) setState(false); return; }
      if (cache?.userId === uid) { sync(); return; }
      const { data: row } = await supabase.from('operai_1win_id_integrations').select('user_id').eq('user_id', uid).maybeSingle();
      cache = { userId: uid, verified: !!row };
      sync();
    });
    return () => { alive = false; listeners.delete(sync); };
  }, []);
  return state;
}
