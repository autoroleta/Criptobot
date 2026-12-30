import { ReactNode, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { User } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import {
  Users,
  Send,
  LogOut,
  TrendingUp,
  ExternalLink,
  RefreshCw,
  Menu,
  Key,
  DollarSign,
  Table2,
  Star,
  LayoutDashboard,
  UserPlus,
  Package,
  Target,
  ShieldAlert,
  Headphones,
  MessageCircle,
  BrainCircuit,
  Sparkles,
  Wrench,
  FlaskConical,
  Eye,
  Layers,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import './admin-theme.css';
import { AutoRoletaMark } from '@/components/roleta/AutoRoletaLogo';

export type ProductType = 'roleta';

export type AdminTab =
  | 'analytics'
  | 'users'
  | 'messages'
  | 'utm'
  | 'utm_externo'
  | 'followup'
  | 'licenses'
  | 'leads_web'
  | 'financeiro'
  | 'produtos'
  | 'planos'
  | 'catalogador'
  | 'influencers'
  | 'usuarios_roleta'
  | 'antifraude'
  | 'suporte'
  | 'whatsapp'
  | 'assertividade'
  | 'estrategias_ia'
  | 'super_ia'
  | 'comunidade'
  | 'academy'
  | 'manutencao'
  | 'vitrine'
  | 'ambiente_teste';

interface AdminLayoutProps {
  children: ReactNode;
  activeTab: AdminTab;
  onTabChange: (tab: AdminTab) => void;
  user: User;
}

const TAB_META: Record<AdminTab, { title: string; description: string }> = {
  ambiente_teste: { title: 'Acesso de suporte', description: 'Entrar em contas de clientes e destino da conta de teste' },
  manutencao: { title: 'Manutenção', description: 'Bloqueia o site para usuários e pausa novas entradas' },
  vitrine: { title: 'Vitrine ao vivo', description: 'Texto da faixa de ticker da tela de vitrine (ícone de olho)' },
  analytics: { title: 'Dashboard', description: 'Faturamento, leads e conversões' },
  utm: { title: 'UTM & Tráfego', description: 'Origem das visitas e campanhas' },
  utm_externo: { title: 'UTM Externo', description: 'Links rastreáveis para parceiros' },
  followup: { title: 'Follow-Up', description: 'Sequências de remarketing' },
  catalogador: { title: 'Catalogador', description: 'Mesas e resultados capturados' },
  licenses: { title: 'Licenças', description: 'Ativação e validade de acessos' },
  usuarios_roleta: { title: 'Clientes', description: 'Base completa e histórico de jogadas' },
  assertividade: { title: 'Assertividade', description: 'Greens, reds e abandonos dos usuários ativos' },
  comunidade: { title: 'Estratégias da Comunidade', description: 'Moderação e criadores autorizados' },
  academy: { title: 'Academy · Gerenciar aulas', description: 'Envie, revise e organize as videoaulas da Roleta' },
  estrategias_ia: { title: 'Estratégias IA', description: 'Auditoria interna dos modelos preditivos automáticos' },
  super_ia: { title: 'Super I.A', description: 'Curadoria das estratégias que o cliente opera pela Super I.A' },
  antifraude: { title: 'Antifraude', description: 'Contas repetidas usando o teste grátis' },
  leads_web: { title: 'Leads Web', description: 'Cadastros vindos do site' },
  financeiro: { title: 'Financeiro', description: 'Pedidos, pagamentos e reembolsos' },
  produtos: { title: 'Produtos', description: 'Links de checkout e ofertas da Cakto' },
  planos: { title: 'Planos', description: 'Preço, duração e recursos liberados por cada plano' },
  influencers: { title: 'Influencers', description: 'Permissões especiais de sinal' },
  users: { title: 'Usuários Telegram', description: 'Funil do bot e aprovações' },
  messages: { title: 'Mensagens', description: 'Disparos individuais e em massa' },
  suporte: { title: 'Suporte', description: 'Conversas do chat de suporte do sistema' },
  whatsapp: { title: 'WhatsApp', description: 'Conexão do WhatsApp do atendimento' },
};

interface NavGroup {
  label: string;
  items: { id: AdminTab; label: string; icon: React.ElementType }[];
}

function buildGroups(): NavGroup[] {
  return [
      {
        label: 'Visão geral',
        items: [
          { id: 'analytics', label: 'Dashboard', icon: LayoutDashboard },
          { id: 'assertividade', label: 'Assertividade', icon: Target },
          { id: 'manutencao', label: 'Manutenção', icon: Wrench },
        ],
      },
      {
        label: 'Clientes',
        items: [
          { id: 'usuarios_roleta', label: 'Clientes', icon: Users },
          { id: 'licenses', label: 'Licenças', icon: Key },
          { id: 'leads_web', label: 'Leads Web', icon: UserPlus },
          { id: 'antifraude', label: 'Antifraude', icon: ShieldAlert },
        ],
      },
      {
        label: 'Receita',
        items: [
          { id: 'financeiro', label: 'Financeiro', icon: DollarSign },
          { id: 'produtos', label: 'Produtos', icon: Package },
          { id: 'planos', label: 'Planos', icon: Layers },
        ],
      },
      {
        label: 'Marketing',
        items: [
          { id: 'utm', label: 'UTM & Tráfego', icon: TrendingUp },
          { id: 'utm_externo', label: 'UTM Externo', icon: ExternalLink },
          { id: 'followup', label: 'Follow-Up', icon: RefreshCw },
          { id: 'influencers', label: 'Influencers', icon: Star },
        ],
      },
      {
        label: 'Operação',
        items: [
          { id: 'suporte', label: 'Suporte', icon: Headphones },
          { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
          { id: 'catalogador', label: 'Catalogador', icon: Table2 },
          { id: 'estrategias_ia', label: 'Estratégias IA', icon: BrainCircuit },
          { id: 'super_ia', label: 'Super I.A', icon: Sparkles },
          { id: 'comunidade', label: 'Comunidade', icon: Users },
          { id: 'academy', label: 'Academy · Gerenciar aulas', icon: Package },
          { id: 'users', label: 'Telegram', icon: Send },
          { id: 'messages', label: 'Mensagens', icon: Send },
        ],
      },
      {
        label: 'Configurações',
        items: [
          { id: 'vitrine', label: 'Vitrine ao vivo', icon: Eye },
          { id: 'ambiente_teste', label: 'Ambiente de teste', icon: FlaskConical },
        ],
      },
  ];
}

export function AdminLayout({
  children,
  activeTab,
  onTabChange,
  user,
}: AdminLayoutProps) {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate('/admin/login');
  };

  const groups = buildGroups();
  const meta = TAB_META[activeTab];
   const productLabel = 'OperAI';

  const handleTabChange = (tab: AdminTab) => {
    onTabChange(tab);
    if (isMobile) setSidebarOpen(false);
  };

  const initials = (user.email ?? 'AD').slice(0, 2).toUpperCase();

  const sidebarContent = (
    <div className="flex h-full flex-col bg-sidebar-background">
      <div className="flex items-center gap-3 border-b border-sidebar-border px-5 py-4">
        <AutoRoletaMark />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">{productLabel}</p>
          <p className="text-[11px] text-muted-foreground">Console administrativo</p>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4">
        {groups.map((group) => (
          <div key={group.label} className="mb-5">
            <p className="mb-2 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleTabChange(item.id)}
                  className={cn(
                    'group flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors',
                    activeTab === item.id
                      ? 'bg-primary/12 font-medium text-primary'
                      : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <div className="mb-2 flex items-center gap-2.5 rounded-md px-1 py-1">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-foreground">{user.email}</p>
            <p className="text-[10px] text-muted-foreground">Administrador</p>
          </div>
        </div>
        <Button variant="ghost" size="sm" onClick={handleSignOut} className="w-full justify-start gap-2 text-muted-foreground hover:text-destructive">
          <LogOut className="h-4 w-4" />
          Sair
        </Button>
      </div>
    </div>
  );

  return (
    <div className="admin-scope flex min-h-[100svh] min-w-0 overflow-x-hidden">
      {!isMobile && (
        <aside className="sticky top-0 h-screen w-64 shrink-0 border-r border-sidebar-border">
          {sidebarContent}
        </aside>
      )}

      <div className="flex min-w-0 max-w-full flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-border bg-background/85 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {isMobile && (
              <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
                <SheetTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-9 w-9">
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" className="admin-scope w-[min(18rem,calc(100vw-2rem))] p-0">
                  {sidebarContent}
                </SheetContent>
              </Sheet>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                <span>{productLabel}</span>
                <span>/</span>
                <span className="text-foreground">{meta.title}</span>
              </div>
              <h1 className="truncate text-base font-semibold tracking-tight text-foreground sm:text-lg">
                {meta.title}
              </h1>
            </div>
          </div>
          <p className="hidden text-xs text-muted-foreground lg:block">{meta.description}</p>
        </header>

        <main className="min-w-0 flex-1 px-3 py-4 sm:px-6 sm:py-6">
          <div className="mx-auto min-w-0 w-full max-w-[1400px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
