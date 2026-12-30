import { supabase } from '@/integrations/supabase/client';

export interface AdminUsageRecord {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  signals_used: number;
  created_at: string;
}

/**
 * Leitura de leads/uso de sinais pelo caminho ADMIN autenticado
 * (edge function `roleta-admin-usage`, valida JWT + has_role('admin')).
 * Substitui a leitura direta da tabela no painel.
 */
export async function fetchAdminUsage(params?: {
  since?: string;
  search?: string;
  limit?: number;
}): Promise<AdminUsageRecord[]> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) return [];

  const { data, error } = await supabase.functions.invoke('roleta-admin-usage', {
    method: 'POST',
    body: { action: 'list', ...params },
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  if (error || !data?.records) return [];
  return data.records as AdminUsageRecord[];
}
