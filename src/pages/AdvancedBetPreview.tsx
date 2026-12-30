import { useState } from 'react';
import { FlaskConical } from 'lucide-react';
import NotFound from '@/pages/NotFound';
import { TableFormatSwitch } from '@/components/roleta/advanced/TableFormatSwitch';
import { Switch } from '@/components/ui/switch';
import { BetTypeFilter, RouletteBoard, SelectedBetChip } from '@/components/roleta/advanced/RouletteBoard';
import { rouletteAdvancedBetUiEnabled, type UiBet, type UiBetFilter } from '@/lib/advancedBetUi';

/** Internal visual preview of the advanced bet selection. Local state only — no backend, no strategy, no execution. */
export default function AdvancedBetPreview() {
  const [selected, setSelected] = useState<UiBet[]>([]);
  const [filter, setFilter] = useState<UiBetFilter>('all');
  const [showAreas, setShowAreas] = useState(false);
  if (!rouletteAdvancedBetUiEnabled()) return <NotFound />;

  return (
    <main className="min-h-[100dvh] bg-background px-4 py-8 text-foreground">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold">Mesa de apostas — prévia</h1><TableFormatSwitch current="mesa" /></div>
          <p className="flex items-center gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground"><FlaskConical className="h-4 w-4 text-primary" />Novos tipos de aposta em preparação. Estas seleções não são salvas nem enviadas para apostas.</p>
        </header>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <BetTypeFilter value={filter} onChange={setFilter} />
          <label className="flex items-center gap-2 text-xs text-muted-foreground">Mostrar áreas de aposta<Switch checked={showAreas} onCheckedChange={setShowAreas} /></label>
        </div>
        <RouletteBoard selected={selected} onChange={setSelected} filter={filter} showAreas={showAreas} />
        <section>
          <h2 className="text-sm font-semibold">Seleções</h2>
          {selected.length === 0
            ? <p className="mt-2 text-xs text-muted-foreground">Nenhuma seleção adicionada.</p>
            : <div className="mt-2 flex flex-wrap gap-2">{selected.map((b) => <SelectedBetChip key={b.id} bet={b} onRemove={() => setSelected((s) => s.filter((x) => x.id !== b.id))} />)}</div>}
        </section>
      </div>
    </main>
  );
}
