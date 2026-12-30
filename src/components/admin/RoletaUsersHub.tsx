import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Users, Search, Loader2, Check, RefreshCw, Ban, Key, History, Mail, Phone, Calendar, CreditCard, Unlink } from 'lucide-react';
import { toast } from 'sonner';
import { normalizePhone, formatPhoneBR } from '@/lib/phone';
import { recordManualOrder } from '@/lib/manualOrder';
import { fetchAdminUsage } from '@/lib/adminUsage';
import { RoletaUserPlays } from '@/components/admin/RoletaUserPlays';
import { cn } from '@/lib/utils';
import { edgeErrorMessage } from '@/lib/edgeError';


type Plan = 'mensal' | 'anual' | 'vitalicio';

interface UnifiedUser {
  phone: string;
  name: string | null;
  email: string | null;
  signalsUsed: number | null;
  licenseId: string | null;
  authUserId: string | null;
  plan: string | null;
  status: string | null;
  expiresAt: string | null;
  registeredAt: string | null;
  createdAt: string;
}

export function RoletaUsersHub() {
  const [users, setUsers] = useState<UnifiedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'pending' | 'sem'>('all');
  const [selected, setSelected] = useState<UnifiedUser | null>(null);
  const [plan, setPlan] = useState<Plan>('mensal');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [playsUser, setPlaysUser] = useState<UnifiedUser | null>(null);
  const [unlinking, setUnlinking] = useState<string | null>(null);

  const disconnect1win = async (u: UnifiedUser) => {
    if (!u.authUserId) { toast.error('Este usuário não tem conta no OperAI.'); return; }
    if (!window.confirm(`Desconectar a conta 1win de ${u.name || u.email || u.phone}? O Modo Real dele será desligado.`)) return;
    setUnlinking(u.authUserId);
    const { error } = await supabase.functions.invoke('admin-1win-disconnect', { body: { user_id: u.authUserId } });
    setUnlinking(null);
    if (error) { toast.error(await edgeErrorMessage(error, 'Não foi possível desconectar.')); return; }
    toast.success('Conta 1win desconectada deste usuário.');
  };

  const fetchAll = async () => {
    setLoading(true);
    const [licRes, leadList, orderRes, profileRes] = await Promise.all([
      supabase.from('roleta_licenses').select('*, auth_user_id, registered_at').order('created_at', { ascending: false }),
      fetchAdminUsage(),
      supabase.from('cakto_orders').select('customer_name, customer_phone, customer_email, created_at').order('created_at', { ascending: false }),
      supabase.from('autoroleta_profiles').select('user_id, name, phone, email, created_at').order('created_at', { ascending: false }),
    ]);

    // prefer the most complete name available for a phone
    const bestName = (a?: string | null, b?: string | null) => {
      const clean = (v?: string | null) => (v || '').trim();
      const A = clean(a), B = clean(b);
      if (/^Cliente\s/i.test(A) && B) return B;
      if (/^Cliente\s/i.test(B) && A) return A;
      return B.length > A.length ? B : A || B || null;
    };


    const map = new Map<string, UnifiedUser>();

    (profileRes.data || []).forEach((profile) => {
      const phone = normalizePhone(profile.phone);
      if (!phone) return;
      map.set(phone, {
        phone,
        name: profile.name,
        email: profile.email,
        signalsUsed: null,
        licenseId: null,
        authUserId: profile.user_id,
        plan: null,
        status: null,
        expiresAt: null,
        registeredAt: profile.created_at,
        createdAt: profile.created_at,
      });
    });

    (leadList || []).forEach((l: any) => {
      const phone = normalizePhone(l.phone);
      if (!phone) return;


      const prev = map.get(phone);
      map.set(phone, {
        phone,
        name: bestName(prev?.name, l.name),
        email: prev?.email || l.email || null,
        signalsUsed: Math.max(prev?.signalsUsed ?? 0, l.signals_used ?? 0),
        licenseId: prev?.licenseId ?? null,
        authUserId: prev?.authUserId ?? null,
        plan: prev?.plan ?? null,
        status: prev?.status ?? null,
        expiresAt: prev?.expiresAt ?? null,
        registeredAt: prev?.registeredAt ?? null,
        createdAt: prev?.createdAt || l.created_at,
      });
    });

    (licRes.data || []).forEach((lic: any) => {
      const phone = normalizePhone(lic.phone);
      if (!phone) return;

      const prev = map.get(phone);
      // keep the most relevant license (active wins, else most recent)
      if (prev?.status === 'active' && lic.status !== 'active') {
        map.set(phone, { ...prev });
        return;
      }
      map.set(phone, {
        phone,
        name: prev?.name || null,
        email: prev?.email || lic.email || null,
        signalsUsed: prev?.signalsUsed ?? null,
        licenseId: lic.id,
        authUserId: lic.auth_user_id || prev?.authUserId || null,
        plan: lic.plan,
        status: lic.status,
        expiresAt: lic.expires_at,
        registeredAt: lic.registered_at || prev?.registeredAt || null,
        createdAt: prev?.createdAt || lic.created_at,
      });
    });

    (orderRes.data || []).forEach((o: any) => {
      const phone = normalizePhone(o.customer_phone);
      if (!phone) return;
      const prev = map.get(phone);
      if (!prev) return;
      map.set(phone, {
        ...prev,
        name: o.customer_name ? bestName(prev.name, o.customer_name) : prev.name,
        email: prev.email || o.customer_email || null,
      });
    });


    setUsers(
      [...map.values()].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    );
    setLoading(false);
  };

  useEffect(() => { fetchAll(); }, []);

  const filtered = useMemo(() => {
    return users.filter((u) => {
      if (statusFilter === 'active' && u.status !== 'active') return false;
      if (statusFilter === 'pending' && u.status !== 'pending') return false;
      if (statusFilter === 'sem' && u.status) return false;
      if (!search) return true;
      const s = search.toLowerCase();
      const digits = search.replace(/\D/g, '');
      if (digits && u.phone.includes(digits)) return true;
      if (digits && normalizePhone(digits).length && u.phone.includes(normalizePhone(digits))) return true;
      if ((u.email || '').toLowerCase().includes(s)) return true;
      return (u.name || '').toLowerCase().includes(s);

    });
  }, [users, search, statusFilter]);

  const openUser = (u: UnifiedUser) => {
    setSelected(u);
    setPlan((u.plan as Plan) || 'mensal');
    setPassword('');
  };

  const grantLicense = async () => {
    if (!selected) return;
    if (password.length > 0 && password.length < 6) {
      toast.error('A senha precisa ter pelo menos 6 caracteres');
      return;
    }
    setSaving(true);
    try {
      let licenseId = selected.licenseId;
      if (licenseId) {
        const { error } = await supabase
          .from('roleta_licenses')
          .update({ plan, status: 'pending' })
          .eq('id', licenseId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from('roleta_licenses')
          .insert({ phone: selected.phone, plan, status: 'pending', amount_paid: 0 })
          .select('id')
          .single();
        if (error) throw error;
        licenseId = data.id;
      }

      const body: Record<string, unknown> = { license_id: licenseId };
      if (password.length >= 6) body.password = password;

      const { error: fnErr } = await supabase.functions.invoke('roleta-activate-license-v2', { body });
      if (fnErr) throw new Error(await edgeErrorMessage(fnErr, 'Erro ao liberar licença'));

      const price = await recordManualOrder({
        phone: selected.phone,
        plan,
        licenseId,
        customerName: selected.name,
      });

      toast.success(`Licença ${plan} liberada para ${selected.phone} · R$ ${price.toFixed(2)} lançado no financeiro`);
      setSelected(null);
      fetchAll();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao liberar licença');
    } finally {
      setSaving(false);
    }
  };


  const revokeLicense = async () => {
    if (!selected?.licenseId) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from('roleta_licenses')
        .update({ status: 'expired' })
        .eq('id', selected.licenseId);
      if (error) throw error;
      toast.success('Acesso revogado');
      setSelected(null);
      fetchAll();
    } catch (err: any) {
      toast.error(err.message || 'Erro ao revogar');
    } finally {
      setSaving(false);
    }
  };

  const statusBadge = (status: string | null) => {
    if (status === 'active') return <Badge variant="outline" className="border-green-500/50 text-green-400">Ativo</Badge>;
    if (status === 'pending') return <Badge variant="outline" className="border-amber-500/50 text-amber-400">Pendente</Badge>;
    if (status === 'expired') return <Badge variant="outline" className="border-muted-foreground/40 text-muted-foreground">Expirado</Badge>;
    return <Badge variant="outline" className="border-border text-muted-foreground">Sem licença</Badge>;
  };

  const totals = {
    all: users.length,
    active: users.filter((u) => u.status === 'active').length,
    sem: users.filter((u) => !u.status).length,
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl sm:text-2xl font-bold text-primary flex items-center gap-2">
          <Users className="w-5 h-5" /> Todos os usuários
        </h1>
        <Button variant="outline" size="sm" onClick={fetchAll} disabled={loading}>
          <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
          Atualizar
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <Card className="bg-card border-border"><CardContent className="p-4">
          <p className="text-xs text-muted-foreground">Total</p>
          <p className="text-2xl font-bold">{totals.all}</p>
        </CardContent></Card>
        <Card className="bg-card border-border"><CardContent className="p-4">
          <p className="text-xs text-muted-foreground">Com acesso ativo</p>
          <p className="text-2xl font-bold text-green-400">{totals.active}</p>
        </CardContent></Card>
        <Card className="bg-card border-border"><CardContent className="p-4">
          <p className="text-xs text-muted-foreground">Sem licença</p>
          <p className="text-2xl font-bold">{totals.sem}</p>
        </CardContent></Card>
      </div>

      <Card className="bg-card border-border">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Key className="w-4 h-4 text-amber-400" /> Clique em um usuário para liberar ou alterar a licença
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2 items-center">
            {([['all', 'Todos'], ['active', 'Ativos'], ['pending', 'Pendentes'], ['sem', 'Sem licença']] as const).map(([id, label]) => (
              <Button
                key={id}
                size="sm"
                variant={statusFilter === id ? 'default' : 'outline'}
                onClick={() => setStatusFilter(id as any)}
                className="text-xs"
              >
                {label}
              </Button>
            ))}
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Buscar por nome ou telefone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 h-9"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>
          ) : filtered.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">Nenhum usuário encontrado</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((u) => (
                <Card
                  key={u.phone}
                  onClick={() => openUser(u)}
                  className="bg-card border-border cursor-pointer transition-colors hover:border-primary/30 hover:bg-muted/20"
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-foreground truncate">{u.name || 'Sem nome'}</p>
                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
                          <Phone className="w-3 h-3 shrink-0" />
                          <span className="font-mono">{formatPhoneBR(u.phone)}</span>
                        </div>
                      </div>
                      {statusBadge(u.status)}
                    </div>

                    {u.email && (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Mail className="w-3 h-3 shrink-0" />
                        <span className="truncate">{u.email}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-md bg-muted/40 border border-border p-2">
                        <p className="text-muted-foreground mb-0.5">Plano</p>
                        <p className="font-medium capitalize text-foreground">{u.plan || '—'}</p>
                      </div>
                      <div className="rounded-md bg-muted/40 border border-border p-2">
                        <p className="text-muted-foreground mb-0.5">Jogadas grátis</p>
                        <p className="font-medium text-foreground">{u.signalsUsed != null ? u.signalsUsed : '—'}</p>
                      </div>
                      <div className="rounded-md bg-muted/40 border border-border p-2">
                        <p className="text-muted-foreground mb-0.5">Validade</p>
                        <p className="font-medium text-foreground">
                          {u.plan === 'vitalicio' && u.status === 'active'
                            ? 'Para sempre'
                            : u.expiresAt
                            ? new Date(u.expiresAt).toLocaleDateString('pt-BR')
                            : '—'}
                        </p>
                      </div>
                      <div className="rounded-md bg-muted/40 border border-border p-2">
                        <p className="text-muted-foreground mb-0.5">Cadastro</p>
                        <p className="font-medium text-foreground">
                          {(() => {
                            const d = u.registeredAt || u.createdAt;
                            if (!d) return '—';
                            const dt = new Date(d);
                            if (isNaN(dt.getTime())) return '—';
                            return `${dt.toLocaleDateString('pt-BR')} ${dt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
                          })()}
                        </p>
                      </div>

                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 text-xs"
                        onClick={(e) => { e.stopPropagation(); setPlaysUser(u); }}
                      >
                        <History className="w-3.5 h-3.5 mr-1" /> Jogadas
                      </Button>
                      {u.authUserId && (
                        <Button size="sm" variant="outline" className="flex-1 text-xs" disabled={unlinking === u.authUserId}
                          onClick={(e) => { e.stopPropagation(); void disconnect1win(u); }}>
                          {unlinking === u.authUserId ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Unlink className="w-3.5 h-3.5 mr-1" />} Desconectar 1win
                        </Button>
                      )}
                      <Button
                        size="sm"
                        className={cn(
                          'flex-1 text-xs',
                          u.status === 'active'
                            ? 'bg-amber-600 hover:bg-amber-500 text-white'
                            : 'bg-green-600 hover:bg-green-500 text-white'
                        )}
                        onClick={(e) => { e.stopPropagation(); openUser(u); }}
                      >
                        <Key className="w-3.5 h-3.5 mr-1" />
                        {u.status === 'active' ? 'Alterar' : 'Liberar'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {playsUser && (
        <RoletaUserPlays
          open={!!playsUser}
          onOpenChange={(o) => !o && setPlaysUser(null)}
          phone={playsUser.phone}
          name={playsUser.name}
          authUserId={playsUser.authUserId}
        />
      )}

      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{selected?.name || 'Usuário'} · {selected?.phone}</DialogTitle>
          </DialogHeader>
          {selected?.email && (
            <p className="text-sm text-muted-foreground -mt-2">{selected.email}</p>
          )}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm">
              Situação atual: {statusBadge(selected?.status ?? null)}
            </div>

            {selected?.authUserId && (
              <div className="rounded-md bg-green-500/10 border border-green-500/30 p-3 text-sm text-green-400">
                Usuário já tem conta. A senha cadastrada será mantida.
              </div>
            )}

            <div>
              <label className="text-xs text-muted-foreground block mb-1">Plano</label>
              <select
                value={plan}
                onChange={(e) => setPlan(e.target.value as Plan)}
                className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm"
              >
                <option value="mensal">Mensal</option>
                <option value="anual">Anual</option>
                <option value="vitalicio">Vitalício</option>
              </select>
            </div>

            <div>
              <label className="text-xs text-muted-foreground block mb-1">Senha de acesso (opcional)</label>
              <Input
                placeholder="Deixe em branco para manter a senha atual"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-9"
              />
              <p className="text-[11px] text-muted-foreground mt-1">
                Se ele já tem conta, a senha atual é mantida. Preencha apenas para definir uma senha nova.
              </p>
            </div>


            <div className="flex gap-2">
              <Button
                onClick={grantLicense}
                disabled={saving}
                className="flex-1 bg-green-600 hover:bg-green-500 text-white"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Check className="w-4 h-4 mr-1" />}
                Liberar acesso
              </Button>
              {selected?.licenseId && selected?.status === 'active' && (
                <Button variant="outline" onClick={revokeLicense} disabled={saving} className="border-destructive/50 text-destructive">
                  <Ban className="w-4 h-4 mr-1" /> Revogar
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
