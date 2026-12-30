import logger from '@/utils/logger';
import { useState, useEffect, useRef } from 'react';
import Layout from '@/components/Layout';
import { useProfileRole } from '@/hooks/use-profile-role';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { setThemeModeValue, useThemeMode, type ThemeMode } from '@/lib/themeMode';
import '@/styles/zelote-settings.css';
import { UserManagement } from './parts/UserManagement';
import { DataMaintenance } from '@/components/DataMaintenance';
import { EmailTestCard } from '@/components/EmailTestCard';
import { UserProfileCard } from '@/components/settings/UserProfileCard';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { usePWAInstall } from '@/contexts/PWAInstallContext';
import { useTheme } from '@/hooks/use-theme';
import { useToast } from '@/hooks/use-toast';
import {
  soundEffects,
  isAudioMuted,
  setAudioMuted,
  isVibrationMuted,
  setVibrationMuted,
} from '@/utils/audioFeedback';
import { cn } from '@/lib/utils';
import { SpacesManagement } from '@/components/settings/SpacesManagement';

const Settings = () => {
  const { user, username, logout } = useAuth();
  const { isAdmin, role, loading } = useProfileRole();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { setTheme } = useTheme();

  // Web Push & PWA
  const { isSubscribed, subscribeToPush, unsubscribeFromPush, loading: pushLoading } = usePushNotifications();
  const { isInstalled, isIOS, isAndroid, promptInstall, openInstallGuide } = usePWAInstall();

  // Audio & Vibration Settings State
  const [audioMuted, setAudioMutedState] = useState<boolean>(() => isAudioMuted());
  const [vibrationMuted, setVibrationMutedState] = useState<boolean>(() => isVibrationMuted());

  const handleAudioToggle = (checked: boolean) => {
    // checked = sound ON (unmuted)
    const muted = !checked;
    setAudioMuted(muted);
    setAudioMutedState(muted);
    if (checked) {
      soundEffects.playSuccessBeep();
      toast({
        title: "Bipes Sonoros Ativados",
        description: "O sistema emitirá bipes na leitura e confirmação.",
      });
    } else {
      toast({
        title: "Bipes Sonoros Silenciados",
        description: "Os sons de feedback foram desativados.",
      });
    }
  };

  const handleVibrationToggle = (checked: boolean) => {
    // checked = vibration ON (unmuted)
    const muted = !checked;
    setVibrationMuted(muted);
    setVibrationMutedState(muted);
    if (checked) {
      soundEffects.vibrate(100);
      toast({
        title: "Vibração Háptica Ativada",
        description: "O dispositivo vibrará ao escanear códigos e confirmar ações.",
      });
    } else {
      toast({
        title: "Vibração Háptica Desativada",
        description: "O feedback tátil foi silenciado.",
      });
    }
  };

  const checkForUpdates = async () => {
    try {
      const registration = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
      if (!registration) {
        toast({ title: 'Não dá para verificar neste navegador' });
        return;
      }
      await registration.update();
      const found = Boolean(registration.installing || registration.waiting);
      toast(found
        ? { title: 'Nova versão encontrada', description: 'Ela será aplicada ao recarregar o app.' }
        : { title: 'Nenhuma versão nova encontrada' });
    } catch (error) {
      logger.error('Erro ao verificar atualização:', error);
      toast({ title: 'Erro ao verificar', description: 'Tente novamente mais tarde.', variant: 'destructive' });
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const themeMode = useThemeMode();
  const selectTheme = (next: ThemeMode) => {
    setThemeModeValue(next);
    setTheme(next === 'light' ? 'light' : 'dark');
  };
  const [params, setParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        setSearchQuery('');
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const themeLabels: Record<ThemeMode, string> = {
    light: 'Claro',
    azul: 'Azul',
    dark: 'Preto',
  };

  const sections = [
    {
      id: 'visao-geral',
      label: 'Visão geral',
      hint: 'Resumo e atalhos rápidos',
      icon: 'space_dashboard',
      group: 'Você',
      keywords: 'resumo início inicio status atalhos configurações configuracoes',
    },
    {
      id: 'perfil',
      label: 'Meu perfil',
      hint: 'Nome, senha e sair',
      icon: 'person',
      group: 'Você',
      keywords: 'nome email e-mail senha conta sair logout',
    },
    {
      id: 'aparencia',
      label: 'Aparência e avisos',
      hint: 'Tema, som, notificações e app',
      icon: 'palette',
      group: 'Você',
      keywords: 'tema claro azul preto escuro som bipe vibração vibracao notificações notificacoes push instalar pwa atualização atualizacao',
    },
    ...(isAdmin
      ? [
          {
            id: 'pessoas',
            label: 'Pessoas e acesso',
            hint: 'Usuários, convites e exceções',
            icon: 'group',
            group: 'Escola',
            keywords: 'usuários usuarios professores funções funcoes permissões permissoes regras email e-mail convites',
          },
          {
            id: 'locais',
            label: 'Locais e turmas',
            hint: 'Locais usados no agendamento',
            icon: 'meeting_room',
            group: 'Escola',
            keywords: 'salas locais turmas espaços espacos agendamento multiuso',
          },
          {
            id: 'dados',
            label: 'Dados e manutenção',
            hint: 'Importar planilhas e zona de risco',
            icon: 'database',
            group: 'Escola',
            keywords: 'importar alunos professores planilha csv manutenção manutencao limpeza exclusão exclusao risco email teste',
          },
        ]
      : []),
  ];

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredSections = normalizedQuery
    ? sections.filter(
        (x) =>
          x.label.toLowerCase().includes(normalizedQuery) ||
          x.hint.toLowerCase().includes(normalizedQuery) ||
          x.keywords.toLowerCase().includes(normalizedQuery)
      )
    : sections;

  const chosen = sections.find((x) => x.id === params.get('s'));
  const current = chosen ?? sections[0];
  const open = (id: string) => setParams(id ? { s: id } : {});

  const ROW = 'flex items-center justify-between gap-4 py-3.5';
  const CARD = 'rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 lg:p-6';
  const BTN = 'h-10 px-4 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant text-sm font-semibold';
  const toggle = (id: string, title: string, hint: string, checked: boolean, onChange: (v: boolean) => void, disabled = false) => (
    <div className={ROW}>
      <label htmlFor={id} className="min-w-0">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs opacity-60">{hint}</span>
      </label>
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
    </div>
  );

  if (loading) {
    return (
      <Layout title="Configurações" showBackButton onBack={() => navigate('/')}>
        <p role="status" className="py-16 text-center text-sm opacity-70">Carregando…</p>
      </Layout>
    );
  }

  return (
    <Layout title="Configurações" showBackButton onBack={() => (chosen && window.innerWidth < 768 ? open('') : navigate('/'))}>
      <div className="zs-shell w-full max-w-[1600px] pb-24 lg:pl-5 lg:-mt-7 md:grid md:grid-cols-[228px_minmax(0,1fr)] md:gap-6 lg:gap-7 md:items-start">
        <nav
          aria-label="Seções"
          className={cn(
            'zs-sidebar-card md:rounded-3xl md:border md:border-light-outline-variant/60 dark:md:border-dark-outline-variant md:bg-light-surface-container-lowest/85 dark:md:bg-dark-surface-container/85 md:backdrop-blur-xl md:p-3 space-y-3.5 md:sticky md:top-[68px] md:max-h-[calc(100dvh-84px)] md:overflow-y-auto no-scrollbar',
            chosen && 'max-md:hidden'
          )}
        >
          <div className="px-2 pt-1">
            <h1 className="text-lg font-bold tracking-tight">Configurações</h1>
          </div>
          <div className="relative px-0.5">
            <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[17px] opacity-45" aria-hidden="true">
              search
            </span>
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar..."
              aria-label="Buscar configuração"
              className="h-9 w-full rounded-xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low pl-8 pr-12 text-[13px] outline-none focus:border-light-primary dark:focus:border-dark-primary focus:ring-2 focus:ring-light-primary/20"
            />
            {!searchQuery && (
              <kbd className="hidden md:inline-flex pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 items-center rounded-md border border-light-outline-variant/70 dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-1.5 py-0.5 font-mono text-[10px] font-medium opacity-60">
                Ctrl K
              </kbd>
            )}
          </div>
          {filteredSections.length === 0 ? (
            <p className="px-3 py-4 text-xs opacity-60">Nenhuma seção encontrada para &ldquo;{searchQuery}&rdquo;.</p>
          ) : (
            ['Você', 'Escola'].map((group) => {
              const items = filteredSections.filter((x) => x.group === group);
              if (!items.length) return null;
              return (
                <div key={group} role="group" aria-label={group}>
                  <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider opacity-50">{group}</p>
                  <div className="max-md:rounded-2xl max-md:border max-md:border-light-outline-variant/60 dark:max-md:border-dark-outline-variant max-md:divide-y max-md:divide-light-outline-variant/40 dark:max-md:divide-dark-outline-variant/60 md:space-y-0.5">
                    {items.map((x) => {
                      const active = x.id === current.id;
                      return (
                        <button
                          key={x.id}
                          type="button"
                          aria-current={active ? 'page' : undefined}
                          onClick={() => open(x.id)}
                          className={cn(
                            'group relative w-full min-h-14 md:min-h-9 md:h-9 px-2.5 flex items-center gap-2.5 text-left text-[13px] md:rounded-xl transition-all duration-150 active:scale-[0.98]',
                            active
                              ? 'md:bg-light-primary/10 dark:md:bg-dark-primary/20 md:text-light-primary dark:md:text-dark-primary font-semibold'
                              : 'font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant md:hover:bg-light-surface-container dark:md:hover:bg-dark-surface-container-high md:hover:text-light-on-surface dark:md:hover:text-dark-on-surface'
                          )}
                        >
                          {active && (
                            <span
                              className="hidden md:block absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-light-primary dark:bg-dark-primary"
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className="material-symbols-outlined w-5 flex justify-center shrink-0 transition-transform group-hover:scale-110"
                            style={{
                              fontSize: '19px',
                              lineHeight: 1,
                              fontVariationSettings: active
                                ? "'FILL' 1, 'wght' 500, 'GRAD' 0, 'opsz' 24"
                                : "'FILL' 0, 'wght' 450, 'GRAD' 0, 'opsz' 24",
                            }}
                            aria-hidden="true"
                          >
                            {x.icon}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate">{x.label}</span>
                            <span className="block md:hidden text-xs opacity-60 font-normal truncate">{x.hint}</span>
                          </span>
                          <span className="md:hidden shrink-0 flex items-center" aria-hidden="true">
                            <span className="material-symbols-outlined opacity-40" style={{ fontSize: '18px' }}>chevron_right</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </nav>

        <div key={current.id} className={cn('zs-corpo min-w-0 space-y-6', !chosen && 'max-md:hidden')}>
          <header className="space-y-1">
            <button type="button" onClick={() => open('')} className="md:hidden h-10 -ml-1 inline-flex items-center gap-1 text-sm font-semibold text-light-primary dark:text-dark-primary">
              ‹ Configurações
            </button>
            <h2 className="text-xl">{current.label}</h2>
            <p className="text-sm opacity-60">{current.hint}</p>
          </header>

          {current.id === 'visao-geral' && (
            <div className="space-y-4">
              <section className={cn(CARD, 'flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4')}>
                <div className="min-w-0 space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider opacity-50">Sua conta</p>
                  <h3 className="text-base font-bold truncate">
                    {username || (user?.user_metadata?.full_name as string | undefined) || user?.email?.split('@')[0] || 'Usuário'}
                  </h3>
                  <p className="text-xs opacity-65 truncate">{user?.email || 'E-mail institucional'}</p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="inline-flex items-center rounded-full border border-light-outline-variant/60 dark:border-dark-outline-variant px-2.5 py-1 text-xs font-semibold">
                    {role === 'super_admin' ? 'Super Admin' : isAdmin ? 'Administrador' : 'Usuário'}
                  </span>
                  <button type="button" className={BTN} onClick={() => open('perfil')}>
                    Editar perfil
                  </button>
                </div>
              </section>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => open('aparencia')}
                  className={cn(CARD, 'text-left flex items-center justify-between gap-3 transition-colors hover:border-light-primary/60 dark:hover:border-dark-primary/60')}
                >
                  <div className="min-w-0">
                    <span className="block text-xs opacity-60">Tema atual</span>
                    <span className="block text-sm font-semibold">{themeLabels[themeMode]}</span>
                  </div>
                  <span className="material-symbols-outlined opacity-50" aria-hidden="true">palette</span>
                </button>
                <button
                  type="button"
                  onClick={() => open('aparencia')}
                  className={cn(CARD, 'text-left flex items-center justify-between gap-3 transition-colors hover:border-light-primary/60 dark:hover:border-dark-primary/60')}
                >
                  <div className="min-w-0">
                    <span className="block text-xs opacity-60">Notificações</span>
                    <span className="block text-sm font-semibold">{isSubscribed ? 'Ativadas' : 'Desativadas'}</span>
                  </div>
                  <span className="material-symbols-outlined opacity-50" aria-hidden="true">
                    {isSubscribed ? 'notifications_active' : 'notifications_off'}
                  </span>
                </button>
              </div>

              <section className={cn(CARD, 'space-y-3')}>
                <h3 className="text-sm font-semibold">Atalhos rápidos</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {sections
                    .filter((x) => x.id !== 'visao-geral')
                    .map((x) => (
                      <button
                        key={x.id}
                        type="button"
                        onClick={() => open(x.id)}
                        className="flex items-center gap-3 rounded-xl border border-light-outline-variant/50 dark:border-dark-outline-variant p-3 text-left transition-colors hover:border-light-primary/60 dark:hover:border-dark-primary/60"
                      >
                        <span className="material-symbols-outlined text-[20px] opacity-70" aria-hidden="true">{x.icon}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold truncate">{x.label}</span>
                          <span className="block text-xs opacity-60 truncate">{x.hint}</span>
                        </span>
                        <span className="material-symbols-outlined text-[18px] opacity-40" aria-hidden="true">chevron_right</span>
                      </button>
                    ))}
                </div>
              </section>
            </div>
          )}

          {current.id === 'perfil' && (
            <div className="space-y-6">
              <UserProfileCard />
              <Separator />
              {/* Sessão / Danger Zone — adaptado de 21st.dev Account Settings (ID 46773) */}
              <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
                <div className="space-y-1">
                  <h3 className="text-base font-semibold tracking-tight">Sessão</h3>
                  <p className="text-xs opacity-65 leading-relaxed">
                    Encerre sua sessão atual neste dispositivo. Você poderá entrar novamente com sua conta institucional.
                  </p>
                </div>
                <div className="lg:col-span-2 rounded-2xl border border-red-500/25 bg-red-500/[0.03] dark:bg-red-500/[0.06] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-semibold">Sair da conta</p>
                    <p className="text-xs opacity-70 truncate">
                      Conectado como {user?.email || 'usuário atual'}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleLogout}
                    className="h-9 px-4 rounded-xl text-xs font-semibold text-red-600 dark:text-red-400 border-red-500/30 hover:bg-red-500/10 shrink-0 max-sm:w-full"
                  >
                    <LogOut className="h-3.5 w-3.5 mr-1.5" />
                    Sair da conta
                  </Button>
                </div>
              </section>
            </div>
          )}

          {current.id === 'aparencia' && (
            <div className="space-y-6">
              {/* Tema — layout lg:grid-cols-3 adaptado de ID 46773 */}
              <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
                <div className="space-y-1">
                  <h3 className="text-base font-semibold tracking-tight">Tema</h3>
                  <p className="text-xs opacity-65 leading-relaxed">
                    Escolha a aparência do Zelote. A preferência fica salva neste navegador.
                  </p>
                </div>
                <div className={cn(CARD, 'lg:col-span-2')}>
                  <div className="grid grid-cols-3 gap-2.5">
                    {([
                      { key: 'light', label: 'Claro', bg: 'bg-[#eef3f9]' },
                      { key: 'azul', label: 'Azul', bg: 'bg-[#14213d]' },
                      { key: 'dark', label: 'Preto', bg: 'bg-black' },
                    ] as const).map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        aria-pressed={themeMode === t.key}
                        onClick={() => selectTheme(t.key)}
                        className={cn(
                          'p-2 border rounded-xl space-y-2 text-xs font-semibold transition-colors',
                          themeMode === t.key
                            ? 'border-light-primary dark:border-dark-primary ring-2 ring-light-primary/25 text-light-primary dark:text-dark-primary'
                            : 'border-light-outline-variant/60 dark:border-dark-outline-variant hover:border-light-primary/40'
                        )}
                      >
                        <span className={cn('block h-12 rounded-lg border border-slate-400/30', t.bg)} aria-hidden="true" />
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <Separator />

              {/* Avisos e feedback */}
              <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
                <div className="space-y-1">
                  <h3 className="text-base font-semibold tracking-tight">Avisos e feedback</h3>
                  <p className="text-xs opacity-65 leading-relaxed">
                    Controle sons de leitura, vibração háptica e notificações neste aparelho.
                  </p>
                </div>
                <div className={cn(CARD, 'lg:col-span-2 py-1 divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/60')}>
                  {toggle('som', 'Som', 'Bipe na leitura e na confirmação', !audioMuted, handleAudioToggle)}
                  {toggle('vibracao', 'Vibração', 'Em aparelhos compatíveis', !vibrationMuted, handleVibrationToggle)}
                  {toggle('push', 'Notificações', 'Avisos neste aparelho', isSubscribed, (v) => (v ? subscribeToPush() : unsubscribeFromPush()), pushLoading)}
                </div>
              </section>

              <Separator />

              {/* Aplicativo PWA */}
              <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8">
                <div className="space-y-1">
                  <h3 className="text-base font-semibold tracking-tight">Aplicativo</h3>
                  <p className="text-xs opacity-65 leading-relaxed">
                    Instale o Zelote na tela inicial e verifique se há atualizações disponíveis.
                  </p>
                </div>
                <div className={cn(CARD, 'lg:col-span-2 py-1 divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/60')}>
                  <div className={ROW}>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">Instalar o Zelote</span>
                      <span className="block text-xs opacity-60">{isInstalled ? 'Já instalado neste aparelho' : 'Abrir como aplicativo'}</span>
                    </span>
                    {!isInstalled && (
                      <button type="button" className={BTN} onClick={() => (isIOS ? openInstallGuide() : promptInstall())}>Instalar</button>
                    )}
                  </div>
                  <div className={ROW}>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold">Atualizações</span>
                      <span className="block text-xs opacity-60">Checar nova versão do aplicativo</span>
                    </span>
                    <button type="button" className={BTN} onClick={checkForUpdates}>Verificar</button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {current.id === 'pessoas' && <UserManagement />}
          {current.id === 'locais' && <SpacesManagement />}
          {current.id === 'dados' && (
            <div className="space-y-6">
              <DataMaintenance />
              {role === 'super_admin' && (
                <>
                  <Separator />
                  <EmailTestCard />
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default Settings;