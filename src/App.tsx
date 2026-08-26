import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, Navigate, Outlet } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { DataProvider, useData } from "@/contexts/DataContext";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Register from "./pages/Register";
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

const queryClient = new QueryClient();

function RequireAuth() {
  const { isAuthenticated } = useData();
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
            <Route path="/app" element={<RequireAuth />}>
              <Route path="workspace/novo" element={<CreateWorkspace />} />
              <Route element={<AppLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="clients" element={<Clients />} />
                <Route path="top" element={<Top10 />} />
                <Route path="radar" element={<Radar />} />
                <Route path="mapa" element={<ClientMap />} />
                <Route path="gestao" element={<Gestao />} />
                <Route path="tickets" element={<Navigate to="/app/gestao" replace />} />
                <Route path="nps" element={<NPS />} />
                <Route path="import" element={<Navigate to="/app/clients" replace />} />
                <Route path="reports" element={<Reports />} />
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
