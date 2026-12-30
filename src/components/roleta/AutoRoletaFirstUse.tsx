import { ArrowRight, BrainCircuit, CheckCircle2, Power, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function AutoRoletaFirstUse({ onManagement, onStrategies }: { onManagement: () => void; onStrategies: () => void }) {
  const steps = [
    { icon: Settings2, title: 'Revise a gestão', detail: 'Confira ficha, limites e exposição antes de qualquer operação.', action: 'Abrir gestão', onClick: onManagement },
    { icon: BrainCircuit, title: 'Prepare uma estratégia', detail: 'Crie uma estratégia própria ou use o gerador para criar modelos.', action: 'Abrir estratégias', onClick: onStrategies },
    { icon: Power, title: 'Ligue o Demo quando estiver pronto', detail: 'O Bot só inicia quando você comandar e houver estratégia pronta.' },
  ];
  return <section className="border-y border-border bg-card/35 px-4 py-5 sm:px-5" aria-labelledby="first-use-title">
    <div className="flex items-start gap-3"><CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><div><h2 id="first-use-title" className="font-display text-lg font-semibold">Prepare seu primeiro teste</h2><p className="mt-1 text-sm text-muted-foreground">Nada será criado, salvo ou ligado sem sua confirmação.</p></div></div>
    <ol className="mt-5 grid gap-px overflow-hidden border border-border bg-border lg:grid-cols-3">
      {steps.map((step, index) => <li key={step.title} className="flex min-h-40 flex-col bg-card p-4"><div className="flex items-center gap-2"><span className="font-mono text-xs font-bold text-primary">0{index + 1}</span><step.icon className="h-4 w-4 text-muted-foreground" /></div><h3 className="mt-4 text-sm font-semibold">{step.title}</h3><p className="mt-2 flex-1 text-xs leading-5 text-muted-foreground">{step.detail}</p>{step.onClick && <Button type="button" variant="ghost" size="sm" className="mt-3 justify-start px-0 text-primary" onClick={step.onClick}>{step.action}<ArrowRight /></Button>}</li>)}
    </ol>
  </section>;
}