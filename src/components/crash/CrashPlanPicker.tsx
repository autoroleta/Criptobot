import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { CrashMasaniello } from './CrashMasaniello';
import { CrashGerenci } from './CrashGerenci';

const db = supabase as unknown as { from: (t: string) => any };
type Props = { mode: 'demo' | 'real'; botOn: boolean; defaultPayout: number; card: string };

/** Escolhe o método de gerenciamento do plano: Masaniello ou Gerenci.App (um por modo). */
export function CrashPlanPicker(props: Props) {
  const [tab, setTab] = useState<'masaniello' | 'gerenci'>('masaniello');
  useEffect(() => {
    (async () => {
      const uid = (await supabase.auth.getUser()).data.user?.id ?? '';
      const { data } = await db.from('iautobet_crash_masaniello').select('method,enabled').eq('user_id', uid).eq('mode', props.mode).maybeSingle();
      if (data?.enabled && data.method === 'gerenci') setTab('gerenci');
    })();
  }, [props.mode]);
  return <div className="space-y-3">
    <div className="flex gap-2">
      <Button size="sm" variant={tab === 'masaniello' ? 'default' : 'outline'} onClick={() => setTab('masaniello')}>Masaniello</Button>
      <Button size="sm" variant={tab === 'gerenci' ? 'default' : 'outline'} onClick={() => setTab('gerenci')}>Gerenci.App</Button>
    </div>
    <p className="text-[11px] text-muted-foreground">Só um gerenciamento roda por modo. Ativar um substitui o outro.</p>
    {tab === 'masaniello' ? <CrashMasaniello key="m" {...props} /> : <CrashGerenci key="g" {...props} />}
  </div>;
}
