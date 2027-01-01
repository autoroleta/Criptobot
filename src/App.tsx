import RealSimulado from "@/pages/RealSimulado";
import IndicadoresModule from "@/pages/IndicadoresModule";
import AdvancedBetPreview from "@/pages/AdvancedBetPreview";
import RaceBetPreview from "@/pages/RaceBetPreview";
import TablesPreview from "@/pages/TablesPreview";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Suspense } from "react";
import { BrowserRouter, HashRouter, Navigate, Routes, Route, useLocation } from "react-router-dom";
import { RecoveryLinkPasswordModal } from "@/components/roleta/RecoveryLinkPasswordModal";
import { useUtmTracking } from "@/hooks/useUtmTracking";
import { useMetaPixel } from "@/hooks/useMetaPixel";
import { MaintenanceGate } from "@/components/roleta/MaintenanceGate";
import Admin from "./pages/Admin";
import SupportAdmin from "./pages/SupportAdmin";
import AdminLogin from "./pages/AdminLogin";
import RedirectPage from "./pages/RedirectPage";
import NotFound from "./pages/NotFound";
import RoletaLegal from "./pages/RoletaLegal";
import RoletaAutomato from "./pages/RoletaAutomato";
import AutoRoletaHome from "./pages/AutoRoletaHome";
import AutoRoletaCompact from "./pages/AutoRoletaCompact";
import CrashModule from "./pages/CrashModule";
import BaccaratModule from "./pages/BaccaratModule";
import FastTradeModule from "./pages/FastTradeModule";
import { OneWinIdGate } from "./components/roleta/OneWinIdGate";
import { buildCanonicalAutoRoletaLocation } from "@/lib/autoRoletaRoutes";
import { LegacyIaRoletaRoute } from "@/legacy/LegacyIaRoletaRoute";
import { LEGACY_IA_ROLETA_ROUTES } from "@/legacy/legacyRoutes";
import { initCurrency } from "@/lib/currency";

const queryClient = new QueryClient();
void initCurrency();

function CanonicalAutoRoletaRedirect() {
  // Porta de entrada principal agora é o /light (modo simplificado). O modo completo
  // (/autoroleta) é exclusivo de assinantes e nunca é o destino direto de um link.
  const location = useLocation();
  return <Navigate to={{ pathname: '/light', search: location.search, hash: location.hash }} replace />;
}

function AppRoutes() {
  useUtmTracking();
  useMetaPixel();

  return (
    <Routes>
      <Route path="/" element={<FastTradeModule />} />
      <Route path="/real-simulado" element={<RealSimulado />} />
      <Route path="/chat" element={<Navigate to="/light" replace />} />
      <Route path="/mines/*" element={<Navigate to="/light" replace />} />
      <Route path="/aviator/*" element={<Navigate to="/light" replace />} />
      <Route path="/roleta" element={<CanonicalAutoRoletaRedirect />} />
      <Route path="/autoroleta" element={<MaintenanceGate><RoletaAutomato /></MaintenanceGate>} />
      <Route path="/light" element={<MaintenanceGate><RoletaAutomato variant="light" /></MaintenanceGate>} />
      <Route path="/autoroleta/baccarat" element={<MaintenanceGate><OneWinIdGate module="baccarat"><BaccaratModule /></OneWinIdGate></MaintenanceGate>} />
      <Route path="/autoroleta/crash" element={<MaintenanceGate><OneWinIdGate module="crash"><CrashModule /></OneWinIdGate></MaintenanceGate>} />
      <Route path="/Indicadores" element={<IndicadoresModule />} />
      <Route path="/indicadores" element={<IndicadoresModule />} />
      <Route path="/FastTrade" element={<MaintenanceGate><FastTradeModule /></MaintenanceGate>} />
      <Route path="/fasttrade" element={<MaintenanceGate><FastTradeModule /></MaintenanceGate>} />
      <Route path="/autoroleta-ia" element={<MaintenanceGate><AutoRoletaCompact /></MaintenanceGate>} />
      <Route path="/roleta/manual" element={<CanonicalAutoRoletaRedirect />} />
      {/* Produto separado: URLs diretas preservadas até a migração comercial documentada. */}
      {LEGACY_IA_ROLETA_ROUTES.map(({ path, Component }) => (
        <Route
          key={path}
          path={path}
          element={
            <LegacyIaRoletaRoute>
              <Suspense fallback={<LegacyRouteFallback />}><Component /></Suspense>
            </LegacyIaRoletaRoute>
          }
        />
      ))}
      <Route path="/preview/mesa-avancada" element={<AdvancedBetPreview />} />
      <Route path="/preview/mesa-race" element={<RaceBetPreview />} />
      <Route path="/preview/mesas" element={<TablesPreview />} />
      <Route path="/admin" element={<Admin />} />
      <Route path="/suporte" element={<SupportAdmin />} />
      <Route path="/admin/suporte" element={<SupportAdmin />} />
      <Route path="/admin/login" element={<AdminLogin />} />
      <Route path="/r/:shortCode" element={<RedirectPage />} />
      <Route path="/termos" element={<RoletaLegal kind="termos" />} />
      <Route path="/privacidade" element={<RoletaLegal kind="privacidade" />} />
      <Route path="/roleta/automato" element={<CanonicalAutoRoletaRedirect />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function LegacyRouteFallback() {
  return <main className="roleta-theme flex min-h-[60svh] items-center justify-center bg-background px-4 text-sm text-muted-foreground">Carregando IA Roleta…</main>;
}

const Router = window.location.protocol === "file:" ? HashRouter : BrowserRouter;

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <RecoveryLinkPasswordModal />
      <Router>
        <AppRoutes />
      </Router>
    </TooltipProvider>
  </QueryClientProvider>
);


export default App;
