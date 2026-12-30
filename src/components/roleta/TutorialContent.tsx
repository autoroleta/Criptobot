import { useMemo, useState } from 'react';
import { ListOrdered, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet';
import { TutorialNavigation, TutorialProgress, TutorialSearch, TutorialStepItem } from './tutorial/TutorialParts';
import { TUTORIAL_STEPS, type TutorialActions } from './tutorial/tutorialSteps';

const pad = (n: number) => String(n + 1).padStart(2, '0');

function TutorialSidebar({ search, onSearch, current, done, onSelect }: { search: string; onSearch: (v: string) => void; current: number; done: Set<string>; onSelect: (i: number) => void }) {
  const q = search.trim().toLowerCase();
  const items = TUTORIAL_STEPS.map((s, i) => ({ s, i })).filter(({ s }) => !q || `${s.title} ${s.description} ${s.keywords}`.toLowerCase().includes(q));
  return <div className="flex h-full flex-col gap-3">
    <TutorialSearch value={search} onChange={onSearch} />
    <nav aria-label="Etapas do tutorial" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
      {items.length === 0 && <p className="px-3 py-6 text-center text-sm text-muted-foreground">Nenhuma etapa encontrada.</p>}
      {items.map(({ s, i }) => <TutorialStepItem key={s.id} num={pad(i)} icon={s.icon} title={s.title} active={i === current} status={done.has(s.id) ? 'done' : i === current ? 'current' : 'todo'} onClick={() => onSelect(i)} />)}
    </nav>
  </div>;
}

export function TutorialContent({ onClose, actions = {} }: { onClose?: () => void; actions?: TutorialActions }) {
  const [current, setCurrent] = useState(0);
  const [done, setDone] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [drawer, setDrawer] = useState(false);
  const step = TUTORIAL_STEPS[current];
  const total = TUTORIAL_STEPS.length;
  const isLast = current === total - 1;
  const content = useMemo(() => step.render(actions), [step, actions]);

  const select = (i: number) => { setCurrent(i); setDrawer(false); };
  const next = () => { setDone((d) => new Set(d).add(step.id)); setCurrent((c) => Math.min(total - 1, c + 1)); };
  const toggleDone = () => setDone((d) => { const n = new Set(d); if (n.has(step.id)) n.delete(step.id); else n.add(step.id); return n; });

  return <div className="flex h-full min-h-0 flex-col bg-background font-sans text-foreground">
    <header className="flex shrink-0 flex-col gap-4 px-5 pb-4 pt-5 sm:flex-row sm:items-start sm:justify-between sm:px-8 sm:pt-7">
      <div className="pr-10 sm:pr-0">
        <h2 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Tutorial OperAI</h2>
        <p className="mt-1 text-sm text-muted-foreground">Aprenda a configurar e utilizar o OperAI passo a passo.</p>
      </div>
      <div className="flex items-start gap-4"><TutorialProgress done={done.size} total={total} /></div>
      {onClose && <Button variant="ghost" size="icon" className="absolute right-3 top-3 sm:right-4 sm:top-4" onClick={onClose} aria-label="Fechar tutorial"><X /></Button>}
    </header>

    <div className="shrink-0 px-5 pb-3 md:hidden">
      <Button variant="outline" className="w-full justify-between border-border/60" onClick={() => setDrawer(true)}><span className="flex items-center gap-2"><ListOrdered />Etapas</span><span className="truncate text-muted-foreground">{pad(current)} · {step.title}</span></Button>
    </div>

    <div className="flex min-h-0 flex-1 gap-6 px-3 pb-3 sm:px-6 sm:pb-6">
      <aside className="hidden w-60 shrink-0 md:block lg:w-72"><TutorialSidebar search={search} onSearch={setSearch} current={current} done={done} onSelect={select} /></aside>
      <main className="flex min-h-0 flex-1 flex-col rounded-2xl bg-card/40">
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Etapa {pad(current)} de {total}</p>
          <h3 className="mt-2 text-2xl font-semibold tracking-tight">{step.title}</h3>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-muted-foreground">{step.description}</p>
          <div className="mt-6 max-w-3xl space-y-5">{content}</div>
        </div>
        <div className="shrink-0 px-4 py-4 sm:px-8">
          <TutorialNavigation isFirst={current === 0} isLast={isLast} done={done.has(step.id)} onPrev={() => setCurrent((c) => Math.max(0, c - 1))} onNext={next} onToggleDone={toggleDone} nextLabel="Próxima etapa" />
        </div>
      </main>
    </div>

    <Sheet open={drawer} onOpenChange={setDrawer}>
      <SheetContent side="left" className="roleta-theme flex w-[88vw] max-w-sm flex-col border-border/40 bg-background p-4 pt-12 text-foreground">
        <SheetTitle className="sr-only">Etapas do tutorial</SheetTitle>
        <TutorialSidebar search={search} onSearch={setSearch} current={current} done={done} onSelect={select} />
      </SheetContent>
    </Sheet>
  </div>;
}
