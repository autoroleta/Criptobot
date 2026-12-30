import { Navigate } from 'react-router-dom';
import { Loader2, Headphones } from 'lucide-react';
import { useAdmin } from '@/hooks/useAdmin';
import { SupportInbox } from '@/components/admin/SupportInbox';

/**
 * /suporte — acesso direto da equipe ao chat de suporte.
 * Página isolada: mostra apenas a caixa de entrada, sem o restante do painel.
 */
export default function SupportAdmin() {
  const { session, isAdmin, isLoading } = useAdmin();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!session || !isAdmin) return <Navigate to="/admin/login?next=/suporte" replace />;

  return (
    <div className="min-h-[100svh] min-w-0 overflow-x-hidden bg-background font-sans">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-[1400px] items-center gap-2 px-3 py-3 sm:px-4">
          <Headphones className="h-5 w-5 text-primary" />
          <h1 className="text-sm font-semibold">Suporte — atendimento ao cliente</h1>
        </div>
      </header>
      <main className="mx-auto w-full min-w-0 max-w-[1400px] px-3 py-4 sm:px-4">
        <SupportInbox />
      </main>
    </div>
  );
}
