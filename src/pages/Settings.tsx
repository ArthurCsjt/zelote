import logger from '@/utils/logger';
import { useState, useEffect } from 'react';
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
  const { user, logout } = useAuth();
  const { isAdmin, loading } = useProfileRole();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();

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
  const { role } = useProfileRole();
  const [params, setParams] = useSearchParams();

  const sections = [
    { id: 'perfil', label: 'Meu perfil', hint: 'Nome, senha e sair', icon: 'person', group: 'Você' },
    { id: 'aparencia', label: 'Aparência e avisos', hint: 'Tema, som, notificações e app', icon: 'palette', group: 'Você' },
    ...(isAdmin
      ? [
          { id: 'pessoas', label: 'Pessoas e acesso', hint: 'Usuários, convites e exceções', icon: 'group', group: 'Escola' },
          { id: 'locais', label: 'Locais e turmas', hint: 'Locais usados no agendamento', icon: 'meeting_room', group: 'Escola' },
          { id: 'dados', label: 'Dados e manutenção', hint: 'Importar planilhas e zona de risco', icon: 'database', group: 'Escola' },
        ]
      : []),
  ];
  const chosen = sections.find((x) => x.id === params.get('s'));
  const current = chosen ?? sections[0];
  const open = (id: string) => setParams(id ? { s: id } : {});

  const ROW = 'flex items-center justify-between gap-4 py-3';
  const CARD = 'rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4';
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
      <div className="max-w-5xl mx-auto pb-24 md:grid md:grid-cols-[240px_1fr] md:gap-6 md:items-start">
        <nav aria-label="Seções" className={cn('space-y-4 md:sticky md:top-20', chosen && 'max-md:hidden')}>
          <h1 className="text-2xl font-bold px-1">Configurações</h1>
          {['Você', 'Escola'].map((group) => {
            const items = sections.filter((x) => x.group === group);
            if (!items.length) return null;
            return (
              <div key={group}>
                <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider opacity-50">{group}</p>
                <div className="max-md:rounded-2xl max-md:border max-md:border-light-outline-variant/60 dark:max-md:border-dark-outline-variant max-md:divide-y max-md:divide-light-outline-variant/40 dark:max-md:divide-dark-outline-variant/60 md:space-y-1">
                  {items.map((x) => (
                    <button
                      key={x.id}
                      type="button"
                      aria-current={x.id === current.id ? 'page' : undefined}
                      onClick={() => open(x.id)}
                      className={cn(
                        'w-full min-h-14 md:min-h-11 px-3 flex items-center gap-3 text-left md:rounded-xl transition-colors',
                        x.id === current.id && 'md:bg-light-primary/10 md:text-light-primary dark:md:bg-dark-primary/20 dark:md:text-dark-primary'
                      )}
                    >
                      <span className="material-symbols-outlined text-[22px] opacity-70" aria-hidden="true">{x.icon}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold truncate">{x.label}</span>
                        <span className="block md:hidden text-xs opacity-60 truncate">{x.hint}</span>
                      </span>
                      <span className="material-symbols-outlined md:hidden opacity-40" aria-hidden="true">chevron_right</span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>

        <div className={cn('zs-corpo min-w-0 space-y-4', !chosen && 'max-md:hidden')}>
          <header>
            <button type="button" onClick={() => open('')} className="md:hidden h-10 -ml-1 inline-flex items-center gap-1 text-sm font-semibold text-light-primary dark:text-dark-primary">
              ‹ Configurações
            </button>
            <h2 className="text-xl">{current.label}</h2>
            <p className="text-sm opacity-60">{current.hint}</p>
          </header>

          {current.id === 'perfil' && (
            <>
              <UserProfileCard />
              <button type="button" onClick={handleLogout} className={cn(BTN, 'w-full text-red-600')}>Sair da conta</button>
            </>
          )}

          {current.id === 'aparencia' && (
            <>
              <section className={CARD}>
                <h3 className="text-sm mb-2">Tema</h3>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { key: 'light', label: 'Claro', bg: 'bg-[#eef3f9]' },
                    { key: 'azul', label: 'Azul', bg: 'bg-[#14213d]' },
                    { key: 'dark', label: 'Preto', bg: 'bg-black' },
                  ] as const).map((t) => (
                    <button key={t.key} type="button" aria-pressed={themeMode === t.key} onClick={() => selectTheme(t.key)}
                      className={cn('p-2 border rounded-xl space-y-2 text-sm', themeMode === t.key ? 'border-light-primary dark:border-dark-primary ring-2 ring-light-primary/30' : 'border-light-outline-variant/60 dark:border-dark-outline-variant')}>
                      <span className={cn('block h-12 rounded-lg border border-slate-400/30', t.bg)} aria-hidden="true" />
                      {t.label}
                    </button>
                  ))}
                </div>
              </section>
              <section className={cn(CARD, 'py-1 divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/60')}>
                {toggle('som', 'Som', 'Bipe na leitura e na confirmação', !audioMuted, handleAudioToggle)}
                {toggle('vibracao', 'Vibração', 'Em aparelhos compatíveis', !vibrationMuted, handleVibrationToggle)}
                {toggle('push', 'Notificações', 'Avisos neste aparelho', isSubscribed, (v) => (v ? subscribeToPush() : unsubscribeFromPush()), pushLoading)}
              </section>
              <section className={cn(CARD, 'py-1 divide-y divide-light-outline-variant/40 dark:divide-dark-outline-variant/60')}>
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
                  <span className="text-sm font-semibold">Atualizações</span>
                  <button type="button" className={BTN} onClick={checkForUpdates}>Verificar</button>
                </div>
              </section>
            </>
          )}

          {current.id === 'pessoas' && <UserManagement />}
          {current.id === 'locais' && <SpacesManagement />}
          {current.id === 'dados' && (
            <>
              <DataMaintenance />
              {role === 'super_admin' && <EmailTestCard />}
            </>
          )}
        </div>
      </div>
    </Layout>
  );
};

export default Settings;