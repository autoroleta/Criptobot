import { useEffect, useState, type ComponentProps } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { MasanielloTab } from './MasanielloTab';
import { CrashGerenci } from '@/components/crash/CrashGerenci';

type Props = ComponentProps<typeof MasanielloTab>;

/** Roleta: escolhe Masaniello ou Gerenci.App (um plano global por modo). */
export function RoletaPlanPicker(props: Props) {
  const [tab, setTab] = useState<'masaniello' | 'gerenci'>('masaniello');
  useEffect(() => {
    void (async () => {
      const { data } = await supabase.from('iautobet_masaniello_global_plans').select('method,enabled').eq('user_id', props.userId).eq('mode', props.mode).maybeSingle();
      const d = data as { method?: string; enabled?: boolean } | null;
      if (d?.enabled && d.method === 'gerenci') setTab('gerenci');
    })();
  }, [props.userId, props.mode]);
  return <div className="mx-auto max-w-4xl space-y-3">
    <div className="flex gap-2">
      <Button size="sm" variant={tab === 'masaniello' ? 'default' : 'outline'} onClick={() => setTab('masaniello')}>Masaniello</Button>
      <Button size="sm" variant={tab === 'gerenci' ? 'default' : 'outline'} onClick={() => setTab('gerenci')}>Gerenci.App</Button>
    </div>
    <p className="text-[11px] text-muted-foreground">Só um gerenciamento roda por modo. Ativar um substitui o outro e desliga o sistema deste modo{props.mode === 'real' ? ' (aceite o novo termo ao ligar)' : ''}.</p>
    {tab === 'masaniello'
      ? <MasanielloTab key="m" {...props} />
      : <CrashGerenci key="g" variant="roleta" mode={props.mode} botOn={false} defaultPayout={2} card="rounded-xl bg-surface-muted/40 p-4" onChanged={props.onChanged} />}
  </div>;
}
