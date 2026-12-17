// ADIÇÃO: Importamos os hooks de autenticação que o Layout precisará
import { useAuth } from '@/contexts/AuthContext';
import { useProfileRole } from '@/hooks/use-profile-role';

import React, { useState, useEffect, Suspense } from "react";
import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate, Navigate } from 'react-router-dom';
import Layout from "@/components/Layout";
import { MainMenu } from "@/components/MainMenu";
import { LoadingSpinner } from "@/components/ui/loading-spinner";
import { useDatabase } from "@/hooks/useDatabase";
import { isNewLoan } from '@/utils/loanCalculations';

const RegistrationHub = React.lazy(() => import("@/components/RegistrationHub").then(m => ({ default: m.RegistrationHub })));
const InventoryHub = React.lazy(() => import("@/components/InventoryHub").then(m => ({ default: m.InventoryHub })));
const DashboardLayout = React.lazy(() => import("@/components/DashboardLayout").then(m => ({ default: m.DashboardLayout })));
const LoanHub = React.lazy(() => import("@/components/LoanHub").then(m => ({ default: m.LoanHub })));
const ReturnWrapper = React.lazy(() => import("@/components/ReturnWrapper").then(m => ({ default: m.ReturnWrapper })));
const AuditHub = React.lazy(() => import("@/components/audit/AuditHub").then(m => ({ default: m.AuditHub })));
const AuditProvider = React.lazy(() => import("@/providers/AuditProvider").then(m => ({ default: m.AuditProvider })));
const LoanHistory = React.lazy(() => import("@/components/LoanHistory").then(m => ({ default: m.LoanHistory })));
const QRCodeModal = React.lazy(() => import("@/components/QRCodeModal").then(m => ({ default: m.QRCodeModal })));

type AppView = 'menu' | 'registration' | 'dashboard' | 'inventory' | 'loan' | 'audit' | 'return' | 'scheduling' | 'quick-register' | 'history';

const viewRouteMap: Record<AppView, string> = {
  menu: '/',
  registration: '/cadastros',
  dashboard: '/dashboard',
  inventory: '/inventario',
  loan: '/emprestimos',
  return: '/devolucao',
  audit: '/contagem',
  history: '/historico',
  scheduling: '/agendamento',
  'quick-register': '/cadastros',
};

const getPathView = (pathname: string): AppView => {
  switch (pathname) {
    case '/cadastros': return 'registration';
    case '/dashboard': return 'dashboard';
    case '/inventario': return 'inventory';
    case '/emprestimos': return 'loan';
    case '/devolucao':
    case '/devolucoes': return 'return';
    case '/contagem':
    case '/auditoria': return 'audit';
    case '/historico': return 'history';
    default: return 'menu';
  }
};

const Index = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { isAdmin, loading: roleLoading, role } = useProfileRole();
  const { loading: dbLoading, getLoanHistory } = useDatabase();

  const pathView = getPathView(location.pathname);
  const [currentView, setCurrentView] = useState<AppView>(pathView);
  const [loanTabDefault, setLoanTabDefault] = useState<'form' | 'active'>('form');
  const [pendingReturnIds, setPendingReturnIds] = useState<string[]>([]);
  const [showQRCodeModal, setShowQRCodeModal] = useState(false);
  const [selectedChromebookId, setSelectedChromebookId] = useState<string | null>(null);
  const canSeeHistory = role === 'admin' || role === 'super_admin';

  // Sincronizar quando a URL mudar (ex: botão Voltar/Avançar do navegador ou recarregar F5)
  useEffect(() => {
    setCurrentView(pathView);
  }, [pathView]);

  const { data: history = [], isLoading: historyLoading } = useQuery({
    queryKey: ['loan-history'],
    queryFn: getLoanHistory,
    enabled: currentView === 'history' && canSeeHistory
  });

  // Capturar navegação vinda do agendamento ou menu de perfil
  useEffect(() => {
    if (location.state?.fromScheduling && location.state?.reservationData) {
      if (location.pathname !== '/emprestimos') {
        navigate('/emprestimos', { state: location.state, replace: true });
      }
      setCurrentView('loan');
      setLoanTabDefault('form');
    } else if (location.state?.view) {
      const targetView = location.state.view as AppView;
      const targetRoute = viewRouteMap[targetView];
      if (targetRoute && location.pathname !== targetRoute) {
        navigate(targetRoute, { replace: true });
      }
    }
  }, [location.state, location.pathname, navigate]);

  const handleNavigation = (view: AppView, tab?: 'form' | 'active', chromebookId?: string) => {
    if (tab) setLoanTabDefault(tab);
    if (chromebookId && view === 'return') {
      setPendingReturnIds(prev => prev.includes(chromebookId) ? prev : [...prev, chromebookId]);
    }
    if (view === 'scheduling') {
      navigate('/agendamento');
      return;
    }
    const targetRoute = viewRouteMap[view] || '/';
    setCurrentView(view);
    if (location.pathname !== targetRoute) {
      navigate(targetRoute, { state: { tab, chromebookId } });
    }
  };

  const handleBackToMenu = () => {
    setCurrentView('menu');
    setLoanTabDefault('form');
    setPendingReturnIds([]);
    navigate('/');
  };

  const handleGenerateQrCode = (chromebookId: string) => {
    setSelectedChromebookId(chromebookId);
    setShowQRCodeModal(true);
    handleNavigation('inventory');
  };

  const handleRegistrationSuccess = (newChromebook: any) => {
    setSelectedChromebookId(newChromebook.chromebook_id);
    setShowQRCodeModal(true);
    handleNavigation('inventory');
  };

  const handleReturnSuccess = () => {
    handleBackToMenu();
  };

  const handleNavigateToReturnView = (chromebookId: string) => {
    handleNavigation('return', undefined, chromebookId);
  };

  const renderCurrentView = () => {
    const isAdminOrSuper = role === 'admin' || role === 'super_admin';

    // Usuários sem privilégio administrativo que chegam ao menu raiz são direcionados ao Agendamento
    if (!isAdminOrSuper && currentView === 'menu') {
      return <Navigate to="/agendamento" replace />;
    }

    // Telas estritamente administrativas de gestão e auditoria
    if (!isAdminOrSuper && (currentView === 'registration' || currentView === 'audit')) {
      return <div className="p-8 text-center font-bold text-red-500 uppercase">Acesso Negado</div>;
    }

    switch (currentView) {
      case 'registration':
        return <RegistrationHub onBack={handleBackToMenu} onRegistrationSuccess={handleRegistrationSuccess} />;
      case 'dashboard':
        return <DashboardLayout onBack={handleBackToMenu} />;
      case 'inventory':
        return <InventoryHub onBack={handleBackToMenu} onGenerateQrCode={handleGenerateQrCode} />;
      case 'loan':
        return <LoanHub
          onBack={handleBackToMenu}
          defaultTab={loanTabDefault}
          onNavigateToReturnView={handleNavigateToReturnView}
          initialReservationData={location.state?.reservationData}
        />;
      case 'return':
        return <ReturnWrapper
          onBack={handleBackToMenu}
          initialDeviceIds={pendingReturnIds}
          onReturnSuccess={handleReturnSuccess}
        />;
      case 'audit':
        return (
          <AuditProvider>
            <AuditHub />
          </AuditProvider>
        );
      case 'history':
        if (!canSeeHistory) return <div className="p-8 text-center font-bold text-red-500 uppercase">Acesso Negado</div>;
        return <LoanHistory
          history={history || []}
          isNewLoan={(loan) => isNewLoan(loan.loan_date)}
        />;
      case 'scheduling':
        return <Navigate to="/agendamento" replace />;
      default:
        return (
          <div className="space-y-8">
            <MainMenu onNavigate={handleNavigation} />
          </div>
        );
    }
  };

  const getViewTitle = (): string => {
    switch (currentView) {
      case 'registration': return 'Hub de Cadastros';
      case 'dashboard': return 'Dashboard';
      case 'inventory': return 'Hub de Inventário';
      case 'loan': return 'Empréstimos';
      case 'return': return 'Registrar Devolução';
      case 'audit': return 'Sistema de Contagem';
      case 'history': return 'Histórico Completo';
      case 'scheduling': return 'Agendamento';
      default: return 'Zelote';
    }
  };

  const getViewSubtitle = (): string => {
    switch (currentView) {
      case 'registration': return 'Gerencie o cadastro de equipamentos e usuários';
      case 'dashboard': return 'Análise de uso e estatísticas';
      case 'inventory': return 'Visualize e gerencie o inventário';
      case 'loan': return 'Realize novos empréstimos e veja ativos';
      case 'return': return 'Registre a devolução de equipamentos';
      case 'audit': return 'Realize a contagem física do inventário';
      case 'history': return 'Visualize todo o histórico de empréstimos e devoluções';
      case 'scheduling': return 'Reserve lotes de equipamentos para suas aulas';
      default: return 'Controle de Chromebooks';
    }
  };

  // Views com formulários e interação ativa nunca devem ser desmontadas por requisições de banco em background
  const isFormView = currentView === 'loan' || currentView === 'return' || currentView === 'registration' || currentView === 'scheduling';
  const loading = roleLoading || (!isFormView && dbLoading) || (currentView === 'history' && historyLoading);

  const menuBackgroundClass = currentView === 'menu'
    ? 'bg-background'
    : 'bg-background';

  return (
    <>
      {currentView === 'menu' ? (
        <Suspense fallback={<div className="flex justify-center items-center h-64"><LoadingSpinner /></div>}>
          {roleLoading ? <div className="flex justify-center items-center h-64"><LoadingSpinner /></div> : renderCurrentView()}
        </Suspense>
      ) : <Layout
        title={getViewTitle()}
        subtitle={getViewSubtitle()}
        showBackButton={currentView !== 'menu'}
        onBack={handleBackToMenu}
        backgroundClass={menuBackgroundClass}
      >
        {(roleLoading || (loading && currentView !== 'menu' && !isFormView)) ? (
          <div className="flex justify-center items-center h-64"><LoadingSpinner /></div>
        ) : (
          <Suspense fallback={<div className="flex justify-center items-center h-64"><LoadingSpinner /></div>}>
            {renderCurrentView()}
          </Suspense>
        )}
      </Layout>}
      <Suspense fallback={null}>
        <QRCodeModal open={showQRCodeModal} onOpenChange={(open) => setShowQRCodeModal(open)} chromebookId={selectedChromebookId as string} />
      </Suspense>
    </>
  );
};

export default Index;