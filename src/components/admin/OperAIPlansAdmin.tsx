import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Layers, Save, Plus, GripVertical } from 'lucide-react';
import { toast } from 'sonner';

type Features = {
  demo: boolean;
  real: boolean;
  gerenciamento_avancado: boolean;
  ia_exclusiva: boolean;
  super_ia: boolean;
  ranking_estrategias: boolean;
  grupo_exclusivo: boolean;
  estrategia_exclusiva: boolean;
};

const FEATURE_LABEL: Record<keyof Features, string> = {
  demo: 'Modo Demo',
  real: 'Modo Real',
  gerenciamento_avancado: 'Gerenciamento avançado',
  ia_exclusiva: 'Motor de I.A. exclusivo',
  super_ia: 'Super I.A.',
  ranking_estrategias: 'Ranking de estratégias',
  grupo_exclusivo: 'Grupo exclusivo',
  estrategia_exclusiva: 'Estratégia exclusiva dos donos',
};

interface Plan {
  slug: string;
  name: string;
  price_cents: number;
  billing_days: number | null;
  trial_hours: number | null;
  sort_order: number;
  is_active: boolean;
  description: string | null;
  features: Features;
}

const EMPTY_FEATURES: Features = {
  demo: false, real: false, gerenciamento_avancado: false, ia_exclusiva: false,
  super_ia: false, ranking_estrategias: false, grupo_exclusivo: false, estrategia_exclusiva: false,
};

// O banco devolve "features" como JSON livre: montamos o objeto a partir das chaves
// conhecidas, com falso para o que vier faltando ou fora do formato.
type RawPlan = {
  slug: string;
  name: string;
  price_cents: number;
  billing_days?: number | null;
  trial_hours?: number | null;
  sort_order: number;
  is_active: boolean;
  description?: string | null;
  features?: unknown;
};

const readFeatures = (raw: unknown): Features => {
  const src: Record<string, unknown> =
    raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const out = { ...EMPTY_FEATURES };
  (Object.keys(FEATURE_LABEL) as (keyof Features)[]).forEach((key) => {
    out[key] = src[key] === true;
  });
  return out;
};

const toPlan = (row: RawPlan): Plan => ({
  slug: row.slug,
  name: row.name,
  price_cents: row.price_cents,
  billing_days: row.billing_days ?? null,
  trial_hours: row.trial_hours ?? null,
  sort_order: row.sort_order,
  is_active: row.is_active,
  description: row.description ?? null,
  features: readFeatures(row.features),
});

export function OperAIPlansAdmin() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newSlug, setNewSlug] = useState('');

  const fetchAll = async () => {
    setLoading(true);
    const { data } = await supabase.from('operai_plans').select('*').order('sort_order');
    setPlans((data ?? []).map(toPlan));
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const savePlan = async (slug: string, patch: Partial<Plan>) => {
    setSaving(true);
    const { error } = await supabase.from('operai_plans').update(patch).eq('slug', slug);
    setSaving(false);
    if (error) toast.error('Erro ao salvar plano');
    else { toast.success('Plano salvo'); fetchAll(); }
  };

  const createPlan = async () => {
    const slug = newSlug.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    if (!slug) { toast.error('Informe um identificador para o plano'); return; }
    setCreating(true);
    const { error } = await supabase.from('operai_plans').insert({
      slug, name: slug, price_cents: 0, billing_days: 30, sort_order: plans.length, is_active: false, features: EMPTY_FEATURES,
    });
    setCreating(false);
    if (error) toast.error('Erro ao criar plano (identificador já existe?)');
    else { toast.success('Plano criado — edite os campos abaixo'); setNewSlug(''); fetchAll(); }
  };

  return (
    <div className="space-y-4">
      <Card className="bg-card border-primary/30">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Layers className="w-5 h-5 text-primary" /> Planos do OperAI
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-[11px] text-muted-foreground">
            Fonte única dos planos: preço, duração e quais recursos cada plano libera no app (Demo, Real, gerenciamento avançado,
            I.A. exclusiva, Super I.A., ranking, grupo exclusivo, estratégia exclusiva). O link de checkout de cada plano pago
            continua sendo cadastrado em "Produtos" (Cakto).
          </p>
          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
          ) : (
            plans.map((p) => <PlanRow key={p.slug} plan={p} onSave={savePlan} saving={saving} />)
          )}
          <div className="flex items-end gap-2 border-t border-border pt-3">
            <div className="flex-1">
              <label className="text-[10px] text-muted-foreground block mb-1">Novo plano (identificador, ex.: promocional)</label>
              <Input value={newSlug} onChange={(e) => setNewSlug(e.target.value)} placeholder="identificador_do_plano" className="h-9 text-sm" />
            </div>
            <Button size="sm" className="h-9" disabled={creating} onClick={createPlan}>
              <Plus className="w-4 h-4 mr-1" /> Criar plano
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function PlanRow({ plan, onSave, saving }: { plan: Plan; onSave: (slug: string, patch: Partial<Plan>) => void; saving: boolean }) {
  const [name, setName] = useState(plan.name);
  const [price, setPrice] = useState(String((plan.price_cents / 100).toFixed(2)).replace('.', ','));
  const [billingDays, setBillingDays] = useState(plan.billing_days == null ? '' : String(plan.billing_days));
  const [trialHours, setTrialHours] = useState(plan.trial_hours == null ? '' : String(plan.trial_hours));
  const [description, setDescription] = useState(plan.description || '');
  const [active, setActive] = useState(plan.is_active);
  const [features, setFeatures] = useState<Features>({ ...EMPTY_FEATURES, ...plan.features });

  useEffect(() => {
    setName(plan.name);
    setPrice(String((plan.price_cents / 100).toFixed(2)).replace('.', ','));
    setBillingDays(plan.billing_days == null ? '' : String(plan.billing_days));
    setTrialHours(plan.trial_hours == null ? '' : String(plan.trial_hours));
    setDescription(plan.description || '');
    setActive(plan.is_active);
    setFeatures({ ...EMPTY_FEATURES, ...plan.features });
  }, [plan]);

  const handleSave = () => {
    const priceCents = Math.round(Number(price.replace(',', '.')) * 100);
    if (!Number.isFinite(priceCents) || priceCents < 0) { toast.error('Preço inválido'); return; }
    const parsedBilling = billingDays.trim() === '' ? null : Number(billingDays);
    const parsedTrial = trialHours.trim() === '' ? null : Number(trialHours);
    onSave(plan.slug, {
      name: name.trim() || plan.slug,
      price_cents: priceCents,
      billing_days: parsedBilling,
      trial_hours: parsedTrial,
      description: description.trim() || null,
      is_active: active,
      features,
    });
  };

  return (
    <div className="rounded-md border border-border p-3 space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-[90px]">
          <label className="text-[10px] text-muted-foreground block mb-1">Identificador</label>
          <div className="h-9 flex items-center gap-1 text-sm font-mono text-muted-foreground"><GripVertical className="w-3 h-3" />{plan.slug}</div>
        </div>
        <div className="min-w-[140px]">
          <label className="text-[10px] text-muted-foreground block mb-1">Nome exibido</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} className="h-9 text-sm" />
        </div>
        <div className="min-w-[110px]">
          <label className="text-[10px] text-muted-foreground block mb-1">Preço (R$)</label>
          <Input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" className="h-9 text-sm" />
        </div>
        <div className="min-w-[110px]">
          <label className="text-[10px] text-muted-foreground block mb-1">Duração (dias, vazio = vitalício)</label>
          <Input value={billingDays} onChange={(e) => setBillingDays(e.target.value)} inputMode="numeric" placeholder="vitalício" className="h-9 text-sm" />
        </div>
        <div className="min-w-[110px]">
          <label className="text-[10px] text-muted-foreground block mb-1">Teste grátis (horas)</label>
          <Input value={trialHours} onChange={(e) => setTrialHours(e.target.value)} inputMode="numeric" placeholder="—" className="h-9 text-sm" />
        </div>
        <div className="flex items-center gap-2 pb-1">
          <Switch checked={active} onCheckedChange={setActive} />
          <span className="text-xs text-muted-foreground">{active ? 'Ativo' : 'Inativo'}</span>
        </div>
      </div>
      <div>
        <label className="text-[10px] text-muted-foreground block mb-1">Descrição (mostrada ao cliente)</label>
        <Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="text-sm min-h-[50px]" />
      </div>
      <div>
        <label className="text-[10px] text-muted-foreground block mb-2">Recursos liberados por este plano</label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(Object.keys(FEATURE_LABEL) as (keyof Features)[]).map((key) => (
            <label key={key} className="flex items-center gap-2 text-xs rounded border border-border px-2 py-1.5 cursor-pointer">
              <input type="checkbox" checked={features[key]} onChange={(e) => setFeatures((f) => ({ ...f, [key]: e.target.checked }))} className="accent-primary" />
              {FEATURE_LABEL[key]}
            </label>
          ))}
        </div>
      </div>
      <div className="flex justify-end">
        <Button size="sm" className="h-9" disabled={saving} onClick={handleSave}>
          <Save className="w-4 h-4 mr-1" /> Salvar plano
        </Button>
      </div>
    </div>
  );
}
