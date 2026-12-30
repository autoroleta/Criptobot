import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

/**
 * Whether the given user has an active, non-expired PAID license
 * (row in roleta_licenses with status='active'). Trial/free access
 * does not count. Returns null while loading.
 */
export function useHasActiveLicense(userId: string | null) {
  const [licensed, setLicensed] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    if (!userId) {
      setLicensed(false);
      return;
    }
    setLicensed(null);
    void (async () => {
      try {
        const { data } = await supabase
          .from('roleta_licenses')
          .select('expires_at')
          .eq('auth_user_id', userId)
          .eq('status', 'active')
          .order('activated_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!active) return;
        const ok = !!data && (!data.expires_at || new Date(data.expires_at).getTime() > Date.now());
        setLicensed(ok);
      } catch (e) {
        console.error('license check failed', e);
        if (active) setLicensed(false);
      }
    })();
    return () => { active = false; };
  }, [userId]);

  return licensed;
}
