import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Check, Eye, Loader2, Search, Key, UserPlus, X, CalendarDays, SlidersHorizontal, RotateCcw,
  PlayCircle, BadgeDollarSign, PencilRuler, LayoutGrid, Brain, GitBranch, LifeBuoy, Target, Settings2,
  Calculator, Trophy, Rocket, Sparkles, Crown, Gamepad2 } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { recordManualOrder } from '@/lib/manualOrder';
import { openProof } from '@/lib/proofUrl';
import { edgeErrorMessage } from '@/lib/edgeError';

type ManualPlan = 'mensal' | 'anual' | 'vitalicio' | 'personalizado';
type RelPlan = 'funil_real' | 'semestral' | 'anual' | 'vitalicio';
const PLAN_LABELS: Record<string, string> = { gratis: 'Grátis', mensal: 'Mensal', semestral: 'Semestral', anual: 'Anual', vitalicio: 'Vitalício', personalizado: 'Personalizado', funil_real: 'Funil (convertido)' };
/** Tipos de licença oferecidos na liberação manual, por tier (A/B/C/D).
 *  B = marcador funil_real (7 dias de demo+real, igual ao release automático do depósito).
 *  C/D = planos pagos (validade e funções vêm de operai_plans, ativados via edge). */
const REL_PLANS: { slug: RelPlan; label: string; hint: string }[] = [
  { slug: 'funil_real', label: 'Teste · B', hint: '7 dias · demo+real' },
  { slug: 'semestral', label: 'Semestral · C', hint: '6 meses' },
  { slug: 'anual', label: 'Anual · C', hint: '12 meses' },
  { slug: 'vitalicio', label: 'Vitalício · D', hint: 'sem expirar' },
];
interface FoundUser {
  user_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  licenseId: string | null;
  currentPlan: string | null;
  currentStatus: string | null;
  currentExpiry: string | null;
}
/** Fim do dia escolhido no horário de Brasília (a licença vale o dia inteiro). */
export const customExpiryIso = (date: string) => new Date(`${date}T23:59:59-03:00`).toISOString();

interface License {
  id: string;
  phone: string;
  plan: string;
  status: string;
  proof_image_url: string | null;
  amount_paid: number | null;
  activated_at: string | null;
  expires_at: string | null;
  created_at: string;
  auth_user_id: string | null;
  name?: string | null;
  email?: string | null;
}

interface Props {
  product: string;
}

// As 12 capacidades do modelo A/B/C/D, agrupadas pelo plano em que entram.
type Cap =
  | 'mode_demo' | 'mode_real' | 'mode_completo' | 'ia_all_types' | 'entry_conditional'
  | 'recovery_real_loss' | 'manual_strategy' | 'bets_special' | 'management_advanced'
  | 'masaniello_gerenci' | 'community_ranking' | 'super_ia';
type Accent = 'slate' | 'blue' | 'amber';
const ACCENT: Record<Accent, { text: string; dot: string; on: string; chip: string }> = {
  slate: { text: 'text-slate-300', dot: 'bg-slate-400', on: 'border-slate-400/40 bg-slate-400/10', chip: 'bg-slate-400/15 text-slate-200' },
  blue:  { text: 'text-sky-400',   dot: 'bg-sky-400',   on: 'border-sky-500/45 bg-sky-500/10',    chip: 'bg-sky-500/15 text-sky-300' },
  amber: { text: 'text-amber-400', dot: 'bg-amber-400', on: 'border-amber-500/45 bg-amber-500/10', chip: 'bg-amber-500/15 text-amber-300' },
};
const CAP_GROUPS: { tier: string; title: string; subtitle: string; accent: Accent; icon: LucideIcon; caps: { key: Cap; label: string; icon: LucideIcon }[] }[] = [
  { tier: 'B', title: 'Base', subtitle: 'Modo demo e real', accent: 'slate', icon: Gamepad2, caps: [
    { key: 'mode_demo', label: 'Modo Demo', icon: PlayCircle },
    { key: 'mode_real', label: 'Modo Real', icon: BadgeDollarSign },
    { key: 'manual_strategy', label: 'Criação de estratégia manual', icon: PencilRuler },
  ] },
  { tier: 'C', title: 'Plano pago', subtitle: 'Semestral / Anual', accent: 'blue', icon: Sparkles, caps: [
    { key: 'mode_completo', label: 'Modo Completo', icon: LayoutGrid },
    { key: 'ia_all_types', label: 'IA — todos os tipos de estratégia', icon: Brain },
    { key: 'entry_conditional', label: 'Entrada condicional', icon: GitBranch },
    { key: 'recovery_real_loss', label: 'Recuperação por prejuízo real', icon: LifeBuoy },
    { key: 'bets_special', label: 'Apostas especiais (números, rua, canto)', icon: Target },
    { key: 'management_advanced', label: 'Gestão avançada', icon: Settings2 },
  ] },
  { tier: 'D', title: 'Vitalício', subtitle: 'Acesso total', accent: 'amber', icon: Crown, caps: [
    { key: 'masaniello_gerenci', label: 'Masaniello / Gerenci.App', icon: Calculator },
    { key: 'community_ranking', label: 'Ranking da comunidade', icon: Trophy },
    { key: 'super_ia', label: 'Super IA', icon: Rocket },
  ] },
];

// Editor de funções por usuário: checkboxes das 12 capacidades. O que o admin
// marca vira um override que sobrepõe o plano (salvo via RPC admin). "Ajustado"
// marca as capacidades que estão diferentes do padrão do plano.
function CapabilityEditor({ license, onClose }: { license: License; onClose: () => void }) {
  const userId = license.auth_user_id as string;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [effective, setEffective] = useState<Record<string, boolean>>({});
  const [draft, setDraft] = useState<Record<string, boolean>>({});
  const [tier, setTier] = useState<string>('');

  useEffect(() => {
    let active = true;
    void (async () => {
      setLoading(true);
      const { data, error } = await (supabase as any).rpc('operai_admin_user_caps', { p_user: userId });
      if (!active) return;
      if (error) { toast.error('Não foi possível carregar as funções do usuário'); setLoading(false); return; }
      setEffective((data?.effective ?? {}) as Record<string, boolean>);
      setDraft((data?.override ?? {}) as Record<string, boolean>);
      setTier(String(data?.tier ?? ''));
      setLoading(false);
    })();
    return () => { active = false; };
  }, [userId]);

  const checked = (c: Cap) => (c in draft ? draft[c] : Boolean(effective[c]));
  const toggle = (c: Cap) => setDraft(prev => {
    const cur = c in prev ? prev[c] : Boolean(effective[c]);
    return { ...prev, [c]: !cur };
  });

  const save = async () => {
    setSaving(true);
    const { error } = await (supabase as any).rpc('operai_admin_set_cap_overrides', { p_user: userId, p_overrides: draft });
    setSaving(false);
    if (error) { toast.error('Não foi possível salvar as funções'); return; }
    toast.success('Funções do usuário atualizadas');
    onClose();
  };
  const resetToPlan = async () => {
    setSaving(true);
    const { error } = await (supabase as any).rpc('operai_admin_set_cap_overrides', { p_user: userId, p_overrides: {} });
    setSaving(false);
    if (error) { toast.error('Não foi possível resetar'); return; }
    toast.success('Funções voltaram ao padrão do plano');
    onClose();
  };

  const title = license.name?.trim() || license.phone;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/25 to-primary/5 text-primary ring-1 ring-primary/20">
              <SlidersHorizontal className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="truncate text-base">{title}</DialogTitle>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <Badge variant="outline" className="text-[10px] font-normal">Plano {PLAN_LABELS[license.plan] ?? license.plan}</Badge>
                {tier && <Badge variant="outline" className={cn('text-[10px] font-normal',
                  tier === 'D' ? 'border-amber-500/50 text-amber-400' : tier === 'C' ? 'border-sky-500/50 text-sky-400' : 'border-border')}>Nível {tier}</Badge>}
                {Object.keys(draft).length > 0 && <Badge variant="outline" className="border-primary/50 text-primary text-[10px] font-normal">{Object.keys(draft).length} ajustada(s)</Badge>}
              </div>
            </div>
          </div>
          <DialogDescription className="pt-1.5">Marque para liberar, desmarque para bloquear — o ajuste vale por cima do plano.</DialogDescription>
        </DialogHeader>
        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-muted-foreground" /></div>
        ) : (
          <div className="space-y-5 max-h-[55vh] overflow-y-auto pr-1 -mr-1">
            {CAP_GROUPS.map(group => {
              const a = ACCENT[group.accent];
              return (
                <div key={group.tier} className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className={cn('flex h-6 w-6 items-center justify-center rounded-md border', a.on)}>
                      <group.icon className={cn('h-3.5 w-3.5', a.text)} />
                    </span>
                    <div className="leading-tight">
                      <p className={cn('text-xs font-semibold', a.text)}>{group.title}</p>
                      <p className="text-[10px] text-muted-foreground">{group.subtitle}</p>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    {group.caps.map(cap => {
                      const on = checked(cap.key);
                      const adjusted = cap.key in draft;
                      return (
                        <label key={cap.key} className={cn(
                          'flex items-center gap-3 rounded-xl border px-3 py-2.5 cursor-pointer transition-colors',
                          on ? a.on : 'border-border/50 bg-muted/20 hover:bg-muted/40',
                        )}>
                          <span className={cn('flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                            on ? a.chip : 'bg-muted/50 text-muted-foreground')}>
                            <cap.icon className="h-4 w-4" />
                          </span>
                          <span className={cn('min-w-0 flex-1 text-sm', on ? 'text-foreground' : 'text-muted-foreground')}>
                            <span className="flex items-center gap-1.5">
                              <span className="truncate">{cap.label}</span>
                              {adjusted && <span className={cn('inline-block h-1.5 w-1.5 shrink-0 rounded-full', a.dot)} title="Ajustado — diferente do plano" />}
                            </span>
                          </span>
                          <Switch checked={on} onCheckedChange={() => toggle(cap.key)} />
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={resetToPlan} disabled={saving || loading} className="text-muted-foreground">
            <RotateCcw className="w-4 h-4 mr-1" /> Voltar ao padrão do plano
          </Button>
          <Button onClick={save} disabled={saving || loading} className="bg-green-600 hover:bg-green-500 text-white">
            {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Check className="w-4 h-4 mr-1" />} Salvar funções
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RoletaLicenseManager({ product }: Props) {
  const [licenses, setLicenses] = useState<License[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'pending' | 'active' | 'expired'>('all');
  const [search, setSearch] = useState('');
  const [activating, setActivating] = useState<string | null>(null);
  const [passwordInputs, setPasswordInputs] = useState<Record<string, string>>({});
  // Liberação por busca de usuário existente — sem recriar/alterar a senha.
  const [userSearch, setUserSearch] = useState('');
  const [userResults, setUserResults] = useState<FoundUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedUser, setSelectedUser] = useState<FoundUser | null>(null);
  const [relPlan, setRelPlan] = useState<RelPlan>('semestral');
  const [useCustomDate, setUseCustomDate] = useState(false);
  const [customDate, setCustomDate] = useState('');
  const [releasing, setReleasing] = useState(false);


  const [editing, setEditing] = useState<License | null>(null);

  const fetchLicenses = async () => {
    setLoading(true);
    // RPC admin: traz nome/email (de auth.users) junto da licença — o cliente não
    // lê auth.users direto. Busca por telefone, nome ou email.
    const { data, error } = await (supabase as any).rpc('operai_admin_list_licenses', {
      p_status: filter, p_search: search || '',
    });
    if (error) {
      // Fallback: ao menos lista o básico da tabela se a RPC falhar.
      let query = supabase.from('roleta_licenses').select('*').order('created_at', { ascending: false });
      if (filter !== 'all') query = query.eq('status', filter);
      if (search) query = query.ilike('phone', `%${search}%`);
      const { data: rows } = await query;
      setLicenses((rows as License[]) || []);
    } else {
      setLicenses((data as License[]) || []);
    }
    setLoading(false);
  };

  useEffect(() => { fetchLicenses(); }, [filter, search]);

  const activateLicense = async (license: License) => {
    const pwd = passwordInputs[license.id] || '';
    if (pwd && pwd.length < 6) {
      toast.error('A senha precisa ter pelo menos 6 caracteres');
      return;
    }

    setActivating(license.id);
    try {
      const { error } = await supabase.functions.invoke('roleta-activate-license-v2', {
        body: pwd ? { license_id: license.id, password: pwd } : { license_id: license.id },
      });

      if (error) throw new Error(await edgeErrorMessage(error, 'Erro ao ativar licença'));
      await recordManualOrder({ phone: license.phone, plan: license.plan, licenseId: license.id });

      toast.success(`Licença ativada para ${license.phone} · lançada no financeiro`);
      fetchLicenses();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao ativar licença');
    } finally {
      setActivating(null);
    }
  };


  // Busca usuários existentes por nome, e-mail ou telefone (debounce).
  useEffect(() => {
    const q = userSearch.trim();
    if (q.length < 2) { setUserResults([]); setSearching(false); return; }
    let active = true;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const digits = q.replace(/\D/g, '');
        const likeText = q.replace(/[%,]/g, ' ');
        const orParts = [`name.ilike.%${likeText}%`, `email.ilike.%${likeText}%`];
        if (digits.length >= 3) orParts.push(`phone.ilike.%${digits}%`);
        const { data: profiles } = await supabase
          .from('autoroleta_profiles')
          .select('user_id, name, phone, email')
          .or(orParts.join(','))
          .limit(10);

        const ids = (profiles || []).map((p) => p.user_id);
        // Licença mais recente de cada usuário (para reaproveitar a linha e mostrar o plano atual).
        const licByUser: Record<string, { id: string; plan: string; status: string; expires_at: string | null }> = {};
        if (ids.length) {
          const { data: lics } = await supabase
            .from('roleta_licenses')
            .select('id, plan, status, expires_at, auth_user_id, created_at')
            .in('auth_user_id', ids)
            .order('created_at', { ascending: false });
          for (const l of (lics || [])) {
            if (l.auth_user_id && !licByUser[l.auth_user_id]) {
              licByUser[l.auth_user_id] = { id: l.id, plan: l.plan, status: l.status, expires_at: l.expires_at };
            }
          }
        }
        if (!active) return;
        setUserResults((profiles || []).map((p) => {
          const lic = licByUser[p.user_id];
          return {
            user_id: p.user_id, name: p.name, phone: p.phone, email: p.email,
            licenseId: lic?.id ?? null,
            currentPlan: lic?.plan ?? null,
            currentStatus: lic?.status ?? null,
            currentExpiry: lic?.expires_at ?? null,
          };
        }));
      } catch {
        if (active) setUserResults([]);
      } finally {
        if (active) setSearching(false);
      }
    }, 350);
    return () => { active = false; clearTimeout(timer); };
  }, [userSearch]);

  const releaseLicense = async () => {
    if (!selectedUser) return;
    const plan = relPlan;

    // Tier B (marcador funil_real): 7 dias de demo+real, igual ao release automático do
    // depósito. Grava uma linha NOVA (status 'trial', activated_at=agora, sem expiração) —
    // nunca sobrescreve uma licença paga existente, não passa pela ativação paga nem lança
    // no financeiro. O entitlement lê funil_real com activated_at nos últimos 7 dias.
    if (plan === 'funil_real') {
      setReleasing(true);
      try {
        const { error } = await supabase.from('roleta_licenses').insert({
          phone: (selectedUser.phone || '').replace(/\D/g, '') || '00000000000',
          plan: 'funil_real', status: 'trial', amount_paid: 0,
          activated_at: new Date().toISOString(), expires_at: null,
          auth_user_id: selectedUser.user_id, email: selectedUser.email || null,
        });
        if (error) throw error;
        toast.success(`Tier B (teste) liberado para ${selectedUser.name} · demo + real por 7 dias`);
        setSelectedUser(null);
        setUserSearch('');
        setUserResults([]);
        setUseCustomDate(false);
        setCustomDate('');
        fetchLicenses();
      } catch (err: any) {
        toast.error(err.message || 'Erro ao liberar o teste');
      } finally {
        setReleasing(false);
      }
      return;
    }

    let customIso: string | null = null;
    if (useCustomDate) {
      if (!customDate) { toast.error('Escolha a data de expiração no calendário'); return; }
      customIso = customExpiryIso(customDate);
      if (Date.parse(customIso) <= Date.now()) { toast.error('Escolha uma data futura'); return; }
    }

    setReleasing(true);
    try {
      // Reaproveita a licença existente do usuário; se não houver, cria uma já vinculada a ele.
      let licenseId = selectedUser.licenseId;
      if (licenseId) {
        const { error } = await supabase
          .from('roleta_licenses')
          .update({ plan, status: 'pending' })
          .eq('id', licenseId);
        if (error) throw error;
      } else {
        const { data: created, error } = await supabase
          .from('roleta_licenses')
          .insert({
            phone: (selectedUser.phone || '').replace(/\D/g, ''),
            plan, status: 'pending', amount_paid: 0,
            auth_user_id: selectedUser.user_id, email: selectedUser.email || null,
          })
          .select('id')
          .single();
        if (error) throw error;
        licenseId = created.id;
      }

      // Ativa SEM senha: a edge mantém a senha atual do usuário (não recria acesso).
      const { error: fnErr } = await supabase.functions.invoke('roleta-activate-license-v2', {
        body: { license_id: licenseId, ...(customIso ? { expires_at: customIso } : {}) },
      });
      if (fnErr) throw new Error(await edgeErrorMessage(fnErr, 'Erro ao liberar licença'));

      // Lança no financeiro só no plano padrão (data personalizada é cortesia/ajuste, sem preço fixo).
      if (!useCustomDate) {
        await recordManualOrder({ phone: (selectedUser.phone || '').replace(/\D/g, ''), plan, licenseId, customerName: selectedUser.name });
      }

      toast.success(
        `Licença ${PLAN_LABELS[plan]} liberada para ${selectedUser.name}` +
        (customIso ? ` até ${new Date(customIso).toLocaleDateString('pt-BR')}` : '') +
        ' · senha do usuário mantida'
      );
      setSelectedUser(null);
      setUserSearch('');
      setUserResults([]);
      setUseCustomDate(false);
      setCustomDate('');
      fetchLicenses();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao liberar licença');
    } finally {
      setReleasing(false);
    }
  };


  const statusBadge = (status: string) => {
    switch (status) {
      case 'pending': return <Badge variant="outline" className="border-amber-500/50 text-amber-400">Pendente</Badge>;
      case 'active': return <Badge variant="outline" className="border-green-500/50 text-green-400">Ativo</Badge>;
      case 'expired': return <Badge variant="outline" className="border-violet-500/50 text-violet-400">Expirado</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-4">
      <Card className="bg-card border-primary/30">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <UserPlus className="w-5 h-5 text-green-400" />
            Liberar licença
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!selectedUser ? (
            <>
              <div>
                <label className="text-[10px] text-muted-foreground block mb-1">Buscar usuário por nome, e-mail ou telefone</label>
                <div className="relative">
                  <Search className="absolute left-2 top-2.5 w-4 h-4 text-muted-foreground" />
                  {searching && <Loader2 className="absolute right-2 top-2.5 w-4 h-4 animate-spin text-muted-foreground" />}
                  <Input
                    autoFocus
                    placeholder="Ex: João, joao@email.com, 34999999999"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    className="pl-8 h-9 text-sm"
                  />
                </div>
              </div>
              {userSearch.trim().length >= 2 && !searching && userResults.length === 0 && (
                <p className="text-xs text-muted-foreground py-1">Nenhum usuário encontrado. Verifique o nome, e-mail ou telefone.</p>
              )}
              {userResults.length > 0 && (
                <div className="divide-y divide-border rounded-md border border-border overflow-hidden">
                  {userResults.map((u) => (
                    <button
                      key={u.user_id}
                      onClick={() => {
                        setSelectedUser(u);
                        if (u.currentPlan && ['semestral', 'anual', 'vitalicio'].includes(u.currentPlan)) setRelPlan(u.currentPlan as RelPlan);
                      }}
                      className="w-full text-left px-3 py-2 hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium truncate">{u.name || 'Sem nome'}</span>
                        {u.currentStatus === 'active'
                          ? <Badge variant="outline" className="border-green-500/50 text-green-400 text-[10px] shrink-0">{PLAN_LABELS[u.currentPlan ?? ''] ?? u.currentPlan} ativo</Badge>
                          : u.currentPlan
                            ? <Badge variant="outline" className="text-[10px] shrink-0">{PLAN_LABELS[u.currentPlan] ?? u.currentPlan} · {u.currentStatus}</Badge>
                            : <Badge variant="outline" className="text-[10px] text-muted-foreground shrink-0">sem licença</Badge>}
                      </div>
                      <div className="flex gap-3 text-[11px] text-muted-foreground">
                        {u.phone && <span className="font-mono">{u.phone}</span>}
                        {u.email && <span className="truncate">{u.email}</span>}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2 rounded-md border border-primary/30 bg-primary/5 p-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-sm font-semibold truncate">{selectedUser.name || 'Sem nome'}</p>
                  <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                    {selectedUser.phone && <span className="font-mono">{selectedUser.phone}</span>}
                    {selectedUser.email && <span className="truncate">{selectedUser.email}</span>}
                  </div>
                  {selectedUser.currentPlan && (
                    <p className="text-[11px] text-muted-foreground">
                      Licença atual: <strong className="text-foreground">{PLAN_LABELS[selectedUser.currentPlan] ?? selectedUser.currentPlan}</strong>
                      {' · '}{selectedUser.currentStatus}
                      {selectedUser.currentExpiry ? ` · expira ${new Date(selectedUser.currentExpiry).toLocaleDateString('pt-BR')}` : ''}
                    </p>
                  )}
                </div>
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs shrink-0" onClick={() => setSelectedUser(null)}>
                  <X className="w-3 h-3 mr-1" /> Trocar
                </Button>
              </div>

              <div>
                <label className="text-[10px] text-muted-foreground block mb-1">Tipo de licença</label>
                <div className="flex flex-wrap gap-2">
                  {REL_PLANS.map((p) => (
                    <button
                      key={p.slug}
                      onClick={() => setRelPlan(p.slug)}
                      className={cn(
                        "flex-1 min-w-[96px] rounded-md border px-3 py-2 text-left transition-colors",
                        relPlan === p.slug ? "border-primary bg-primary/10" : "border-border hover:bg-muted/40"
                      )}
                    >
                      <span className="block text-sm font-medium">{p.label}</span>
                      <span className="block text-[10px] text-muted-foreground">{p.hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              {relPlan !== 'funil_real' && (
              <div className="flex items-center gap-2">
                <input
                  id="use-custom-date"
                  type="checkbox"
                  checked={useCustomDate}
                  onChange={(e) => setUseCustomDate(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-primary"
                />
                <label htmlFor="use-custom-date" className="text-xs text-muted-foreground flex items-center gap-1 cursor-pointer">
                  <CalendarDays className="w-3.5 h-3.5" /> Definir a data de expiração manualmente
                </label>
              </div>
              )}
              {relPlan !== 'funil_real' && useCustomDate && (
                <div>
                  <label htmlFor="custom-date" className="text-[10px] text-muted-foreground block mb-1">Expira em</label>
                  <Input
                    id="custom-date"
                    type="date"
                    min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)}
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="h-9 text-sm w-full max-w-[200px]"
                  />
                  <p className="text-[10px] text-muted-foreground mt-1">
                    As funções seguem o tipo <strong>{PLAN_LABELS[relPlan]}</strong>; só a validade usa esta data.
                  </p>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 pt-1">
                <p className="text-[11px] text-muted-foreground">Não recria nem altera a senha do usuário.</p>
                <Button
                  onClick={releaseLicense}
                  disabled={releasing}
                  className="h-9 bg-green-600 hover:bg-green-500 text-white"
                >
                  {releasing ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Check className="w-4 h-4 mr-1" />}
                  Liberar acesso
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card className="bg-card border-border">

        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Key className="w-5 h-5 text-amber-400" />
            Gerenciamento de Licenças — OperAI
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="flex flex-wrap gap-2 items-center">
            {(['all', 'pending', 'active', 'expired'] as const).map((f) => (
              <Button
                key={f}
                size="sm"
                variant={filter === f ? 'default' : 'outline'}
                onClick={() => setFilter(f)}
                className="text-xs"
              >
                {f === 'all' ? 'Todos' : f === 'pending' ? 'Pendentes' : f === 'active' ? 'Ativos' : 'Expirados'}
              </Button>
            ))}
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-2 top-2.5 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Buscar por nome, telefone ou email..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 h-9"
                />
              </div>
            </div>
          </div>

          {/* License List */}
          {loading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : licenses.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nenhuma licença encontrada</p>
          ) : (
            <div className="space-y-3">
              {licenses.map((lic) => (
                <div
                  key={lic.id}
                  className={cn(
                    "p-4 rounded-lg border",
                    lic.status === 'pending' ? "border-amber-500/30 bg-amber-500/5" :
                    lic.status === 'active' ? "border-green-500/30 bg-green-500/5" :
                    "border-border"
                  )}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">{lic.name?.trim() || lic.phone}</span>
                        {statusBadge(lic.status)}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        <span className="font-mono">{lic.phone}</span>
                        {lic.email && <span className="truncate max-w-[220px]">{lic.email}</span>}
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                        <span>Plano: <strong className="text-foreground">{PLAN_LABELS[lic.plan] ?? lic.plan}</strong></span>
                        {lic.expires_at
                          ? <span>Expira: <strong className="text-foreground">{new Date(lic.expires_at).toLocaleDateString('pt-BR')}</strong></span>
                          : lic.status === 'active' && <span className="text-foreground">Sem expiração</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {lic.auth_user_id && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditing(lic)}
                          className="text-xs border-primary/40 text-primary hover:text-primary"
                        >
                          <SlidersHorizontal className="w-3 h-3 mr-1" /> Funções
                        </Button>
                      )}
                      {lic.proof_image_url && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            const ok = await openProof(lic.proof_image_url);
                            if (!ok) toast.error('Não foi possível abrir o comprovante');
                          }}
                          className="text-xs"
                        >
                          <Eye className="w-3 h-3 mr-1" /> Comprovante
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Activation Controls */}
                  {lic.status === 'pending' && (
                    <div className="mt-3 pt-3 border-t border-border flex flex-wrap items-end gap-2">
                      <div className="flex-1 min-w-[200px]">
                        <label className="text-[10px] text-muted-foreground block mb-1">Senha para o usuário</label>
                        <Input
                          type="text"
                          placeholder="Mín. 6 caracteres"
                          value={passwordInputs[lic.id] || ''}
                          onChange={(e) => setPasswordInputs(prev => ({ ...prev, [lic.id]: e.target.value }))}
                          className="h-8 text-xs"
                        />
                      </div>
                      <Button
                        size="sm"
                        onClick={() => activateLicense(lic)}
                        disabled={activating === lic.id}
                        className="bg-green-600 hover:bg-green-500 text-white"
                      >
                        {activating === lic.id ? (
                          <Loader2 className="w-3 h-3 animate-spin mr-1" />
                        ) : (
                          <UserPlus className="w-3 h-3 mr-1" />
                        )}
                        Ativar Licença
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {editing && <CapabilityEditor license={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
