import { useEffect, useState } from 'react';
import { z } from 'zod';
import { CheckCircle2, Eye, EyeOff, Loader2, MessageCircle, ShieldCheck, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { AutoRoletaMark } from '@/components/roleta/AutoRoletaLogo';
import { Link } from 'react-router-dom';

const registrationSchema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome.').max(100, 'Nome muito longo.'),
  phone: z.string().transform((value) => value.replace(/\D/g, '')).refine((value) => value.length === 10 || value.length === 11, 'Informe um telefone válido com DDD.'),
  email: z.string().trim().email('Informe um e-mail válido.').max(254, 'E-mail muito longo.'),
  password: z.string().min(6, 'A senha precisa ter pelo menos 6 caracteres.').max(128, 'Senha muito longa.'),
  whatsappSupportOptIn: z.boolean(),
  verifyChannel: z.literal('whatsapp'),
});

export type AutoRoletaRegistration = z.infer<typeof registrationSchema>;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRegister: (data: AutoRoletaRegistration) => Promise<{ ok: boolean; message?: string; code?: string }>;
  initialEmail?: string;
  onLogin?: (email: string) => void;
  /** ID da corretora já verificado (lead vindo do funil). Mostrado como confirmação no topo. */
  prefillOnewinId?: string;
};

// Quem digita/cola com o código do país (55...) teria o número cortado em 11
// dígitos e o código iria para um WhatsApp errado. Remove o 55 inicial.
export function normalizeBrPhoneDigits(value: string) {
  let digits = value.replace(/\D/g, '');
  if (digits.length >= 12 && digits.startsWith('55')) digits = digits.slice(2);
  return digits.slice(0, 11);
}

function formatPhone(value: string) {
  const digits = normalizeBrPhoneDigits(value);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

type Field = 'name' | 'phone' | 'email' | 'password';
const serverFields: Record<string, Field> = { email_taken: 'email', invalid_phone: 'phone', phone_taken: 'phone', weak_password: 'password', wrong_password: 'password' };

export function AutoRoletaRegisterModal({ open, onOpenChange, onRegister, prefillOnewinId, initialEmail, onLogin }: Props) {
  const [values, setValues] = useState({ name: '', phone: '', email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [serverError, setServerError] = useState<{ field: Field; message: string }>();
  const brokerId = (prefillOnewinId ?? '').replace(/\D/g, '');
  const hasBrokerId = brokerId.length >= 5;
  useEffect(() => {
    if (open) {
      if (initialEmail) setValues(v => ({ ...v, email: initialEmail.trim() }));
      return;
    }
    setShowPassword(false);
    setValues(v => ({ ...v, password: '' }));
    setTouched({});
    setServerError(undefined);
    setError('');
  }, [open, initialEmail]);

  const parsed = registrationSchema.safeParse({ ...values, whatsappSupportOptIn: true, verifyChannel: 'whatsapp' });
  const errors: Partial<Record<Field, string>> = {};
  if (!parsed.success) for (const issue of parsed.error.issues) {
    const field = issue.path[0] as Field;
    if (touched[field]) errors[field] ??= issue.message;
  }
  if (serverError) errors[serverError.field] = serverError.message;
  const update = (field: Field, value: string) => {
    setValues(v => ({ ...v, [field]: field === 'phone' ? formatPhone(value) : value }));
    if (serverError?.field === field) setServerError(undefined);
    setError('');
  };
  const input = (field: Field, hint?: string) => ({
    id: `register-${field}`, name: field, value: values[field], required: true, readOnly: busy,
    onBlur: () => setTouched(t => ({ ...t, [field]: true })),
    onChange: (event: React.ChangeEvent<HTMLInputElement>) => update(field, event.target.value),
    'aria-invalid': !!errors[field],
    'aria-describedby': [hint, errors[field] && `register-${field}-error`].filter(Boolean).join(' ') || undefined,
    className: 'h-11 text-base aria-[invalid=true]:border-destructive',
  });
  const feedback = (field: Field) => errors[field] && <p role="alert" id={`register-${field}-error`} className="text-sm text-destructive">{errors[field]}</p>;
  const focus = (field: Field) => requestAnimationFrame(() => document.getElementById(`register-${field}`)?.focus());
  const login = () => { onOpenChange(false); onLogin?.(values.email.trim()); };
  const suggestion = /@(gmial|gmai|gmal|gnail)\.com$/i.test(values.email.trim()) ? values.email.trim().replace(/@.*$/, '@gmail.com') : '';

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setTouched({ name: true, phone: true, email: true, password: true });
    if (!parsed.success) { focus(parsed.error.issues[0].path[0] as Field); return; }
    setBusy(true);
    setError('');
    setServerError(undefined);
    try {
      const result = await onRegister(parsed.data);
      if (!result.ok) {
        const field = serverFields[result.code ?? ''];
        const message = result.message ?? 'Não foi possível criar sua conta. Tente novamente.';
        if (field) { setServerError({ field, message }); focus(field); }
        else setError(message);
      }
    } catch {
      setError('Não foi possível concluir o cadastro. Confira sua conexão e tente novamente.');
    } finally { setBusy(false); }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
      <DialogContent className="roleta-theme max-h-[calc(100dvh-24px)] w-[calc(100%-24px)] max-w-md overflow-y-auto rounded-2xl border-border/60 bg-background p-6 font-sans text-foreground">
        <DialogHeader className="items-center space-y-1.5 text-center">
          <AutoRoletaMark className="mb-1 h-11 w-11" />
          <DialogTitle className="font-display text-2xl font-bold tracking-tight">Crie sua conta</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">Etapa 1 de 2 · Seus dados de acesso ao CripToBot</DialogDescription>
          <button type="button" disabled={busy} className="min-h-11 text-sm font-medium text-primary underline underline-offset-4" onClick={login}>Já tenho conta. Entrar</button>
        </DialogHeader>

        {hasBrokerId && (
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-success/30 bg-success/10 p-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-success/20 text-success">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold leading-tight text-foreground">Conta da corretora reconhecida</p>
              <p className="mt-0.5 text-sm leading-tight text-muted-foreground">
                ID <span className="font-semibold tabular-nums tracking-wide text-foreground">{brokerId}</span>
              </p>
            </div>
          </div>
        )}

        <form noValidate className="space-y-4" onSubmit={submit} aria-busy={busy}>
          <div className="space-y-1.5">
            <Label htmlFor="register-name">Nome</Label>
            <Input {...input('name')} autoComplete="name" maxLength={100} autoCapitalize="words" />
            {feedback('name')}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="register-phone">WhatsApp com DDD</Label>
            <Input {...input('phone', 'phone-tip')} type="tel" inputMode="tel" autoComplete="tel" placeholder="(11) 99999-9999" />
            {feedback('phone')}
            <p id="phone-tip" className="flex items-start gap-1.5 text-xs leading-4 text-muted-foreground"><MessageCircle className="mt-0.5 h-3 w-3 shrink-0 text-primary" />Você vai receber um código de 6 dígitos neste número para confirmar a conta.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="register-email">E-mail</Label>
            <Input {...input('email')} type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} placeholder="voce@email.com" />
            {feedback('email')}
            {serverError?.field === 'email' && <button type="button" onClick={login} className="min-h-11 text-sm text-primary underline">Entrar com este e-mail</button>}
            {suggestion && <button type="button" disabled={busy} onClick={() => update('email', suggestion)} className="min-h-11 max-w-full break-all text-left text-sm text-primary underline">Usar {suggestion}?</button>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="register-password">Senha</Label>
            <div className="relative">
              <Input {...input('password', 'password-tip')} type={showPassword ? 'text' : 'password'} autoComplete="new-password" autoCapitalize="none" spellCheck={false} maxLength={128} className="h-11 pr-11 text-base aria-[invalid=true]:border-destructive" />
              <Button type="button" variant="ghost" size="icon" aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setShowPassword((current) => !current)} className="absolute right-0 top-0 h-11 w-11 text-muted-foreground">
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
            </div>
            <p id="password-tip" className={values.password.length >= 6 ? 'text-xs text-success' : 'text-xs text-muted-foreground'}>{values.password.length >= 6 ? '✓ Mínimo de 6 caracteres atingido' : 'Use pelo menos 6 caracteres.'}</p>
            {feedback('password')}
          </div>

          {error && <p role="alert" className="text-center text-sm font-medium text-destructive">{error}</p>}

          <Button type="submit" className="h-12 w-full text-base font-semibold" disabled={busy}>
            {busy ? <Loader2 className="animate-spin" /> : <UserPlus />}
            {busy ? 'Criando conta…' : 'Criar conta e receber código'}
          </Button>

          <label htmlFor="register-whatsapp-opt-in" className="flex cursor-pointer items-start gap-2.5 rounded-lg bg-muted/30 p-2.5">
            <Checkbox id="register-whatsapp-opt-in" checked disabled className="mt-0.5" />
            <span className="text-[11px] leading-4 text-muted-foreground">Quero receber pelo WhatsApp mensagens de suporte, atendimento e avisos da minha conta no CripToBot. Você pode sair a qualquer momento respondendo SAIR.</span>
          </label>

          <p className="flex items-center justify-center gap-1 text-center text-[11px] leading-4 text-muted-foreground">
            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
            Ao criar a conta, você aceita os <Link to="/termos" className="underline underline-offset-2 hover:text-foreground">Termos</Link> e a <Link to="/privacidade" className="underline underline-offset-2 hover:text-foreground">Privacidade</Link>.
          </p>
        </form>
      </DialogContent>
    </Dialog>
  );
}
