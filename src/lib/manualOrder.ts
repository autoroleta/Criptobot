import { supabase } from '@/integrations/supabase/client';

const FALLBACK_PRICES: Record<string, number> = {
  mensal: 97,
  anual: 147,
  vitalicio: 297,
};

interface ManualOrderInput {
  phone: string;
  plan: string;
  licenseId?: string | null;
  customerName?: string | null;
}

/**
 * Registra no financeiro uma licença liberada manualmente pelo admin,
 * usando o preço vigente do plano.
 */
export async function recordManualOrder({ phone, plan, licenseId, customerName }: ManualOrderInput) {
  let price = FALLBACK_PRICES[plan] ?? 0;

  const { data: product } = await supabase
    .from('cakto_products')
    .select('price')
    .eq('product', 'roleta')
    .eq('plan', plan)
    .maybeSingle();

  if (product?.price != null) price = Number(product.price);

  const nowIso = new Date().toISOString();

  const { error } = await supabase.from('cakto_orders').insert({
    product: 'roleta',
    plan,
    customer_name: customerName || null,
    customer_phone: phone,
    amount: price,
    payment_method: 'manual',
    status: 'paid',
    license_id: licenseId || null,
    paid_at: nowIso,
    notes: 'Liberada manualmente pelo admin',
  });

  if (error) throw error;

  if (licenseId) {
    await supabase.from('roleta_licenses').update({ amount_paid: price }).eq('id', licenseId);
  }

  return price;
}
