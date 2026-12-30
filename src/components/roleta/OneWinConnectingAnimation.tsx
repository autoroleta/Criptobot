import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';

const STEPS = [
  'Abrindo conexão segura com a corretora',
  'Verificando seu login',
  'Confirmando seu saldo',
  'Preparando seu acesso ao OperAI',
];

const TIPS = [
  'Isso pode levar até 1 minuto. Está tudo certo!',
  'Sua senha vai direto e protegida, não é salva.',
  'Não feche esta janela, estamos quase lá.',
];

export default function OneWinConnectingAnimation({ done = false }: { done?: boolean }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (done) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [done]);
  // Visual pacing only; the bar reaches 100% only once the server confirms.
  const active = done ? STEPS.length : Math.min(STEPS.length - 1, Math.floor(elapsed / 6));
  const progress = done ? 100 : Math.min(95, 8 + elapsed * 2.2);
  const tip = done ? 'Conexão confirmada!' : TIPS[Math.floor(elapsed / 5) % TIPS.length];

  return (
    <div className="space-y-4 rounded-lg border border-primary/40 bg-primary/5 p-4 animate-fade-in" role="status" aria-live="polite">
      <div className="flex items-center justify-center py-2">
        <div className="relative h-16 w-16">
          <span className="absolute inset-0 rounded-full border-2 border-primary/20" />
          <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-primary" />
          <span className="absolute inset-2 animate-ping rounded-full bg-primary/20" />
          <span className="absolute inset-0 flex items-center justify-center font-mono text-xs text-primary">{elapsed}s</span>
        </div>
      </div>
      <ul className="space-y-2">
        {STEPS.map((s, i) => (
          <li key={s} className={`flex items-center gap-2 text-sm transition-opacity ${i > active ? 'opacity-40' : 'opacity-100'}`}>
            {i < active ? <Check className="h-4 w-4 text-primary" /> : i === active ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <span className="h-4 w-4 rounded-full border border-muted-foreground/40" />}
            <span className={i === active ? 'text-primary' : 'text-foreground'}>{s}</span>
          </li>
        ))}
      </ul>
      <div className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full bg-primary shadow-[0_0_8px_hsl(var(--primary))] transition-all duration-1000" style={{ width: `${progress}%` }} />
      </div>
      <p key={tip} className="text-center text-xs text-muted-foreground animate-fade-in">{tip}</p>
    </div>
  );
}
