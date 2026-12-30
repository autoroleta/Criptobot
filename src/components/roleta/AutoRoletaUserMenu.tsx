import { useCallback, useEffect, useMemo, useState } from 'react';
import { Home, Loader2, LogOut, Mail, Phone, Save, Send, SlidersHorizontal, TrendingUp, UserRound } from 'lucide-react';
import { FASTPLAY_BOT_LABEL, FASTPLAY_BOT_PATH } from '@/lib/fastplayBot';
import { TelegramNotifyDialog } from './TelegramNotifyDialog';
import { SimScriptEditor } from '@/components/admin/SimScriptEditor';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ExtensionSettings } from './ExtensionSettings';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { useCurrency } from '@/lib/currency';

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome.').max(100, 'Nome muito longo.'),
  phone: z.string().transform((value) => value.replace(/\D/g, '')).refine((value) => value.length === 10 || value.length === 11, 'Informe um telefone válido com DDD.'),
});

type Props = {
  userId: string;
  onSignedOut: () => void;
};

function formatPhone(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function initials(name: string, email: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean).slice(0, 2);
  if (parts.length > 0) return parts.map((part) => part.charAt(0).toUpperCase()).join('');
  return email.charAt(0).toUpperCase() || 'U';
}

export function AutoRoletaUserMenu({ userId, onSignedOut }: Props) {
  const navigate = useNavigate();
  const [profileOpen, setProfileOpen] = useState(false);
  const [telegramOpen, setTelegramOpen] = useState(false);
  const [ajustesOpen, setAjustesOpen] = useState(false);
  const [influencerId, setInfluencerId] = useState<string | null>(null);
  const isInfluencer = influencerId === userId;
  const canOpenSettings = isInfluencer || userId === '98589cf1-9e39-4d2a-9239-78675bd8cf57';
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [onewinId, setOnewinId] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState('');

  const [license, setLicense] = useState<{ type: string; days: number | null } | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    const [{ data: authData }, { data: profile }, { data: lic }, { data: access }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from('autoroleta_profiles').select('name, phone').eq('user_id', userId).maybeSingle(),
      supabase.from('roleta_licenses').select('plan, expires_at, status').eq('auth_user_id', userId).eq('status', 'active').order('activated_at', { ascending: false }).limit(1).maybeSingle(),
      supabase.rpc('get_operai_access'),
    ]);
    const { data: idRow } = await supabase.from('operai_1win_id_integrations').select('onewin_profile_id').eq('user_id', userId).maybeSingle();
    setOnewinId(idRow?.onewin_profile_id ?? '');
    setEmail(authData.user?.email ?? '');
    setName(profile?.name ?? (typeof authData.user?.user_metadata?.name === 'string' ? authData.user.user_metadata.name : ''));
    setPhone(formatPhone(profile?.phone ?? (typeof authData.user?.user_metadata?.phone === 'string' ? authData.user.user_metadata.phone : '')));
    const daysLeft = (iso: string | null | undefined) => iso ? Math.max(0, Math.ceil((new Date(iso).getTime() - Date.now()) / 864e5)) : null;
    const planNames: Record<string, string> = { mensal: 'Mensal', anual: 'Anual', vitalicio: 'Vitalícia' };
    const acc = (access ?? {}) as { trial_ends_at?: string | null };
    if (lic && (!lic.expires_at || new Date(lic.expires_at).getTime() > Date.now())) {
      setLicense({ type: planNames[lic.plan as string] ?? String(lic.plan), days: lic.plan === 'vitalicio' ? null : daysLeft(lic.expires_at) });
    } else if (acc.trial_ends_at) {
      setLicense({ type: 'Liberada', days: daysLeft(acc.trial_ends_at) });
    } else {
      setLicense({ type: 'Sem licença', days: 0 });
    }
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  useEffect(() => {
    let alive = true;
    (supabase as any).rpc('am_i_influencer').then(({ data }: { data: unknown }) => {
      if (alive) setInfluencerId(data === true ? userId : null);
    });
    return () => { alive = false; };
  }, [userId]);

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = profileSchema.safeParse({ name, phone });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Confira seus dados.');
      return;
    }
    setSaving(true);
    setError('');
    const { error: profileError } = await supabase.from('autoroleta_profiles').upsert({
      user_id: userId,
      name: parsed.data.name,
      phone: parsed.data.phone,
    }, { onConflict: 'user_id' });
    if (!profileError) {
      await supabase.auth.updateUser({ data: { name: parsed.data.name, phone: parsed.data.phone } });
      setName(parsed.data.name);
      setPhone(formatPhone(parsed.data.phone));
      setProfileOpen(false);
      toast.success('Perfil atualizado.');
    } else {
      setError(profileError.code === '23505' ? 'Este telefone já está vinculado a outra conta.' : 'Não foi possível atualizar seu perfil.');
    }
    setSaving(false);
  };

  const signOut = async () => {
    setSigningOut(true);
    const { error: signOutError } = await supabase.auth.signOut();
    setSigningOut(false);
    if (signOutError) {
      toast.error('Não foi possível sair. Tente novamente.');
      return;
    }
    onSignedOut();
  };

  const avatarText = useMemo(() => initials(name, email), [email, name]);
  const accountName = name.trim() || email.split('@')[0] || 'Minha conta';
  const { currency, setCurrency } = useCurrency();

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="h-10 max-w-44 gap-2 px-2" aria-label="Abrir menu da conta">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/10 font-mono text-xs font-bold text-primary">{avatarText}</span>
            <span className="hidden min-w-0 text-left xl:block">
              <span className="block truncate text-xs font-semibold">{accountName}</span>
              <span className="block text-[10px] text-muted-foreground">Minha conta</span>
            </span>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="roleta-theme w-72 border-border bg-popover text-popover-foreground">
          <DropdownMenuLabel className="py-2.5">
            <span className="block truncate text-sm">{accountName}</span>
             <span className="mt-0.5 block truncate text-xs font-normal text-muted-foreground">{email || 'Conta CripToBot'}</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <div className="flex items-center justify-between gap-2 px-2 py-2">
            <span className="text-xs text-muted-foreground">Exibir valores em</span>
            <div className="flex rounded-full bg-surface-muted p-0.5" aria-label="Selecionar moeda de exibição">
              <Button type="button" size="sm" variant={currency === 'BRL' ? 'default' : 'ghost'} className="h-6 rounded-full px-2.5 text-xs" onClick={(event) => { event.preventDefault(); void setCurrency('BRL'); }}>R$</Button>
              <Button type="button" size="sm" variant={currency === 'USD' ? 'default' : 'ghost'} className="h-6 rounded-full px-2.5 text-xs" onClick={(event) => { event.preventDefault(); void setCurrency('USD'); }}>US$</Button>
            </div>
          </div>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="gap-2 py-2.5" onSelect={() => setProfileOpen(true)}>
            <UserRound className="h-4 w-4" /> Ver meu perfil
          </DropdownMenuItem>
          {canOpenSettings && (
            <DropdownMenuItem className="gap-2 py-2.5" onSelect={() => setAjustesOpen(true)}>
              <SlidersHorizontal className="h-4 w-4" /> Ajustes
            </DropdownMenuItem>
          )}
          <DropdownMenuItem className="gap-2 py-2.5" onSelect={() => setTelegramOpen(true)}>
            <Send className="h-4 w-4" /> Avisos no Telegram
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2 py-2.5" onSelect={() => navigate('/')}>
            <Home className="h-4 w-4" /> Página inicial
          </DropdownMenuItem>
          <DropdownMenuItem className="gap-2 py-2.5 font-semibold text-amber-500 focus:text-amber-500" onSelect={() => navigate(FASTPLAY_BOT_PATH)}>
            <TrendingUp className="h-4 w-4" /> {FASTPLAY_BOT_LABEL}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="gap-2 py-2.5 text-destructive focus:text-destructive" disabled={signingOut} onSelect={() => void signOut()}>
            {signingOut ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogOut className="h-4 w-4" />} Sair da conta
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={profileOpen} onOpenChange={(open) => !saving && setProfileOpen(open)}>
        <DialogContent className="roleta-theme w-[calc(100%-24px)] max-w-md border-primary/35 bg-background text-foreground">
          <DialogHeader>
            <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-full border border-primary/40 bg-primary/10 font-mono text-sm font-bold text-primary">{avatarText}</div>
            <DialogTitle className="font-display text-xl">Meu perfil</DialogTitle>
            <DialogDescription>Confira e atualize seus dados pessoais.</DialogDescription>
          </DialogHeader>
          {loading ? (
            <div className="flex min-h-48 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ) : (
            <form className="space-y-4" onSubmit={(event) => void saveProfile(event)} noValidate>
              {license && (
                <div className="grid grid-cols-2 gap-2 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
                  <div><p className="text-xs text-muted-foreground">Tipo de licença</p><p className="font-semibold">{license.type}</p></div>
                  {license.type === 'Liberada'
                    ? <div><p className="text-xs text-muted-foreground">Situação</p><p className="font-semibold">{license.days === 0 ? 'Expirada' : 'Liberada'}</p></div>
                    : <div><p className="text-xs text-muted-foreground">Dias restantes</p><p className="font-semibold">{license.days === null ? 'Para sempre' : license.days === 0 ? 'Expirada' : `${license.days} ${license.days === 1 ? 'dia' : 'dias'}`}</p></div>}
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="profile-name">Nome</Label>
                <div className="relative"><UserRound className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input id="profile-name" className="pl-10" autoComplete="name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} /></div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-phone">Telefone</Label>
                <div className="relative"><Phone className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input id="profile-phone" className="pl-10" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(event) => setPhone(formatPhone(event.target.value))} /></div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="profile-email">E-mail</Label>
                <div className="relative"><Mail className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input id="profile-email" className="pl-10" type="email" value={email} readOnly aria-readonly="true" /></div>
                <p className="text-xs text-muted-foreground">O e-mail identifica sua conta e não pode ser alterado aqui.</p>
              <div className="space-y-1.5">
                <Label htmlFor="profile-1win-id">ID 1win</Label>
                <Input id="profile-1win-id" value={onewinId || 'Informe seu ID 1win na integração da conta'} readOnly aria-readonly="true" />
              </div>
              </div>
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? <Loader2 className="animate-spin" /> : <Save />} {saving ? 'Salvando...' : 'Salvar alterações'}
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <TelegramNotifyDialog open={telegramOpen} onOpenChange={setTelegramOpen} userId={userId} />

      <Dialog open={canOpenSettings && ajustesOpen} onOpenChange={setAjustesOpen}>
        <DialogContent className="roleta-theme max-h-[85vh] w-[calc(100%-24px)] max-w-2xl overflow-y-auto border-border bg-background text-foreground">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">Ajustes</DialogTitle>
            <DialogDescription>O Real Simulado usa uma banca virtual e não envia apostas à 1win.</DialogDescription>
          </DialogHeader>
          <Tabs key={userId} defaultValue="extensao" className="min-w-0">
            <TabsList className="flex w-full" aria-label="Ajustes do Real Simulado">
              <TabsTrigger className="flex-1" value="extensao">Extensão</TabsTrigger>
              {isInfluencer && <TabsTrigger className="flex-1" value="roteiro">Roteiro</TabsTrigger>}
            </TabsList>
            {isInfluencer && (
              <TabsContent value="roteiro" forceMount className="mt-4 data-[state=inactive]:hidden">
                <SimScriptEditor userId={userId} variant="self" />
              </TabsContent>
            )}
            <TabsContent value="extensao" className="mt-4">
              <ExtensionSettings />
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </>
  );
}
