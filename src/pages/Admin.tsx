import { TestRoutingAdmin } from '@/components/admin/TestRoutingAdmin';
import { AdminImpersonate } from '@/components/admin/AdminImpersonate';
import { MaintenanceAdmin } from '@/components/admin/MaintenanceAdmin';
import { ShowcaseTickerAdmin } from '@/components/admin/ShowcaseTickerAdmin';
import { CommunityStrategiesAdmin } from '@/components/admin/CommunityStrategiesAdmin';
import { AcademyAdmin } from '@/components/admin/AcademyAdmin';
import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAdmin } from '@/hooks/useAdmin';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { SpaFooter } from '@/components/SpaFooter';
import { AdminLayout, type AdminTab } from '@/components/admin/AdminLayout';

import { UserManagement } from '@/components/admin/UserManagement';
import { MessagePanel } from '@/components/admin/MessagePanel';
import { UtmAnalytics } from '@/components/admin/UtmAnalytics';
import { UtmLinkBuilder } from '@/components/admin/UtmLinkBuilder';
import { ExternalLinkBuilder } from '@/components/admin/ExternalLinkBuilder';
import { TrafficAnalyzer } from '@/components/admin/TrafficAnalyzer';
import { FollowUpManager } from '@/components/admin/FollowUpManager';
import { RoletaLicenseManager } from '@/components/admin/RoletaLicenseManager';
import { RoletaWebLeads } from '@/components/admin/RoletaWebLeads';
import { CaktoFinance } from '@/components/admin/CaktoFinance';
import { RoletaCatalogador } from '@/components/admin/RoletaCatalogador';
import { InfluencerManager } from '@/components/admin/InfluencerManager';
import { OperAIClientsPanel } from '@/components/admin/OperAIClientsPanel';
import { RoletaDashboard } from '@/components/admin/RoletaDashboard';
import { RoletaProducts } from '@/components/admin/RoletaProducts';
import { OperAIPlansAdmin } from '@/components/admin/OperAIPlansAdmin';
import { RoletaAssertividade } from '@/components/admin/RoletaAssertividade';
import { RoletaAntifraude } from '@/components/admin/RoletaAntifraude';
import { SupportInbox } from '@/components/admin/SupportInbox';
import { WhatsAppConnectionPanel } from '@/components/admin/WhatsAppConnectionPanel';
import { RoletaAutoStrategyAudit } from '@/components/admin/RoletaAutoStrategyAudit';
import { SuperIAAdmin } from '@/components/admin/SuperIAAdmin';

type TabType = AdminTab;

interface SelectedUser {
  id: string;
  telegramId: number;
  name: string;
}

export default function Admin() {
  // Guarda de rota (defesa em profundidade — o servidor continua validando).
  const { user, session, isAdmin, isLoading, authError, retryAdminCheck } = useAdmin();
  const [activeTab, setActiveTab] = useState<TabType>('analytics');
  const [selectedUser, setSelectedUser] = useState<SelectedUser | null>(null);

  const handleSendMessage = (userId: string, telegramId: number, userName: string) => {
    setSelectedUser({ id: userId, telegramId, name: userName });
    setActiveTab('messages');
  };

  const handleClearSelectedUser = () => {
    setSelectedUser(null);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (authError) {
    return (
      <div className="roleta-theme min-h-screen flex flex-col items-center justify-center gap-4 bg-background px-4 text-center text-foreground">
        <p className="max-w-md text-sm text-muted-foreground">{authError}</p>
        <Button onClick={retryAdminCheck}>Tentar novamente</Button>
      </div>
    );
  }
  if (!session || !user || !isAdmin) return <Navigate to="/admin/login" replace />;

  return (
    <AdminLayout 
      activeTab={activeTab} 
      onTabChange={setActiveTab}
      user={user}
    >
      {activeTab === 'analytics' && <RoletaDashboard />}
      {activeTab === 'assertividade' && <RoletaAssertividade />}
      {activeTab === 'utm' && (
        <div className="space-y-6">
          <TrafficAnalyzer product="roleta" />
          <UtmLinkBuilder product="roleta" />
          <UtmAnalytics product="roleta" />
        </div>
      )}
      {activeTab === 'utm_externo' && <ExternalLinkBuilder product="roleta" />}
      {activeTab === 'followup' && <FollowUpManager product="roleta" />}
      {activeTab === 'licenses' && <RoletaLicenseManager product="roleta" />}
      {activeTab === 'usuarios_roleta' && <OperAIClientsPanel />}
      {activeTab === 'leads_web' && <RoletaWebLeads />}
      {activeTab === 'antifraude' && <RoletaAntifraude />}
      {activeTab === 'suporte' && <SupportInbox />}
      {activeTab === 'whatsapp' && <WhatsAppConnectionPanel />}
      {activeTab === 'catalogador' && <RoletaCatalogador />}
      {activeTab === 'estrategias_ia' && <RoletaAutoStrategyAudit />}
      {activeTab === 'super_ia' && <SuperIAAdmin />}
      {activeTab === 'comunidade' && <CommunityStrategiesAdmin />}
      {activeTab === 'academy' && <AcademyAdmin />}
      {activeTab === 'manutencao' && <MaintenanceAdmin />}
      {activeTab === 'vitrine' && <ShowcaseTickerAdmin />}
      {activeTab === 'ambiente_teste' && <div className="space-y-6"><AdminImpersonate /><TestRoutingAdmin /></div>}
      {activeTab === 'financeiro' && <CaktoFinance />}
      {activeTab === 'produtos' && <RoletaProducts />}
      {activeTab === 'planos' && <OperAIPlansAdmin />}
      {activeTab === 'influencers' && <InfluencerManager />}
      {activeTab === 'users' && <UserManagement onSendMessage={handleSendMessage} product="roleta" />}
      {activeTab === 'messages' && (
        <MessagePanel 
          selectedUser={selectedUser} 
          onClearSelectedUser={handleClearSelectedUser}
          product="roleta"
        />
      )}
      <SpaFooter variant="default" compact className="mt-8" />
    </AdminLayout>
  );
}
