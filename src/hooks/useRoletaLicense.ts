import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { getOrCreateDeviceId, ensureDeviceId, getFingerprint } from '@/lib/deviceFingerprint';
import { normalizePhone, normalizeAccountPhone } from '@/lib/phone';
import { toast } from 'sonner';


const TRIAL_LIMIT = 3;
const INITIAL_AUTH_TIMEOUT_MS = 5000;
const LOGIN_REQUEST_TIMEOUT_MS = 12000;

type LoginFailureCode = 'invalid_credentials' | 'rate_limited' | 'service_unavailable';

class LoginFailure extends Error {
  code: LoginFailureCode;

  constructor(code: LoginFailureCode) {
    super(code);
    this.name = 'LoginFailure';
    this.code = code;
  }
}

function isTransientAuthError(error: unknown): boolean {
  const candidate = error as { message?: string; name?: string; status?: number } | null;
  const message = String(candidate?.message || '').toLowerCase();
  return candidate?.status === 0
    || (candidate?.status !== undefined && candidate.status >= 500)
    || ['fetch', 'network', 'timeout', 'demorou', 'aborted', 'connection'].some((term) => message.includes(term));
}

function withTimeout<T>(promise: PromiseLike<T>, timeoutMs: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => reject(new Error(message)), timeoutMs);
    Promise.resolve(promise).then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        window.clearTimeout(timer);
        reject(error);
      },
    );
  });
}

type UsageAction = 'get' | 'register_lead' | 'save_email' | 'sync_usage' | 'resolve_login' | 'resolve_login_email' | 'check_email' | 'bootstrap';

// Capability token do dispositivo (prova de posse do próprio registro)
const CAP_KEY = 'roleta_usage_cap_v1';
const getCapToken = () => localStorage.getItem(CAP_KEY) || undefined;
const setCapToken = (t?: string | null) => { if (t) localStorage.setItem(CAP_KEY, t); };

// Caminho seguro: todo acesso ao lead/uso passa pela Edge Function service-role.
async function invokeUsage(action: UsageAction, payload: Record<string, unknown> = {}) {
  const { data, error } = await supabase.functions.invoke('roleta-signal-usage', {
    body: { action, deviceId: getOrCreateDeviceId(), token: getCapToken(), ...payload },
  });
  if (error) throw error;
  const res = data as { record?: any; email?: string | null; token?: string | null; taken?: boolean };
  setCapToken(res?.token);
  return res;
}

// Migração graciosa: devices antigos ganham capability antes de ler/alterar
const NEEDS_PROOF: UsageAction[] = ['get', 'save_email', 'sync_usage'];

async function callUsage(action: UsageAction, payload: Record<string, unknown> = {}) {
  if (NEEDS_PROOF.includes(action) && !getCapToken()) {
    try { await invokeUsage('bootstrap'); } catch (e) { console.error('usage bootstrap failed', e); }
  }
  return invokeUsage(action, payload);
}



async function callTrialGuard(action: 'check' | 'consume') {
  const deviceId = await ensureDeviceId();
  const fingerprint = await getFingerprint();
  const phone = localStorage.getItem('roleta_phone') || undefined;
  // E-mail/nome também identificam a pessoa: trocar de navegador não zera o teste.
  const email =
    (phone ? localStorage.getItem(`roleta_email_${phone}`) : null) ||
    localStorage.getItem('roleta_email') ||
    undefined;
  const name = localStorage.getItem('roleta_name') || undefined;
  const { data, error } = await supabase.functions.invoke('roleta-trial-guard', {
    body: { action, deviceId, fingerprint, phone, email, name },
  });
  if (error) throw error;
  return data as { used: number; remaining: number; limit: number; blocked: boolean; allowed: boolean; reason?: string | null };
}


export function useRoletaLicense() {
  const [isLicensed, setIsLicensed] = useState(false);
  const [isTrial, setIsTrial] = useState(true);
  const [licensePlan, setLicensePlan] = useState<string | null>(null);
  const [licenseActivatedAt, setLicenseActivatedAt] = useState<string | null>(null);
  const [signalsUsed, setSignalsUsed] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [needsEmail, setNeedsEmail] = useState(false);
  const [phoneRegistered, setPhoneRegistered] = useState(() => !!localStorage.getItem('roleta_phone'));
  const loginPromiseRef = useRef<Promise<any> | null>(null);
  const showPhoneGate = !phoneRegistered && !user;

  // Telefone do usuário logado (localStorage ou prefixo do e-mail virtual)
  const getUserPhone = useCallback((u?: any): string | null => {
    const stored = localStorage.getItem('roleta_phone');
    if (stored) return stored;
    const authEmail = (u?.email as string) || '';
    const m = authEmail.match(/^(\d{10,15})@roleta\.app$/);
    return m ? normalizeAccountPhone(m[1]) : null;
  }, []);

  // Verifica se o usuário já tem e-mail salvo em alguma tabela
  const checkMissingEmail = useCallback(async (u: any) => {
    try {
      const phone = getUserPhone(u);
      if (phone && localStorage.getItem(`roleta_email_${phone}`)) {
        setNeedsEmail(false);
        return;
      }
      // e-mail real ja presente na conta de auth (nao sintetico)
      const authEmail = String(u?.email || '').toLowerCase();
      if (authEmail && !authEmail.endsWith('@roleta.app')) {
        if (phone) localStorage.setItem(`roleta_email_${phone}`, authEmail);
        setNeedsEmail(false);
        return;
      }

      const [licRes, leadRes] = await Promise.all([
        supabase.from('roleta_licenses').select('email').eq('auth_user_id', u.id).not('email', 'is', null).limit(1).maybeSingle(),
        phone ? callUsage('get', { phone }).catch(() => null) : Promise.resolve(null),
      ]);

      const licEmail = (licRes as any)?.data?.email as string | undefined;
      const leadEmail = (leadRes as any)?.record?.email as string | undefined;
      const found = licEmail || leadEmail;

      if (found) {
        if (phone) localStorage.setItem(`roleta_email_${phone}`, String(found).toLowerCase());
        setNeedsEmail(false);
        return;
      }

      // Se alguma consulta falhou (rede/indisponibilidade), nao pedir e-mail de novo
      if ((licRes as any)?.error || (phone && leadRes === null)) {
        setNeedsEmail(false);
        return;
      }
      setNeedsEmail(true);
    } catch (e) {
      console.error('check email failed', e);
      setNeedsEmail(false);
    }
  }, [getUserPhone]);


  const saveEmail = useCallback(async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!user) return;
    const phone = getUserPhone(user);
    const tasks: Promise<any>[] = [
      (supabase.from('roleta_licenses') as any).update({ email: cleanEmail }).eq('auth_user_id', user.id).is('email', null),
    ];
    if (phone) {
      tasks.push((supabase.from('roleta_licenses') as any).update({ email: cleanEmail }).eq('phone', phone).is('email', null));
    }
    await Promise.all(tasks);

    if (phone) {
      try {
        await callUsage('save_email', { phone, email: cleanEmail });
      } catch (e) {
        console.error('save email failed', e);
      }
      localStorage.setItem(`roleta_email_${phone}`, cleanEmail);
    }
    setNeedsEmail(false);
  }, [user, getUserPhone]);


  const signalsRemaining = Math.max(0, TRIAL_LIMIT - signalsUsed);
  const canGenerateSignal = isLicensed || signalsRemaining > 0;

  // Check auth state and license
  useEffect(() => {
    let active = true;
    let loadingFinished = false;

    const finishLoading = () => {
      if (!active || loadingFinished) return;
      loadingFinished = true;
      setIsLoading(false);
    };

    const checkLicense = async () => {
      setIsLoading(true);
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!active) return;

        if (session?.user) {
          setUser(session.user);
          void checkMissingEmail(session.user);
          // Check active license
          const { data: license } = await supabase
            .from('roleta_licenses')
            .select('*')
            .eq('auth_user_id', session.user.id)
            .eq('status', 'active')
            .maybeSingle();
          if (!active) return;

          if (license) {
            // Check expiration for monthly
            if (license.expires_at && new Date(license.expires_at) < new Date()) {
              setIsLicensed(false);
              setIsTrial(false);
              setLicensePlan(null);
              setLicenseActivatedAt(null);
            } else {
              setIsLicensed(true);
              setIsTrial(false);
              setLicensePlan(license.plan ?? null);
              setLicenseActivatedAt(license.activated_at ?? license.created_at ?? null);
            }
          } else {
            // Compra feita fora da sessão (ex.: migração de plano): tenta vincular
            // pelo telefone antes de concluir que não há licença.
            const phone = getUserPhone(session.user);
            if (phone) {
              try {
                await supabase.functions.invoke('roleta-link-license-v2', { body: { phone } });
                if (!active) return;
                const { data: relinked } = await supabase
                  .from('roleta_licenses')
                  .select('*')
                  .eq('auth_user_id', session.user.id)
                  .eq('status', 'active')
                  .maybeSingle();
                if (!active) return;
                if (relinked && (!relinked.expires_at || new Date(relinked.expires_at) > new Date())) {
                  setIsLicensed(true);
                  setIsTrial(false);
                  setLicensePlan(relinked.plan ?? null);
                  setLicenseActivatedAt(relinked.activated_at ?? relinked.created_at ?? null);
                  return;
                }
              } catch (e) {
                console.error('license relink failed', e);
              }
            }
            // Registered but no license: trial rules still apply (anti-fraud by device/IP/phone)
            try {
              const guard = await callTrialGuard('check');
              if (active) setSignalsUsed(Math.min(TRIAL_LIMIT, guard?.used ?? TRIAL_LIMIT));
            } catch (e) {
              console.error('trial guard check failed', e);
              // never block a paying-ready visitor because of a network hiccup
              if (active) setSignalsUsed(0);
            }
            if (!active) return;
            setIsLicensed(false);
            setIsTrial(true);
          }

        } else {
          // Trial mode - server-side anti-fraud check (device + fingerprint + IP + phone)
          try {
            const guard = await callTrialGuard('check');
            if (active) setSignalsUsed(Math.min(TRIAL_LIMIT, guard?.used ?? TRIAL_LIMIT));
          } catch (e) {
            console.error('trial guard check failed', e);
            if (active) setSignalsUsed(0);
          }
          if (!active) return;
          setUser(null);
          setLicensePlan(null);
          setLicenseActivatedAt(null);
          setIsLicensed(false);
          setIsTrial(true);
        }
      } catch (e) {
        console.error('initial license check failed', e);
      } finally {
        finishLoading();
      }
    };

    void checkLicense();
    const loadingTimeout = window.setTimeout(finishLoading, INITIAL_AUTH_TIMEOUT_MS);

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setUser(session.user);
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
        setIsLicensed(false);
        setIsTrial(true);
        setLicensePlan(null);
        setLicenseActivatedAt(null);
      }
    });

    return () => {
      active = false;
      window.clearTimeout(loadingTimeout);
      subscription.unsubscribe();
    };
  }, []);

  const incrementSignalUsage = useCallback(async () => {
    if (isLicensed) return true;

    let guard: { used: number; remaining: number; allowed: boolean; reason?: string | null } | null = null;
    try {
      guard = await callTrialGuard('consume');
    } catch (e) {
      console.error('trial guard consume failed', e);
      // fail-open: count locally instead of killing the experience
      setSignalsUsed((c) => Math.min(TRIAL_LIMIT, c + 1));
      return true;
    }

    if (!guard?.allowed) {
      setSignalsUsed(TRIAL_LIMIT);
      if (guard?.reason) {
        toast.error('Suas análises gratuitas já foram utilizadas', {
          description: 'Identificamos vários cadastros ligados a esta conta. Fale com o suporte para liberar o acesso.',
          duration: 8000,
        });
      }
      setShowSubscriptionModal(true);
      return false;
    }


    const newCount = Math.min(TRIAL_LIMIT, guard.used);
    setSignalsUsed(newCount);

    // keep the lead table in sync (used by admin dashboards)
    try {
      await callUsage('sync_usage', { signalsUsed: newCount, phone: localStorage.getItem('roleta_phone') || undefined });
    } catch (e) {
      console.error('sync usage failed', e);
    }

    if (newCount >= TRIAL_LIMIT) {
      setShowSubscriptionModal(true);
    }

    return true;
  }, [isLicensed]);

  const linkLicenseByPhone = useCallback(async (cleanPhone: string, userId: string) => {
    try {
      const { data } = await supabase.functions.invoke('roleta-link-license-v2', {
        body: { phone: cleanPhone },
      });
      if (data?.licensed) {
        setIsLicensed(true);
        setIsTrial(false);
        return true;
      }
    } catch (e) {
      console.error('link license failed', e);
    }
    return false;
  }, []);

  const performLoginWithPhone = useCallback(async (phone: string, password: string) => {
    const cleanPhone = normalizeAccountPhone(phone);
    const login = async (email: string) => {
      try {
        return await withTimeout(
          supabase.auth.signInWithPassword({ email, password }),
          LOGIN_REQUEST_TIMEOUT_MS,
          'login_timeout',
        );
      } catch (error) {
        if (isTransientAuthError(error)) throw new LoginFailure('service_unavailable');
        throw error;
      }
    };

    // O formato atual resolve a maioria dos acessos em uma única chamada. Contas
    // antigas são resolvidas no servidor sem disparar várias tentativas no celular.
    let data: any = null;
    let error: any = null;
    const primary = await login(`${cleanPhone}@roleta.app`);
    data = primary.data;
    error = primary.error;

    // O fallback confirma a senha e devolve somente o login exato associado ao
    // telefone, incluindo cadastros antigos e contas migradas para e-mail real.
    if (error && !isTransientAuthError(error)) {
      let resolved: { email?: string | null; reason?: LoginFailureCode };
      try {
        resolved = await withTimeout(
          callUsage('resolve_login', {
            phone: cleanPhone,
            password,
            attemptedEmail: `${cleanPhone}@roleta.app`,
          }),
          LOGIN_REQUEST_TIMEOUT_MS,
          'login_timeout',
        );
      } catch {
        throw new LoginFailure('service_unavailable');
      }
      if (resolved?.email) {
        const res = await login(String(resolved.email));
        if (!res.error) { data = res.data; error = null; }
        else error = res.error;
      } else if (resolved?.reason === 'rate_limited') {
        throw new LoginFailure('rate_limited');
      } else if (resolved?.reason === 'service_unavailable') {
        throw new LoginFailure('service_unavailable');
      }
    }
    if (error || !data?.user) {
      if (isTransientAuthError(error)) throw new LoginFailure('service_unavailable');
      throw new LoginFailure('invalid_credentials');
    }

    localStorage.setItem('roleta_phone', cleanPhone);
    setPhoneRegistered(true);
    setUser(data.user);

    // O login encerra assim que a sessão é criada. Licença e e-mail são
    // reconciliados em segundo plano para uma indisponibilidade não travar o botão.
    void checkMissingEmail(data.user);
    void (async () => {
      try {
        const { data: license } = await withTimeout(
          supabase
            .from('roleta_licenses')
            .select('*')
            .eq('auth_user_id', data.user.id)
            .eq('status', 'active')
            .maybeSingle(),
          INITIAL_AUTH_TIMEOUT_MS,
          'license check timeout',
        );

        if (license) {
          if (license.expires_at && new Date(license.expires_at) < new Date()) {
            setIsLicensed(false);
          } else {
            setIsLicensed(true);
            setIsTrial(false);
            setLicensePlan(license.plan ?? null);
            setLicenseActivatedAt(license.activated_at ?? license.created_at ?? null);
          }
        } else {
          await withTimeout(
            linkLicenseByPhone(cleanPhone, data.user.id),
            INITIAL_AUTH_TIMEOUT_MS,
            'license link timeout',
          );
        }
      } catch (e) {
        console.error('post-login license sync failed', e);
      }
    })();

    return data;
  }, [checkMissingEmail, linkLicenseByPhone]);

  // Login por e-mail real (contas criadas/migradas com e-mail)
  const performLoginWithEmail = useCallback(async (email: string, password: string) => {
    const cleanEmail = email.trim().toLowerCase();
    const attempt = async (loginEmail: string) => {
      try {
        return await withTimeout(
          supabase.auth.signInWithPassword({ email: loginEmail, password }),
          LOGIN_REQUEST_TIMEOUT_MS,
          'login_timeout',
        );
      } catch (error) {
        if (isTransientAuthError(error)) throw new LoginFailure('service_unavailable');
        throw new LoginFailure('service_unavailable');
      }
    };

    let res: any = await attempt(cleanEmail);

    // A maioria das contas foi criada com e-mail virtual do telefone: o servidor
    // devolve o login correto depois de conferir a senha.
    if (res.error && !isTransientAuthError(res.error)) {
      let resolved: { email?: string | null; reason?: LoginFailureCode } | null = null;
      try {
        resolved = await withTimeout(
          callUsage('resolve_login_email', { email: cleanEmail, password }),
          LOGIN_REQUEST_TIMEOUT_MS,
          'login_timeout',
        );
      } catch {
        throw new LoginFailure('service_unavailable');
      }
      if (resolved?.email) {
        res = await attempt(String(resolved.email));
      } else if (resolved?.reason === 'rate_limited') {
        throw new LoginFailure('rate_limited');
      } else if (resolved?.reason === 'service_unavailable') {
        throw new LoginFailure('service_unavailable');
      }
    }

    if (res.error || !res.data?.user) {
      if (isTransientAuthError(res.error)) throw new LoginFailure('service_unavailable');
      throw new LoginFailure('invalid_credentials');
    }


    const activeUser = res.data.user;
    setUser(activeUser);
    void checkMissingEmail(activeUser);

    const phone = getUserPhone(activeUser);
    if (phone) {
      localStorage.setItem('roleta_phone', phone);
      setPhoneRegistered(true);
    }

    void (async () => {
      try {
        const { data: license } = await withTimeout(
          supabase
            .from('roleta_licenses')
            .select('*')
            .eq('auth_user_id', activeUser.id)
            .eq('status', 'active')
            .maybeSingle(),
          INITIAL_AUTH_TIMEOUT_MS,
          'license check timeout',
        );
        if (license) {
          if (!license.expires_at || new Date(license.expires_at) > new Date()) {
            setIsLicensed(true);
            setIsTrial(false);
            setLicensePlan(license.plan ?? null);
            setLicenseActivatedAt(license.activated_at ?? license.created_at ?? null);
          }
        } else if (phone) {
          await withTimeout(linkLicenseByPhone(phone, activeUser.id), INITIAL_AUTH_TIMEOUT_MS, 'license link timeout');
        }
      } catch (e) {
        console.error('post-login license sync failed', e);
      }
    })();

    return res.data;
  }, [checkMissingEmail, getUserPhone, linkLicenseByPhone]);

  const loginWithEmail = useCallback((email: string, password: string) => {
    if (loginPromiseRef.current) return loginPromiseRef.current;
    const request = performLoginWithEmail(email, password).finally(() => {
      if (loginPromiseRef.current === request) loginPromiseRef.current = null;
    });
    loginPromiseRef.current = request;
    return request;
  }, [performLoginWithEmail]);

  const loginWithPhone = useCallback((phone: string, password: string) => {
    if (loginPromiseRef.current) return loginPromiseRef.current;
    const request = performLoginWithPhone(phone, password).finally(() => {
      if (loginPromiseRef.current === request) loginPromiseRef.current = null;
    });
    loginPromiseRef.current = request;
    return request;
  }, [performLoginWithPhone]);


  // Um e-mail = uma conta: impede o mesmo e-mail criar vários cadastros.
  const checkEmailTaken = useCallback(async (rawEmail: string) => {
    const cleanEmail = rawEmail.trim().toLowerCase();
    if (!cleanEmail) return false;
    try {
      const res = await withTimeout(callUsage('check_email', { email: cleanEmail }), 8000, 'check_email_timeout');
      return !!res?.taken;
    } catch (e) {
      console.error('check email failed', e);
      return false;
    }
  }, []);

  const registerWithPhone = useCallback(async (phone: string, password: string, name?: string, realEmail?: string) => {
    const cleanPhone = normalizeAccountPhone(phone);
    const cleanEmail = realEmail?.trim().toLowerCase() || null;
    const email = `${cleanPhone}@roleta.app`;

    if (cleanEmail && (await checkEmailTaken(cleanEmail))) {
      throw new Error('email already registered');
    }

    const { data, error } = await supabase.auth.signUp({ email, password });


    if (error) {
      if (error.message?.toLowerCase().includes('already')) {
        throw new Error('already registered');
      }
      throw error;
    }

    // Supabase devolve um usuario sem identities quando o email/telefone ja existe
    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('already registered');
    }

    // Force login to guarantee active session
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) throw new Error('already registered');


    const activeUser = signInData.user;
    setUser(activeUser);
    setIsTrial(true);
    setIsLicensed(false);

    // Save lead to roleta_signal_usage
    const deviceId = getOrCreateDeviceId();
    localStorage.setItem('roleta_phone', cleanPhone);

    try {
      await callUsage('register_lead', { phone: cleanPhone, name: name || undefined, email: cleanEmail || undefined });
    } catch (e) {
      console.error('register lead failed', e);
    }

    // guarda o e-mail também nas licenças desse telefone (se já existir compra)
    if (cleanEmail) {
      await (supabase.from('roleta_licenses') as any)
        .update({ email: cleanEmail })
        .eq('phone', cleanPhone)
        .is('email', null);
    }
    setPhoneRegistered(true);

    try {
      const guard = await callTrialGuard('check');
      setSignalsUsed(Math.min(TRIAL_LIMIT, guard?.used ?? 0));
    } catch (e) {
      console.error('trial guard check failed', e);
    }

    // Link any license bought with this same phone number
    await linkLicenseByPhone(cleanPhone, activeUser.id);

    return signInData;
  }, [linkLicenseByPhone, checkEmailTaken]);


  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    setUser(null);
    setIsLicensed(false);
    setIsTrial(true);
    setLicensePlan(null);
    setLicenseActivatedAt(null);
    setSignalsUsed(0);
    setShowSubscriptionModal(false);
    setShowLoginModal(true);
  }, []);

  const registerPhone = useCallback(async (phone: string, name?: string) => {
    const deviceId = getOrCreateDeviceId();
    localStorage.setItem('roleta_phone', phone);

    try {
      await callUsage('register_lead', { phone, name: name || undefined });
    } catch (e) {
      console.error('register lead failed', e);
    }

    setPhoneRegistered(true);

    try {
      const guard = await callTrialGuard('check');
      setSignalsUsed(Math.min(TRIAL_LIMIT, guard?.used ?? 0));
    } catch (e) {
      console.error('trial guard check failed', e);
    }
  }, []);

  return {
    isLicensed,
    isTrial,
    licensePlan,
    licenseActivatedAt,
    signalsUsed,
    signalsRemaining,
    canGenerateSignal,
    isLoading,
    showSubscriptionModal,
    setShowSubscriptionModal,
    showLoginModal,
    setShowLoginModal,
    user,
    incrementSignalUsage,
    loginWithPhone,
    loginWithEmail,
    registerWithPhone,
    logout,
    showPhoneGate,
    registerPhone,
    phoneRegistered,
    needsEmail,
    saveEmail,
    checkEmailTaken,

  };
}
