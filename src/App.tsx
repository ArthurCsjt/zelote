import React, { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { Toaster } from 'sonner';

import { AuthProvider } from "./providers/AuthProvider";
import { OrganizationProvider } from "./contexts/OrganizationContext";
import { useAuth } from "./contexts/AuthContext";
import { useTheme } from "./hooks/use-theme";

import { PrintProvider } from './contexts/PrintContext';
import logger from "@/utils/logger";

import { ErrorBoundary } from "./components/ErrorBoundary";
import { FullScreenLoader } from "./components/ui/FullScreenLoader";
import Layout from "./components/Layout";

import { supabase } from "./integrations/supabase/client";
import { cn } from "./lib/utils";
import { PWAUpdater } from "./components/PWAUpdater";
import { PWAInstallProvider } from "./contexts/PWAInstallContext";
import { PWAInstallPrompt } from "./components/PWAInstallPrompt";
import { PWAInstallGuideModal } from "./components/PWAInstallGuideModal";
import { RealtimeSyncHandler } from "./components/RealtimeSyncHandler";

// Code-splitting via React.lazy para carregamento sob demanda ultrarrápido
const Index = React.lazy(() => import("./pages/Index"));
const Login = React.lazy(() => import("./pages/Login"));
const NotFound = React.lazy(() => import("./pages/NotFound"));
const Settings = React.lazy(() => import("./pages/Settings"));
const PrintPreviewPage = React.lazy(() => import("./pages/PrintPreviewPage").then(m => ({ default: m.PrintPreviewPage })));
const SchedulingPage = React.lazy(() => import("./pages/SchedulingPage"));
const UpdatePasswordPage = React.lazy(() => import("./pages/UpdatePassword"));
const AuthCallback = React.lazy(() => import("./pages/AuthCallback"));
const PlatformAdminPage = React.lazy(() => import("./pages/PlatformAdminPage"));
const EquipmentPage = React.lazy(() => import("./pages/EquipmentPage"));
const LegalPage = React.lazy(() => import("./pages/LegalPage"));

// Fallback visual centralizado durante o carregamento de novas rotas
const PageLoadingFallback = () => (
  <FullScreenLoader message="Carregando página..." />
);

// Cache Inteligente do TanStack Query: evita refetches excessivos em mobile
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2, // 2 minutos de dados considerados frescos
      gcTime: 1000 * 60 * 10,   // 10 minutos de retenção em memória
      refetchOnWindowFocus: false, // Não re-dispara requisições ao alternar abas no celular
      retry: 1,
    },
  },
});

/**
 * Componente que escuta eventos globais de autenticação e hash da URL
 * para lidar com convites e recuperação de senha.
 */
const ScrollToTop = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [pathname, hash]);
  return null;
};

const AuthRedirectHandler = () => {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    // 1. Escuta eventos do Supabase
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        logger.info("Evento de recuperação de senha detectado via Auth State Change.");
        navigate('/update-password', { replace: true });
      }
    });

    // 2. Checa o hash da URL (casos de invite ou recovery que caem em rotas aleatórias)
    const params = new URLSearchParams(location.hash.substring(1));
    const type = params.get('type');
    const accessToken = params.get('access_token');

    if (type === 'recovery' || type === 'invite') {
      if (accessToken) {
        logger.info(`Tipo ${type} detectado no hash da URL. Redirecionando para /update-password.`);
        navigate(`/update-password${location.hash}`, { replace: true });
      }
    }

    return () => subscription.unsubscribe();
  }, [navigate, location.hash]);

  return null;
};

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
};

// Componente Wrapper para o Toaster
const ToasterWrapper = () => {
  const { theme } = useTheme();

  return (
    <Toaster
      theme={theme}
      position="top-right"
      richColors
      closeButton
      expand={false}
      duration={4000}
    />
  );
};


const App = () => {
  useEffect(() => {
    logger.info("Application mounted");
    // Pré-carrega o chunk de Agendamento em segundo plano para abrir instantaneamente ao clicar no menu
    const timer = window.setTimeout(() => {
      void import("./pages/SchedulingPage");
    }, 1500);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <OrganizationProvider>
            <PWAInstallProvider>
              {/* Sincronização em tempo real global com debounce via Supabase Realtime */}
              <RealtimeSyncHandler />
              <PrintProvider>
                <BrowserRouter>
                  <ScrollToTop />
                  <AuthRedirectHandler />
                  <PWAUpdater />
                  <PWAInstallPrompt />
                  <PWAInstallGuideModal />
                  <React.Suspense fallback={<PageLoadingFallback />}>
                    <Routes>
                      <Route path="/login" element={<Login />} />

                      {/* ROTA DE CALLBACK DO OAUTH (Google, etc.) */}
                      <Route path="/auth/callback" element={<AuthCallback />} />

                      <Route path="/update-password" element={<UpdatePasswordPage />} />

                      <Route path="/" element={
                        <ProtectedRoute>
                          <Index />
                        </ProtectedRoute>
                      } />

                      <Route path="/equipamento/:code" element={
                        <ProtectedRoute>
                          <EquipmentPage />
                        </ProtectedRoute>
                      } />

                      <Route path="/cadastros" element={
                        <ProtectedRoute>
                          <Index />
                        </ProtectedRoute>
                      } />

                      <Route path="/dashboard" element={
                        <ProtectedRoute>
                          <Index />
                        </ProtectedRoute>
                      } />

                      <Route path="/inventario" element={
                        <ProtectedRoute>
                          <Index />
                        </ProtectedRoute>
                      } />

                      <Route path="/emprestimos" element={
                        <ProtectedRoute>
                          <Index />
                        </ProtectedRoute>
                      } />

                      <Route path="/devolucao" element={
                        <ProtectedRoute>
                          <Index />
                        </ProtectedRoute>
                      } />

                      <Route path="/devolucoes" element={
                        <ProtectedRoute>
                          <Index />
                        </ProtectedRoute>
                      } />

                      <Route path="/contagem" element={
                        <ProtectedRoute>
                          <Index />
                        </ProtectedRoute>
                      } />

                      <Route path="/auditoria" element={
                        <ProtectedRoute>
                          <Index />
                        </ProtectedRoute>
                      } />

                      <Route path="/historico" element={
                        <ProtectedRoute>
                          <Index />
                        </ProtectedRoute>
                      } />

                      <Route path="/settings" element={
                        <ProtectedRoute>
                          <Settings />
                        </ProtectedRoute>
                      } />

                      {/* ROTA DE IMPRESSÃO: Não usa ProtectedRoute nem Layout */}
                      <Route path="/print-preview" element={<PrintPreviewPage />} />

                      {/* ROTA DE AGENDAMENTO */}
                      <Route path="/agendamento" element={
                        <ProtectedRoute>
                          <SchedulingPage />
                        </ProtectedRoute>
                      } />

                      {/* ROTAS SAAS (ADMIN MASTER E LGPD) */}
                      <Route path="/admin-saas" element={
                        <ProtectedRoute>
                          <PlatformAdminPage />
                        </ProtectedRoute>
                      } />
                      <Route path="/termos" element={<LegalPage />} />
                      <Route path="/privacidade" element={<LegalPage />} />

                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </React.Suspense>
                </BrowserRouter>
                <ToasterWrapper />
              </PrintProvider>
            </PWAInstallProvider>
          </OrganizationProvider>
        </AuthProvider>
      </QueryClientProvider>
    </ErrorBoundary>
  );
};

export default App;