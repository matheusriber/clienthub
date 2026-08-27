import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, Outlet } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DataProvider, useData } from "@/contexts/DataContext";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import SelectWorkspace from "./pages/SelectWorkspace";
import CreateWorkspace from "./pages/CreateWorkspace";
import AppLayout from "./components/AppLayout";
import Dashboard from "./pages/app/Dashboard";
import Clients from "./pages/app/Clients";
import Top10 from "./pages/app/Top10";
import Radar from "./pages/app/Radar";
import ClientMap from "./pages/app/ClientMap";
import Gestao from "./pages/app/Gestao";
import NPS from "./pages/app/NPS";
import Reports from "./pages/app/Reports";
import NotFound from "./pages/NotFound";
import { FloatingWhatsApp } from "./components/FloatingWhatsApp";
import { RequirePermission } from "./components/RequirePermission";

const queryClient = new QueryClient();

function RequireAuth() {
  const { authReady, isAuthenticated, isPasswordRecovery } = useData();
  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">
        Restaurando sessão…
      </div>
    );
  }
  if (isPasswordRecovery) return <Navigate to="/redefinir-senha" replace />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Outlet />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <DataProvider>
        <BrowserRouter>
          <FloatingWhatsApp />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/login" element={<Login />} />
            <Route path="/cadastro" element={<Register />} />
            <Route path="/recuperar-senha" element={<ForgotPassword />} />
            <Route path="/redefinir-senha" element={<ResetPassword />} />
            <Route path="/app" element={<RequireAuth />}>
              <Route path="workspaces" element={<SelectWorkspace />} />
              <Route path="workspace/novo" element={<CreateWorkspace />} />
              <Route element={<AppLayout />}>
                <Route index element={<RequirePermission permission="dashboard.view"><Dashboard /></RequirePermission>} />
                <Route path="clients" element={<RequirePermission permission="clients.view"><Clients /></RequirePermission>} />
                <Route path="top" element={<RequirePermission permission="clients.view"><Top10 /></RequirePermission>} />
                <Route path="radar" element={<RequirePermission permission="radar.view"><Radar /></RequirePermission>} />
                <Route path="mapa" element={<RequirePermission permission="map.view"><ClientMap /></RequirePermission>} />
                <Route path="gestao" element={<RequirePermission permission="tickets.view"><Gestao /></RequirePermission>} />
                <Route path="tickets" element={<Navigate to="/app/gestao" replace />} />
                <Route path="nps" element={<RequirePermission permission="nps.view"><NPS /></RequirePermission>} />
                <Route path="import" element={<Navigate to="/app/clients" replace />} />
                <Route path="reports" element={<RequirePermission permission="reports.view"><Reports /></RequirePermission>} />
              </Route>
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </DataProvider>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
