// @ts-nocheck
import React from 'react';
import { isToday } from 'date-fns';
import { User, LogOut, ArrowLeft, Bell, Settings, Sun, Moon, Loader2, Activity, BellRing, BellOff, History, Clock, Search, X, Building2, Shield } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useOrganization } from '@/contexts/OrganizationContext';
import { useTheme } from '@/hooks/use-theme';
import { useNavigate, useLocation } from 'react-router-dom';
import { FloatingPillRail } from './home/FloatingPillRail';
import { useProfileRole } from '@/hooks/use-profile-role';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { NotificationFeed } from './NotificationFeed';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useDatabase } from '@/hooks/useDatabase';
import { useQuery } from '@tanstack/react-query';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Sheet, SheetContent, SheetTrigger, SheetClose } from '@/components/ui/sheet';
import { ZeloteTimeline } from '@/components/ui/release-time-line';

interface LayoutProps {
  children: React.ReactNode;
  title: string;
  subtitle?: string;
  showBackButton?: boolean;
  onBack?: () => void;
  backgroundClass?: string;
  headerRight?: React.ReactNode;
  showBackgroundGrid?: boolean;
  showFloatingShapes?: boolean;
}

const Layout: React.FC<LayoutProps> = ({
  children,
  title,
  subtitle,
  showBackButton,
  onBack,
  backgroundClass = 'bg-background',
  headerRight,
  showBackgroundGrid = false,
  showFloatingShapes = false,
}) => {
  const { user, logout } = useAuth();
  const { organization } = useOrganization();
  const { theme, setTheme } = useTheme();
  const [themeMode, setThemeMode] = React.useState<'light' | 'azul' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('zelote_theme_mode');
      if (saved === 'azul' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return theme === 'dark' ? 'dark' : 'light';
  });

  React.useEffect(() => {
    const isDark = themeMode === 'dark' || themeMode === 'azul';
    document.documentElement.classList.toggle('dark', isDark);
    if (themeMode === 'azul') {
      document.documentElement.setAttribute('data-theme', 'azul');
    } else if (themeMode === 'dark') {
      document.documentElement.setAttribute('data-theme', 'black');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    try {
      localStorage.setItem('zelote_theme_mode', themeMode);
    } catch {
      // ignore
    }
  }, [themeMode]);

  const handleSelectThemeMode = (next: 'light' | 'azul' | 'dark') => {
    setThemeMode(next);
    setTheme(next === 'light' ? 'light' : 'dark');
  };
  const navigate = useNavigate();
  const { role, loading: roleLoading } = useProfileRole();
  const { getNotifications, getLoanHistory } = useDatabase();
  const { toast } = useToast();
  const [isStandalone, setIsStandalone] = React.useState(false);
  const [timelineOpen, setTimelineOpen] = React.useState(false);
  const [notificationOpen, setNotificationOpen] = React.useState(false);
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  const touchStartXRef = React.useRef<number | null>(null);
  const touchStartYRef = React.useRef<number | null>(null);

  const handleTimelineTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTimelineTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const endX = e.changedTouches[0].clientX;
    const endY = e.changedTouches[0].clientY;
    const deltaX = endX - touchStartXRef.current;
    const deltaY = endY - touchStartYRef.current;

    // Fechar ao arrastar para a esquerda no mobile (deltaX negativo > 45px e movimento horizontal)
    if (deltaX < -45 && Math.abs(deltaX) > Math.abs(deltaY) * 1.1) {
      setTimelineOpen(false);
    }

    touchStartXRef.current = null;
    touchStartYRef.current = null;
  };

  const [timelineSearch, setTimelineSearch] = React.useState('');
  const [timelineFilter, setTimelineFilter] = React.useState('all');

  const canSeeHistory = role === 'admin' || role === 'super_admin';

  const { data: loanHistory = [], isLoading: historyLoading } = useQuery({
    queryKey: ['loan-history-timeline'],
    queryFn: getLoanHistory,
    enabled: timelineOpen && canSeeHistory,
  });

  const { data: notifications } = useQuery({
    queryKey: ['notifications'],
    queryFn: getNotifications,
    enabled: !!user,
    refetchInterval: 30000,
  });

  const unreadCount = notifications?.filter(n => !n.is_read && isToday(new Date(n.created_at))).length || 0;

  React.useEffect(() => {
    const checkStandalone = () => {
      const isStandaloneMode = window.matchMedia('(display-mode: standalone)').matches;
      const isInWebAppiOS = (window.navigator as any).standalone === true;
      const isInstalled = isStandaloneMode || isInWebAppiOS;
      setIsStandalone(isInstalled);
      if (isInstalled) {
        document.body.classList.add('standalone-mode');
      } else {
        document.body.classList.remove('standalone-mode');
      }
      return isInstalled;
    };
    checkStandalone();

    const displayModeQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (e: MediaQueryListEvent) => {
      setIsStandalone(e.matches);
      if (e.matches) {
        document.body.classList.add('standalone-mode');
      } else {
        document.body.classList.remove('standalone-mode');
      }
    };
    displayModeQuery.addEventListener('change', handleDisplayModeChange);
    return () => displayModeQuery.removeEventListener('change', handleDisplayModeChange);
  }, []);



  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleBackClick = () => {
    if (onBack) {
      onBack();
    } else {
      navigate(-1);
    }
  };

  return (
    <div className={cn(`min-h-screen text-foreground relative overflow-x-hidden ${isStandalone ? 'safe-area-top safe-area-bottom safe-area-left safe-area-right' : ''}`, backgroundClass)}>

      {/* Neo-Brutal Grid Background cobrindo toda a viewport de ponta a ponta */}
      {showBackgroundGrid && (
        <div
          className="fixed inset-0 neo-brutal-grid opacity-[0.04] dark:opacity-[0.06] pointer-events-none z-0"
          style={{ backgroundSize: '80px 80px' }}
        />
      )}

      {/* Floating Geometric Shapes nos cantos da tela inteira */}
      {showFloatingShapes && (
        <>
          <div className="fixed top-20 left-4 w-14 h-14 bg-primary rotate-12 neo-brutal-shadow animate-float pointer-events-none z-0 opacity-70" />
          <div className="fixed top-24 right-6 w-12 h-12 bg-warning rotate-45 neo-brutal-shadow animate-float-delayed pointer-events-none z-0 opacity-70" />
          <div className="fixed bottom-24 right-8 w-10 h-10 bg-success rotate-6 neo-brutal-shadow animate-float pointer-events-none z-0 opacity-70" />
          <div className="fixed bottom-20 left-6 w-12 h-12 bg-error -rotate-12 neo-brutal-shadow animate-float-delayed pointer-events-none z-0 opacity-70" />
        </>
      )}

      {/* Status Bar Overlay for iOS in standalone mode */}
      {isStandalone && <div className="status-bar-overlay" />}

      {/* Header */}
      <header className={cn("fixed top-0 left-0 right-0 z-50 transition-all duration-300 no-print", isStandalone ? 'safe-area-top' : '')}>
        {/* Neo-Brutalism Header Background */}
        <div className="absolute inset-0 bg-primary overflow-hidden">
          {/* Bottom Gradient Border — faixa animada (primary → warning → success) */}
          <div className="neo-header-flow absolute bottom-0 left-0 h-2 w-full" aria-hidden="true" />
        </div>

        <div className="relative max-w-7xl mx-auto pl-2 sm:pl-3 pr-3 sm:pr-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-14 sm:h-16">
            <div className="flex items-center gap-2 sm:gap-4 shrink-0">
              {showBackButton && (
                <button
                  onClick={handleBackClick}
                  className="p-1.5 sm:p-2 rounded-none border-2 border-transparent hover:border-white hover:bg-white/10 transition-all duration-200 touch-manipulation text-primary-foreground shadow-none hover:shadow-[2px_2px_0px_0px_rgba(255,255,255,0.5)] active:shadow-none translate-x-0 hover:translate-x-[-1px] hover:translate-y-[-1px]"
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
              )}
              <div className="flex flex-col">
                <div className="flex items-center gap-3">
                  <img
                    src={organization.logo_url || "/logo-header.svg"}
                    alt={organization.name || "Zelote"}
                    className="h-7 sm:h-10 w-auto object-contain neo-brutal-logo"
                  />
                  {organization.slug !== 'saojudas' && (
                    <span className="hidden sm:inline-block text-xs font-black uppercase tracking-wider px-2 py-0.5 bg-white/15 border border-white/30 text-primary-foreground">
                      {organization.name}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Optional page-level controls injected into the topbar (Desktop only) */}
            {headerRight && (
              <div className="hidden md:flex flex-1 items-center justify-center px-4 min-w-0">
                {headerRight}
              </div>
            )}

            <div className="flex items-center space-x-1 sm:space-x-2 shrink-0">

              {/* Botão de Linha do Tempo (Discreto no Canto Direito - Estilo Pilula de Perfil) */}
              {canSeeHistory && (
                <Sheet open={timelineOpen} onOpenChange={setTimelineOpen}>
                  <SheetTrigger asChild>
                    <Button
                      variant="ghost"
                      className={cn(
                        "h-9 pl-1 pr-2 sm:pr-3 rounded-full border border-white/20 bg-white/10 backdrop-blur-md hover:bg-white/20 flex items-center gap-2 transition-all duration-300",
                        "text-white hover:text-white hover:border-white/40"
                      )}
                      title="Abrir Linha do Tempo"
                    >
                      <div className="h-7 w-7 rounded-full bg-amber-400 flex items-center justify-center text-black font-bold ring-2 ring-white/20">
                        <Clock className="h-3.5 w-3.5 stroke-[2.5]" />
                      </div>
                      <span className="text-sm font-medium hidden sm:inline text-white/90">Timeline</span>
                    </Button>
                  </SheetTrigger>
                  <SheetContent
                    side="left"
                    hideCloseButton
                    onOpenAutoFocus={(e) => e.preventDefault()}
                    onTouchStart={handleTimelineTouchStart}
                    onTouchEnd={handleTimelineTouchEnd}
                    className="w-full sm:w-[520px] sm:max-w-[540px] p-0 border-none bg-transparent shadow-none overflow-hidden flex flex-col h-full z-50"
                  >
                    {/* BARRA SUPERIOR: ALINHAMENTO PERFEITO EM H-8 (32PX) COM MESMA BORDA */}
                    <div className="p-3 pb-1 sm:px-4 sm:pt-4 sm:pb-1 bg-transparent flex items-center gap-2 shrink-0 z-20">
                      <div className="relative flex-1 flex items-center h-8">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-black dark:text-white pointer-events-none z-10" />
                        <Input
                          value={timelineSearch}
                          onChange={(e) => setTimelineSearch(e.target.value)}
                          placeholder="PESQUISAR..."
                          className="pl-8 pr-2 h-8 py-0 text-xs font-bold uppercase rounded-none border-2 border-black dark:border-white bg-white dark:bg-zinc-900 text-black dark:text-white shadow-none focus-visible:ring-0 flex-1 leading-none box-border"
                        />
                      </div>
                      <Select value={timelineFilter} onValueChange={setTimelineFilter}>
                        <SelectTrigger className="w-[105px] h-8 py-0 px-2 text-xs font-bold uppercase rounded-none border-2 border-black dark:border-white bg-white dark:bg-zinc-900 text-black dark:text-white shadow-none flex items-center justify-between leading-none box-border">
                          <SelectValue placeholder="FILTRO" />
                        </SelectTrigger>
                        <SelectContent className="rounded-none border-2 border-black font-black uppercase text-xs">
                          <SelectItem value="all">TODOS</SelectItem>
                          <SelectItem value="ativo">ATIVOS</SelectItem>
                          <SelectItem value="devolvido">DEVOLVIDOS</SelectItem>
                          <SelectItem value="atrasado">ATRASADOS</SelectItem>
                        </SelectContent>
                      </Select>
                      <SheetClose className="h-8 w-8 shrink-0 flex items-center justify-center rounded-none border-2 border-black dark:border-white bg-white dark:bg-zinc-900 text-black dark:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shadow-none box-border">
                        <X className="h-3.5 w-3.5 stroke-[2.5]" />
                      </SheetClose>
                    </div>

                    <div ref={scrollContainerRef} className="flex-1 overflow-x-hidden overflow-y-auto no-scrollbar px-3.5 pt-0 pb-5 sm:px-5 sm:pt-0 sm:pb-5">
                      {historyLoading ? (
                        <div className="flex items-center justify-center p-12">
                          <Loader2 className="h-8 w-8 animate-spin text-primary" />
                        </div>
                      ) : (
                        <ZeloteTimeline
                          history={loanHistory}
                          searchTerm={timelineSearch}
                          statusFilter={timelineFilter}
                          containerRef={scrollContainerRef}
                          onSelectEmail={(email) => setTimelineSearch(email)}
                        />
                      )}
                    </div>
                  </SheetContent>
                </Sheet>
              )}

              {/* Dropdown de Perfil */}
              {user && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      variant="ghost"
                      className={cn(
                        "h-9 pl-1 pr-2 sm:pr-3 rounded-full border border-white/20 bg-white/10 backdrop-blur-md hover:bg-white/20 flex items-center gap-2 transition-all duration-300 sm:ml-2",
                        "text-white hover:text-white hover:border-white/40",
                      )}
                    >
                      <div className="h-7 w-7 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold ring-2 ring-white/20">
                        {roleLoading ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          user.email?.charAt(0).toUpperCase()
                        )}
                      </div>
                      <span className="text-sm font-medium hidden sm:inline text-white/90">
                        {user.email?.split('@')[0]}
                      </span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-72 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant shadow-xl rounded-xl p-2">
                    <div className="px-2 py-1.5">
                      <p className="text-sm font-semibold text-foreground truncate">{user.email}</p>
                      <p className="text-xs text-muted-foreground capitalize">{role || 'Usuário'}</p>
                    </div>
                    <DropdownMenuSeparator className="bg-border/50" />

                    {/* Seletor dos 3 temas: Claro, Azul, Preto */}
                    <div className="px-2 py-2">
                      <div className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-2">
                        Aparência
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            {
                              key: 'light',
                              label: 'Claro',
                              previewCls: 'border-light-outline-variant bg-light-surface-container-lowest',
                              barCls: 'bg-light-primary',
                            },
                            {
                              key: 'azul',
                              label: 'Azul',
                              previewCls: 'border-dark-outline-variant bg-dark-primary-container',
                              barCls: 'bg-dark-primary',
                            },
                            {
                              key: 'dark',
                              label: 'Preto',
                              previewCls: 'border-dark-outline-variant bg-dark-surface',
                              barCls: 'bg-dark-primary',
                            },
                          ] as const
                        ).map((opt) => {
                          const active = themeMode === opt.key;
                          return (
                            <button
                              key={opt.key}
                              type="button"
                              aria-pressed={active}
                              onClick={() => handleSelectThemeMode(opt.key)}
                              className={`theme-btn group flex flex-col items-center gap-1.5 p-2 rounded-sm transition-colors ${
                                active
                                  ? 'border-2 border-light-primary dark:border-dark-primary bg-light-primary/5 dark:bg-dark-primary/10'
                                  : 'border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary'
                              }`}
                            >
                              <span className={`w-full h-7 rounded-xs border relative overflow-hidden block ${opt.previewCls}`}>
                                <span className={`absolute left-1.5 bottom-1.5 w-4 h-1 rounded-full ${opt.barCls}`} />
                              </span>
                              <span
                                className={`font-label text-label-sm ${
                                  active
                                    ? 'text-light-on-surface dark:text-dark-on-surface'
                                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                }`}
                              >
                                {opt.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <DropdownMenuSeparator className="bg-border/50" />

                    <DropdownMenuItem
                      onClick={() => navigate('/settings')}
                      className="cursor-pointer rounded-lg focus:bg-zinc-100 dark:focus:bg-zinc-800"
                    >
                      <Settings className="h-4 w-4 mr-2 text-primary" />
                      Configurações
                    </DropdownMenuItem>

                    {(role === 'admin' || role === 'super_admin') && (
                      <DropdownMenuItem
                        onClick={() => navigate('/historico')}
                        className="cursor-pointer rounded-lg focus:bg-zinc-100 dark:focus:bg-zinc-800"
                      >
                        <History className="h-4 w-4 mr-2 text-primary" />
                        Histórico Completo
                      </DropdownMenuItem>
                    )}

                    {role === 'super_admin' && (
                      <DropdownMenuItem
                        onClick={() => navigate('/admin-saas')}
                        className="cursor-pointer rounded-lg focus:bg-zinc-100 dark:focus:bg-zinc-800"
                      >
                        <Shield className="h-4 w-4 mr-2 text-primary" />
                        Painel SaaS
                      </DropdownMenuItem>
                    )}

                    <DropdownMenuItem
                      onClick={handleLogout}
                      className="cursor-pointer rounded-lg text-red-600 focus:text-red-600 focus:bg-red-50 dark:focus:bg-red-950/30"
                    >
                      <LogOut className="h-4 w-4 mr-2" />
                      Sair
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          </div>

          {/* Mobile Secondary Row for Page Controls (when headerRight is provided) */}
          {headerRight && (
            <div className="md:hidden pb-2.5 pt-0.5 px-1 flex items-center justify-center w-full overflow-x-auto no-scrollbar">
              {headerRight}
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <FloatingPillRail />
      <main className={cn(
        "relative w-full max-w-none mx-auto px-3 sm:px-6 lg:pl-16 lg:pr-6 py-4 sm:py-6 no-bounce",
        headerRight ? "pt-28 md:pt-28" : "pt-20 sm:pt-24",
        isStandalone ? 'ios-bottom-safe' : ''
      )}>
        {/* Background Gradient Spot (otimizado sem blur filter pesado em tela cheia) */}
        <div
          className="fixed top-20 left-1/2 -translate-x-1/2 w-[800px] h-[400px] rounded-full -z-10 pointer-events-none no-print"
          style={{
            background: 'radial-gradient(ellipse at center, rgba(47, 107, 240, 0.08) 0%, rgba(47, 107, 240, 0) 70%)',
          }}
        />

        <div className="zl-page-enter">
          {children}
        </div>
      </main>

      {isStandalone && <div className="safe-area-bottom h-16 md:h-24 no-print" />}


    </div>
  );
};

export default Layout;