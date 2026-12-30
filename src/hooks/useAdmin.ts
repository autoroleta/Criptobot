import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { User, Session } from '@supabase/supabase-js';

const INVALID_REFRESH_TOKEN = /refresh token.*(not found|invalid)|invalid refresh token/i;

function isInvalidRefreshToken(error: unknown) {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { code?: unknown; message?: unknown };
  return candidate.code === 'refresh_token_not_found'
    || (typeof candidate.message === 'string' && INVALID_REFRESH_TOKEN.test(candidate.message));
}

interface UseAdminReturn {
  user: User | null;
  session: Session | null;
  isAdmin: boolean;
  isLoading: boolean;
  authError: string | null;
  retryAdminCheck: () => void;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
}

export function useAdmin(): UseAdminReturn {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const withTimeout = <T,>(promise: PromiseLike<T>, timeoutMs = 12000): Promise<T> =>
    Promise.race([
      Promise.resolve(promise),
      new Promise<T>((_, reject) => {
        window.setTimeout(() => reject(new Error('Tempo limite excedido')), timeoutMs);
      }),
    ]);

  useEffect(() => {
    // getSession é a fonte da verdade na restauração da sessão: o listener pode
    // emitir null antes da sessão ser recuperada do storage, o que causava
    // redirecionamentos prematuros em páginas protegidas (ex.: /suporte).
    let sessionChecked = false;

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        if (!sessionChecked && event === 'INITIAL_SESSION') return;
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          setIsLoading(true);
          setTimeout(() => {
            checkAdminRole(session.user.id);
          }, 0);
        } else {
          setIsAdmin(false);
          setIsLoading(false);
        }
      }
    );

    withTimeout(supabase.auth.getSession())
      .then(({ data: { session }, error }) => {
        sessionChecked = true;
        if (error) throw error;
        setAuthError(null);
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          setIsLoading(true);
          checkAdminRole(session.user.id);
        } else {
          setIsAdmin(false);
          setIsLoading(false);
        }
      })
      .catch((error) => {
        console.error('Error restoring admin session:', error);
        sessionChecked = true;
        if (isInvalidRefreshToken(error)) {
          void supabase.auth.signOut({ scope: 'local' });
          setSession(null);
          setUser(null);
          setIsAdmin(false);
          setAuthError(null);
          setIsLoading(false);
          return;
        }
        setAuthError('O acesso está temporariamente indisponível. Tente novamente.');
        setIsLoading(false);
      });

    return () => subscription.unsubscribe();
  }, []);

  const checkAdminRole = async (userId: string) => {
    try {
      setAuthError(null);
      const { data, error } = await withTimeout(supabase.rpc('has_role', {
        _user_id: userId,
        _role: 'admin'
      }));
      
      if (error) {
        console.error('Error checking admin role:', error);
        setIsAdmin(false);
        setAuthError('Não foi possível confirmar seu acesso agora. Tente novamente.');
      } else {
        setIsAdmin(data === true);
      }
    } catch (err) {
      console.error('Error checking admin role:', err);
      setIsAdmin(false);
      setAuthError('Não foi possível confirmar seu acesso agora. Tente novamente.');
    } finally {
      setIsLoading(false);
    }
  };

  const retryAdminCheck = () => {
    setIsLoading(true);
    setAuthError(null);
    if (user) {
      checkAdminRole(user.id);
      return;
    }
    window.location.reload();
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    return { error };
  };

  const signUp = async (email: string, password: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/admin`,
      },
    });
    return { error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setSession(null);
    setIsAdmin(false);
  };

  return {
    user,
    session,
    isAdmin,
    isLoading,
    authError,
    retryAdminCheck,
    signIn,
    signUp,
    signOut,
  };
}
