import { useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, BrainCircuit, Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { entryKindLabel, type EntryKind } from '@/components/roleta/EntryKindPicker';
import { friendlyTableName } from '@/lib/automatoFormat';
import { cn } from '@/lib/utils';

const STEPS = ['Roletas', 'Tipos de entrada', 'Revisar'] as const;

type Props = {
  mode: 'demo' | 'real';
  initialTables: string[];
  initialKinds: EntryKind[];
  renderTables: (value: string[], onChange: (value: string[]) => void) => ReactNode;
  renderKinds: (value: EntryKind[], onChange: (value: EntryKind[]) => void) => ReactNode;
  validTables: (value: string[]) => string[];
  onSave: (tables: string[], kinds: EntryKind[]) => Promise<boolean>;
  onClose: () => void;
  defaultKindsLabel: string;
};

export function LightAutomationDialog({ mode, initialTables, initialKinds, renderTables, renderKinds, validTables, onSave, onClose, defaultKindsLabel }: Props) {
  const [step, setStep] = useState(0);
  const [tables, setTables] = useState(initialTables);
  const [kinds, setKinds] = useState(initialKinds);
  const [saving, setSaving] = useState(false);
  const selectedTables = validTables(tables);
  const canContinue = selectedTables.length > 0;
  const save = async () => {
    if (!canContinue || saving) return;
    setSaving(true);
    try {
      if (await onSave(selectedTables, kinds)) onClose();
    } finally {
      setSaving(false);
    }
  };

  return <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose(); }}>
    <DialogContent className="roleta-theme flex h-[min(40rem,calc(100dvh_-_1rem))] w-[calc(100%_-_1rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-2xl p-0 text-foreground sm:rounded-2xl sm:p-0">
      <DialogHeader className="shrink-0 border-b border-border/60 p-5 pr-11 text-left sm:p-6 sm:pr-12">
        <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary"><BrainCircuit aria-hidden className="h-4 w-4" /> Modo {mode === 'demo' ? 'Demo' : 'Real'}</div>
        <DialogTitle className="font-display text-xl">Configurar IA</DialogTitle>
        <DialogDescription>Escolha em quais roletas a IA deve procurar padrões e quais tipos de entrada ela pode usar.</DialogDescription>
      </DialogHeader>
      <ol aria-label="Etapas da configuração" className="grid shrink-0 grid-cols-3 gap-1 border-b border-border/60 px-4 py-3 text-xs sm:gap-2 sm:px-6">
        {STEPS.map((label, i) => <li key={label} aria-current={step === i ? 'step' : undefined} className={cn('flex items-center gap-1.5', step === i ? 'font-semibold text-primary' : 'text-muted-foreground')}>
          <span className={cn('flex h-5 w-5 shrink-0 items-center justify-center rounded-full', step === i ? 'bg-primary text-primary-foreground' : 'bg-muted')}>{i < step ? <Check aria-hidden className="h-3 w-3" /> : i + 1}</span>{label}
        </li>)}
      </ol>
      <div key={step} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6">
        <h3 className="font-display text-lg font-semibold">{['Escolha as roletas', 'Escolha os tipos de entrada', 'Confira sua configuração'][step]}</h3>
        {step === 0 && <div className="mt-2"><p className="text-sm text-muted-foreground">Selecione pelo menos uma roleta disponível neste modo.</p>{renderTables(tables, setTables)}</div>}
        {step === 1 && <div className="mt-3">{renderKinds(kinds, setKinds)}</div>}
        {step === 2 && <>
          <dl className="mt-4 space-y-4 rounded-xl border border-border/60 bg-surface p-4 text-sm">
            <div><dt className="text-xs font-medium text-muted-foreground">Roletas ({selectedTables.length})</dt><dd className="mt-1 break-words">{selectedTables.map(friendlyTableName).join(', ') || 'Nenhuma disponível'}</dd></div>
            <div><dt className="text-xs font-medium text-muted-foreground">Tipos de entrada</dt><dd className="mt-1 break-words">{kinds.length ? kinds.map(entryKindLabel).join(', ') : defaultKindsLabel}</dd></div>
          </dl>
          <p className="mt-4 text-sm text-muted-foreground">Salvar não liga o sistema nem altera suas estratégias manuais.</p>
        </>}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border/60 bg-background px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-6">
        <Button type="button" variant="ghost" size="sm" disabled={saving} onClick={() => step === 0 ? onClose() : setStep(step - 1)}>{step > 0 && <ArrowLeft aria-hidden />} {step === 0 ? 'Cancelar' : 'Voltar'}</Button>
        {step < 2 ? <Button type="button" size="sm" disabled={step === 0 && !canContinue} onClick={() => setStep(step + 1)}>Continuar <ArrowRight aria-hidden /></Button> : <Button type="button" size="sm" disabled={!canContinue || saving} onClick={() => void save()}>{saving ? <Loader2 aria-hidden className="animate-spin" /> : <Check aria-hidden />} {saving ? 'Salvando…' : 'Salvar configuração'}</Button>}
      </div>
    </DialogContent>
  </Dialog>;
}
