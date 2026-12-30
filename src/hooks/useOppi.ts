import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

// Decide se o apresentador Oppi deve aparecer para o usuário atual.
// Duas chaves independentes, as duas na mão do Roberto:
//  1) oppi_accounts  -> a conta está liberada (allowlist)
//  2) oppi_control   -> a chave ao vivo está ligada (e, opcionalmente, mirada numa conta)
// Oppi aparece SE (liberado) E (chave ligada) E (alvo nulo OU alvo == eu).
// A chave é escutada por realtime: ligar/desligar reflete na hora, sem deploy.

export type OppiState = {
  visible: boolean;
  headline: string | null;
  ready: boolean; // já resolveu a 1ª checagem
};

export function useOppi(): OppiState {
  const [entitled, setEntitled] = useState(false);
  const [live, setLive] = useState(false);
  const [target, setTarget] = useState<string | null>(null);
  const [headline, setHeadline] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const uidRef = useRef<string | null>(null);

  useEffect(() => {
    let alive = true;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    (async () => {
      const uid = (await supabase.auth.getUser()).data.user?.id ?? null;
      if (!alive) return;
      uidRef.current = uid;

      // tabelas novas ainda não estão nos tipos gerados do Supabase
      const sb = supabase as unknown as {
        from: (t: string) => any;
      };

      // 1) liberação da conta
      if (uid) {
        const acc = await sb
          .from("oppi_accounts")
          .select("enabled")
          .eq("user_id", uid)
          .eq("enabled", true)
          .maybeSingle();
        if (!alive) return;
        setEntitled(!!acc.data);
      }

      // 2) estado atual da chave + assinatura realtime
      const ctl = await sb.from("oppi_control").select("live,target_user_id,headline").eq("id", 1).maybeSingle();
      if (!alive) return;
      if (ctl.data) {
        setLive(!!ctl.data.live);
        setTarget((ctl.data.target_user_id as string | null) ?? null);
        setHeadline((ctl.data.headline as string | null) ?? null);
      }
      setReady(true);

      channel = supabase
        .channel("oppi-control")
        .on("postgres_changes", { event: "*", schema: "public", table: "oppi_control", filter: "id=eq.1" }, (payload) => {
          const row = (payload.new ?? {}) as { live?: boolean; target_user_id?: string | null; headline?: string | null };
          setLive(!!row.live);
          setTarget(row.target_user_id ?? null);
          setHeadline(row.headline ?? null);
        })
        .subscribe();
    })();

    return () => {
      alive = false;
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  const visible = entitled && live && (target === null || target === uidRef.current);
  return { visible, headline, ready };
}
