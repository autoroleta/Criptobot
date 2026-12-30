import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useOnewinIdVerified } from '@/hooks/useOnewinIdVerified';
import { newCommand, sendBaccaratCommand } from '@/lib/baccaratApi';
import { OneWinIdIntegrationModal } from './OneWinIdIntegrationModal';

/** AutoCrash/AutoBaccarat: sem ID 1win confirmado, desliga o módulo e bloqueia qualquer ação até verificar. */
export function OneWinIdGate({ children, module }: { children: ReactNode; module?: 'crash' | 'baccarat' }) {
  const verified = useOnewinIdVerified();
  const [open, setOpen] = useState(false);
  const stopped = useRef(false);
  useEffect(() => {
    if (verified !== false) return;
    setOpen(true);
    if (module === 'baccarat' && !stopped.current) {
      stopped.current = true;
      void sendBaccaratCommand(newCommand('enabled', { enabled: false })).catch(() => {});
    }
  }, [verified, module]);
  return <>
    {children}
    {verified === false && !open && <div className="fixed inset-0 z-40 cursor-pointer" aria-hidden="true"
      onClickCapture={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }} />}
    <OneWinIdIntegrationModal national open={open} onOpenChange={setOpen} onIntegrated={() => setOpen(false)} />
  </>;
}
