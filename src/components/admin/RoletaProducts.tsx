import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Package, Link as LinkIcon, Save, Copy, Check, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';

interface Product {
  id: string;
  plan: string;
  checkout_url: string;
  offer_code: string | null;
  price: number;
}

const PLAN_LABEL: Record<string, string> = {
  mensal: 'Mensal',
  anual: 'Anual',
  vitalicio: 'Vitalício',
  upgrade_mensal: 'Migração (mensal → vitalício)',
  upgrade_anual: 'Migração (anual → vitalício)',
  upgrade_mensal_anual: 'Migração (mensal → anual)',
};

const UPGRADE_PLANS = ['upgrade_mensal', 'upgrade_anual', 'upgrade_mensal_anual'] as const;


export function RoletaProducts() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const webhookUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/cakto-webhook`;

  const fetchAll = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('cakto_products')
      .select('*')
      .eq('product', 'roleta')
      .order('price');
    setProducts((data as Product[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const saveProduct = async (p: Product, patch: Partial<Product>) => {
    setSaving(true);
    const { error } = await supabase.from('cakto_products').update(patch).eq('id', p.id);
    setSaving(false);
    if (error) toast.error('Erro ao salvar link');
    else { toast.success('Link salvo'); fetchAll(); }
  };

  const createUpgrade = async (plan: string) => {
    setSaving(true);
    const { error } = await supabase.from('cakto_products').insert({
      product: 'roleta',
      plan,
      checkout_url: '',
      price: 0,
      is_active: true,
    });
    setSaving(false);
    if (error) toast.error('Erro ao criar oferta');
    else { toast.success('Oferta criada — preencha link e valor'); fetchAll(); }
  };

  const basePlans = products.filter((p) => !p.plan.startsWith('upgrade_'));
  const upgradePlans = products.filter((p) => p.plan.startsWith('upgrade_'));

  return (
    <div className="space-y-4">
      <Card className="bg-card border-primary/30">
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Package className="w-5 h-5 text-primary" /> Links de checkout da Cakto
          </CardTitle>
          <Button size="sm" variant="outline" onClick={fetchAll} className="text-xs">
            <RefreshCw className="w-3 h-3 mr-1" /> Atualizar
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
          ) : basePlans.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nenhum produto encontrado</p>
          ) : (
            basePlans.map((p) => (
              <ProductRow key={p.id} product={p} onSave={saveProduct} saving={saving} />
            ))
          )}
          <div className="pt-2 border-t border-border">
            <p className="text-[11px] text-muted-foreground mb-1">
              Cole esta URL no painel da Cakto em Webhooks (eventos de compra aprovada, reembolso e chargeback):
            </p>
            <div className="flex gap-2">
              <Input readOnly value={webhookUrl} className="h-9 text-xs font-mono" />
              <Button
                size="sm"
                variant="outline"
                onClick={() => { navigator.clipboard.writeText(webhookUrl); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
              >
                {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-card border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <LinkIcon className="w-5 h-5 text-primary" /> Migração para o vitalício (só a diferença)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-[11px] text-muted-foreground">
            Cadastre um link de checkout e o valor da diferença para quem já tem mensal ou anual ativo.
            O card de migração só aparece para o cliente quando o link estiver preenchido e ativo.
          </p>
          {UPGRADE_PLANS.map((plan) => {
            const existing = upgradePlans.find((p) => p.plan === plan);
            if (existing) {
              return <ProductRow key={plan} product={existing} onSave={saveProduct} saving={saving} editablePrice />;
            }
            return (
              <div key={plan} className="flex items-center justify-between gap-2 rounded-md border border-dashed border-border p-3">
                <span className="text-sm font-semibold">{PLAN_LABEL[plan]}</span>
                <Button size="sm" variant="outline" disabled={saving} onClick={() => createUpgrade(plan)}>
                  Cadastrar
                </Button>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );

}

function ProductRow({ product, onSave, saving, editablePrice }: { product: Product; onSave: (p: Product, patch: Partial<Product>) => void; saving: boolean; editablePrice?: boolean }) {
  const [url, setUrl] = useState(product.checkout_url || '');
  const [code, setCode] = useState(product.offer_code || '');
  const [price, setPrice] = useState(String(product.price ?? ''));

  useEffect(() => {
    setUrl(product.checkout_url || '');
    setCode(product.offer_code || '');
    setPrice(String(product.price ?? ''));
  }, [product.checkout_url, product.offer_code, product.price]);

  const handleSave = () => {
    const patch: Partial<Product> = { checkout_url: url.trim(), offer_code: code.trim() || null };
    if (editablePrice) {
      const parsed = Number(price.replace(',', '.'));
      if (!Number.isFinite(parsed) || parsed <= 0) { toast.error('Informe um valor válido'); return; }
      patch.price = parsed;
    }
    onSave(product, patch);
  };

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="min-w-[110px]">
        <label className="text-[10px] text-muted-foreground block mb-1">Plano</label>
        <div className="h-9 flex items-center text-sm font-bold">
          {PLAN_LABEL[product.plan] || product.plan}
          {!editablePrice && <> • R$ {Number(product.price).toFixed(0)}</>}
        </div>
      </div>
      {editablePrice && (
        <div className="min-w-[110px]">
          <label className="text-[10px] text-muted-foreground block mb-1">Valor da diferença (R$)</label>
          <Input value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0,00" inputMode="decimal" className="h-9 text-sm" />
        </div>
      )}
      <div className="flex-1 min-w-[240px]">
        <label className="text-[10px] text-muted-foreground block mb-1">Link do checkout</label>
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://pay.cakto.com.br/..." className="h-9 text-sm" />
      </div>
      <div className="min-w-[150px]">
        <label className="text-[10px] text-muted-foreground block mb-1">Código da oferta</label>
        <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder="opcional" className="h-9 text-sm" />
      </div>
      <Button size="sm" className="h-9" disabled={saving} onClick={handleSave}>
        <Save className="w-4 h-4 mr-1" /> Salvar
      </Button>
    </div>
  );
}

