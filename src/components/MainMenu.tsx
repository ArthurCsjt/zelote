import React, { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { QrCode, X } from 'lucide-react';
import { requestCamera } from '@/lib/cameraRequest';
import { QRCodeReader } from '@/components/QRCodeReader';
import { fetchCartsWithSlots } from '@/services/cartService';
import { getLoanHistory } from '@/services/loanService';
import { supabase } from '@/integrations/supabase/client';
import type { CartsSnapshot } from '@/types/carts';
import type { LoanHistoryItem } from '@/types/database';
import type { ActivityFeedItem } from '@/types/zelote-home';
import {
  HOME_DOCK_TARGETS,
  HOME_MORE_TARGETS,
  HOME_MODULES,
  type HomeDockTarget,
  type HomeModuleTarget,
  type HomeMoreMenuItemId,
} from './home/homeNavigation';
import { HeroBanner } from './home/HeroBanner';
import { FleetSection } from './home/FleetSection';
import { RecentActivityCard } from './home/RecentActivityCard';
import { ScanCard } from './home/ScanCard';
import { SchedulingPulseCard } from './home/SchedulingPulseCard';
import { BuildingMapSection } from './home/BuildingMapSection';
import { LiquidGlassTabBar, type LiquidGlassTabItem } from '@/components/ui/liquid-glass-tab-bar';
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { toast } from 'sonner';
import '@/styles/zelote-home.css';
import '@/styles/zelote-mobile.css';
import '@/styles/liquid-glass-nav.css';
import '@/styles/zelote-motion.css';

// Última leitura dos carrinhos: ao voltar ao início eles aparecem na hora
let cachedFleet: CartsSnapshot | null = null;
supabase.auth.onAuthStateChange?.((event) => {
  if (event === 'SIGNED_OUT' || event === 'SIGNED_IN') cachedFleet = null;
});

const HOME_DOCK_ITEMS: { target: HomeDockTarget; label: string }[] = HOME_DOCK_TARGETS.map(
  (target) => ({
    target,
    label: target === 'more' ? 'Mais' : HOME_MODULES[target].shortLabel,
  })
);

const tabIcon = (name: string) => (
  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">{name}</span>
);
const MOBILE_TABS: LiquidGlassTabItem[] = [
  { id: 'hoje', label: 'Hoje', icon: tabIcon('home') },
  { id: 'carrinhos', label: 'Carrinhos', icon: tabIcon('shelves') },
  { id: 'salas', label: 'Salas', icon: tabIcon('door_front') },
  { id: 'more', label: 'Mais', icon: tabIcon('more_horiz') },
];

const MORE_MENU_ITEMS: {
  id: HomeMoreMenuItemId;
  label: string;
  description: string;
}[] = HOME_MORE_TARGETS.map((id) => ({
  id,
  label: HOME_MODULES[id].label,
  description: HOME_MODULES[id].description,
}));

// O que saiu da barra inferior aparece na mesma lista do "Mais"
const SHEET_ITEMS = [
  ...(['scheduling', 'inventory', 'dashboard'] as const).map((id) => ({
    id,
    label: HOME_MODULES[id].label,
    description: HOME_MODULES[id].description,
  })),
  ...MORE_MENU_ITEMS,
];

/* Ícones preenchidos autorais no estilo SF Symbols — mesmo padrão da barra do Agendamento */
const DockIcon: React.FC<{ target: HomeDockTarget }> = React.memo(({ target }) => {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'currentColor',
    'aria-hidden': true,
    className: 'h-[19px] w-[19px]',
  } as const;

  switch (target) {
    case 'loan':
      return (
        <svg {...common}>
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M5.5 3.5h3A2 2 0 0 1 10.5 5.5v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Zm1 2.4a.6.6 0 0 0-.6.6v1a.6.6 0 0 0 .6.6h1a.6.6 0 0 0 .6-.6v-1a.6.6 0 0 0-.6-.6h-1ZM15.5 3.5h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Zm1 2.4a.6.6 0 0 0-.6.6v1a.6.6 0 0 0 .6.6h1a.6.6 0 0 0 .6-.6v-1a.6.6 0 0 0-.6-.6h-1ZM5.5 13.5h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2Zm1 2.4a.6.6 0 0 0-.6.6v1a.6.6 0 0 0 .6.6h1a.6.6 0 0 0 .6-.6v-1a.6.6 0 0 0-.6-.6h-1Z"
          />
          <rect x="13.5" y="13.5" width="3" height="3" rx="1" />
          <rect x="17.5" y="13.5" width="3" height="3" rx="1" />
          <rect x="13.5" y="17.5" width="3" height="3" rx="1" />
          <rect x="17.5" y="17.5" width="3" height="3" rx="1" />
        </svg>
      );
    case 'return':
      return (
        <svg {...common}>
          <path d="M12 2.75A1.25 1.25 0 0 1 13.25 4v6.44l1.72-1.72a1.25 1.25 0 0 1 1.77 1.77l-3.85 3.85a1.25 1.25 0 0 1-1.77 0L7.26 10.5a1.25 1.25 0 0 1 1.77-1.77l1.72 1.72V4A1.25 1.25 0 0 1 12 2.75Z" />
          <path d="M4 14.5a1 1 0 0 1 1 1v1.75c0 .97.78 1.75 1.75 1.75h10.5c.97 0 1.75-.78 1.75-1.75V15.5a1 1 0 1 1 2 0v1.75A3.75 3.75 0 0 1 17.25 21H6.75A3.75 3.75 0 0 1 3 17.25V15.5a1 1 0 0 1 1-1Z" />
        </svg>
      );
    case 'scheduling':
      return (
        <svg {...common}>
          <path d="M7.5 2.5a1 1 0 0 1 1 1V5h7V3.5a1 1 0 1 1 2 0V5h.75A3.25 3.25 0 0 1 21.5 8.25v10A3.25 3.25 0 0 1 18.25 21.5H5.75A3.25 3.25 0 0 1 2.5 18.25v-10A3.25 3.25 0 0 1 5.75 5H6.5V3.5a1 1 0 0 1 1-1Zm12 7.25h-15v8.5c0 .69.56 1.25 1.25 1.25h12.5c.69 0 1.25-.56 1.25-1.25v-8.5Z" />
        </svg>
      );
    case 'inventory':
      return (
        <svg {...common}>
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M5.25 4.25h13.5a3 3 0 0 1 3 3v6.5a3 3 0 0 1-3 3H5.25a3 3 0 0 1-3-3v-6.5a3 3 0 0 1 3-3Zm0 2.1a.9.9 0 0 0-.9.9v6.5c0 .5.4.9.9.9h13.5c.5 0 .9-.4.9-.9v-6.5a.9.9 0 0 0-.9-.9H5.25Z"
          />
          <path d="M2.75 18.35h18.5a1.15 1.15 0 0 1 0 2.3H2.75a1.15 1.15 0 0 1 0-2.3Z" />
        </svg>
      );
    case 'dashboard':
      return (
        <svg {...common}>
          <rect x="3.5" y="13" width="4.5" height="7.5" rx="2" />
          <rect x="9.75" y="6.5" width="4.5" height="14" rx="2" />
          <rect x="16" y="10" width="4.5" height="10.5" rx="2" />
        </svg>
      );
    case 'more':
      return (
        <svg {...common}>
          <circle cx="5.5" cy="12" r="1.9" />
          <circle cx="12" cy="12" r="1.9" />
          <circle cx="18.5" cy="12" r="1.9" />
        </svg>
      );
    default:
      return null;
  }
});
DockIcon.displayName = 'DockIcon';

/* Ícones preenchidos do menu "Mais" no mesmo estilo SF Symbols */
const MoreMenuIcon: React.FC<{ id: HomeMoreMenuItemId }> = React.memo(({ id }) => {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'currentColor',
    'aria-hidden': true,
    className: 'h-[21px] w-[21px]',
  } as const;

  switch (id) {
    case 'registration':
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3.1" />
          <path d="M2.75 18.2c0-2.9 2.8-4.95 6.25-4.95s6.25 2.05 6.25 4.95c0 .72-.58 1.3-1.3 1.3H4.05c-.72 0-1.3-.58-1.3-1.3Z" />
          <path d="M16.2 7.4a1 1 0 0 1 1.2-.72 2.9 2.9 0 0 1 0 5.64 1 1 0 1 1-.46-1.95 0.9 0.9 0 0 0 0-1.74 1 1 0 0 1-.74-1.23Z" />
          <path d="M17.55 14.65c2.08.42 3.7 1.7 3.7 3.55v.3a1 1 0 0 1-2 0v-.3c0-.72-.85-1.37-2.12-1.62a1 1 0 0 1 .42-1.93Z" />
        </svg>
      );
    case 'audit':
      return (
        <svg {...common}>
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M6.25 2.75h11.5A3.25 3.25 0 0 1 21 6v12a3.25 3.25 0 0 1-3.25 3.25H6.25A3.25 3.25 0 0 1 3 18V6a3.25 3.25 0 0 1 3.25-3.25Zm0 2.1c-.63 0-1.15.52-1.15 1.15v12c0 .63.52 1.15 1.15 1.15h11.5c.63 0 1.15-.52 1.15-1.15V6c0-.63-.52-1.15-1.15-1.15H6.25Z"
          />
          <path d="M7 8.2a1.05 1.05 0 0 1 1.05-1.05h2.1a1.05 1.05 0 1 1 0 2.1h-2.1A1.05 1.05 0 0 1 7 8.2Zm5.8 0a1.05 1.05 0 0 1 1.05-1.05h2.1a1.05 1.05 0 1 1 0 2.1h-2.1A1.05 1.05 0 0 1 12.8 8.2Zm-1.9 7.35-2.3-2.3a1.05 1.05 0 0 0-1.49 1.49l3.1 3.1a1.05 1.05 0 0 0 1.48 0l4.6-4.6a1.05 1.05 0 0 0-1.48-1.48l-3.91 3.79Z" />
        </svg>
      );
    case 'history':
      return (
        <svg {...common}>
          <path d="M12.05 3.25a8.75 8.75 0 1 1-7.85 12.6 1.05 1.05 0 1 1 1.88-.94 6.65 6.65 0 1 0 .18-5.54 1.05 1.05 0 0 1-.98-1.86A8.75 8.75 0 0 1 12.05 3.25Z" />
          <path d="M4.35 3.5a1.05 1.05 0 0 1 1.05 1.05v2.1h2.1a1.05 1.05 0 1 1 0 2.1H4.35A1.05 1.05 0 0 1 3.3 7.7V4.55A1.05 1.05 0 0 1 4.35 3.5Z" />
          <path d="M12 7.5a1 1 0 0 1 1 1v3.2l2.1 1.4a1 1 0 1 1-1.1 1.67l-2.55-1.7a1 1 0 0 1-.45-.84V8.5a1 1 0 0 1 1-1Z" />
        </svg>
      );
    default:
      return null;
  }
});
MoreMenuIcon.displayName = 'MoreMenuIcon';

interface MainMenuProps {
  onNavigate: (view: HomeModuleTarget, tab?: 'form' | 'active', chromebookId?: string) => void;
}

const EMPTY_SNAPSHOT: CartsSnapshot = {
  carts: [],
  looseItems: [],
  counts: {
    free: 0,
    loose: 0,
    use: 0,
    warn: 0,
    crit: 0,
    maint: 0,
    vago: 0,
    totalCarts: 0,
    totalSlots: 0,
    occupiedSlots: 0,
  },
};

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'agora';
  if (mins < 60) return `${mins}m atrás`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h atrás`;
  return `${Math.floor(hrs / 24)}d atrás`;
}

function formatTimestamp(isoDate: string): string {
  return new Date(isoDate).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Monta o feed a partir do histórico real: um evento de retirada na data do
 * empréstimo e, quando devolvido, um evento de devolução na data da devolução.
 */
export function buildActivityFeed(history: LoanHistoryItem[]): ActivityFeedItem[] {
  const items: ActivityFeedItem[] = [];

  history.forEach((loan) => {
    const base = {
      chromebookId: loan.chromebook_id,
      borrowerName: loan.student_name,
      borrowerRole: loan.user_type,
    };

    if (loan.loan_date) {
      items.push({
        id: `${loan.id}:retirada`,
        kind: 'retirada',
        ...base,
        isoDate: loan.loan_date,
        timestamp: formatTimestamp(loan.loan_date),
        relativeTime: formatRelativeTime(loan.loan_date),
      });
    }

    if (loan.return_date) {
      items.push({
        id: `${loan.id}:devolucao`,
        kind: 'devolucao',
        ...base,
        isoDate: loan.return_date,
        timestamp: formatTimestamp(loan.return_date),
        relativeTime: formatRelativeTime(loan.return_date),
      });
    }
  });

  items.sort((a, b) => new Date(b.isoDate).getTime() - new Date(a.isoDate).getTime());
  return items.slice(0, 20);
}

export const MainMenu: React.FC<MainMenuProps> = ({ onNavigate }) => {
  const [snapshot, setSnapshot] = useState<CartsSnapshot>(() => cachedFleet ?? EMPTY_SNAPSHOT);
  const [fleetLoading, setFleetLoading] = useState(true);
  const [fleetError, setFleetError] = useState<string | null>(null);
  const [quickScan, setQuickScan] = useState(false);
  const navigate = useNavigate();
  const [activities, setActivities] = useState<ActivityFeedItem[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState<string | null>(null);

  const loadFleet = useCallback(async () => {
    setFleetLoading(true);
    setFleetError(null);
    try {
      const fleetRes = await fetchCartsWithSlots();
      cachedFleet = fleetRes;
      setSnapshot(fleetRes);
    } catch (err: any) {
      const message = err?.message || 'Não foi possível carregar os carrinhos.';
      setSnapshot(EMPTY_SNAPSHOT);
      setFleetError(message);
      toast.error('Falha ao carregar os carrinhos', { description: message });
    } finally {
      setFleetLoading(false);
    }
  }, []);

  const loadActivities = useCallback(async () => {
    setActivityLoading(true);
    setActivityError(null);
    try {
      const history = await getLoanHistory();
      setActivities(buildActivityFeed(history || []));
    } catch (err: any) {
      const message = err?.message || 'Não foi possível carregar o histórico.';
      setActivities([]);
      setActivityError(message);
      toast.error('Falha ao carregar a atividade recente', { description: message });
    } finally {
      setActivityLoading(false);
    }
  }, []);

  const refreshFleet = useCallback(async () => {
    await loadFleet();
    await loadActivities();
  }, [loadFleet, loadActivities]);

  useEffect(() => {
    void loadFleet();
    void loadActivities();
  }, [loadFleet, loadActivities]);

  useEffect(() => {
    let fleetTimer: number | null = null;
    let loansTimer: number | null = null;

    const scheduleFleetRefresh = () => {
      if (fleetTimer !== null) window.clearTimeout(fleetTimer);
      fleetTimer = window.setTimeout(() => {
        fleetTimer = null;
        void loadFleet();
      }, 350);
    };

    const scheduleFullRefresh = () => {
      if (fleetTimer !== null) {
        window.clearTimeout(fleetTimer);
        fleetTimer = null;
      }
      if (loansTimer !== null) window.clearTimeout(loansTimer);
      loansTimer = window.setTimeout(() => {
        loansTimer = null;
        void refreshFleet();
      }, 350);
    };

    const channel = supabase
      .channel('home-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'loans' }, () => {
        scheduleFullRefresh();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chromebooks' }, () => {
        scheduleFleetRefresh();
      })
      .subscribe();

    return () => {
      if (fleetTimer !== null) window.clearTimeout(fleetTimer);
      if (loansTimer !== null) window.clearTimeout(loansTimer);
      void supabase.removeChannel(channel);
    };
  }, [refreshFleet, loadFleet]);

  const totalActiveLoans =
    (snapshot.counts.use || 0) +
    (snapshot.counts.warn || 0) +
    (snapshot.counts.crit || 0);
  const overdueCount = (snapshot.counts.warn || 0) + (snapshot.counts.crit || 0);

  const [dockMounted, setDockMounted] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [highlightedChromebookId, setHighlightedChromebookId] = useState<string | null>(null);
  useEffect(() => {
    setDockMounted(true);
  }, []);

  // Abas do celular ficam na URL para o botão Voltar funcionar
  const [searchParams, setSearchParams] = useSearchParams();
  const aba = searchParams.get('aba');
  const tab = aba === 'carrinhos' || aba === 'salas' ? aba : 'hoje';
  const showOn = (name: 'hoje' | 'carrinhos' | 'salas') => (tab === name ? '' : 'max-lg:hidden');
  const showTab = (name: 'hoje' | 'carrinhos' | 'salas') => {
    if (name !== tab) setSearchParams(name === 'hoje' ? {} : { aba: name });
    window.scrollTo({ top: 0 });
  };

  // Puxar a barra para cima abre o "Mais"; puxar o painel para baixo fecha
  const pull = useRef<{ x: number; y: number } | null>(null);
  const pulled = useRef(false);
  const [dragY, setDragY] = useState(0);
  const startPull = (e: React.PointerEvent) => {
    pull.current = { x: e.clientX, y: e.clientY };
    pulled.current = false;
  };
  const movePull = (e: React.PointerEvent) => {
    if (!pull.current || pulled.current) return;
    const up = pull.current.y - e.clientY;
    // Só conta um gesto claramente vertical: de lado continua movendo a lente
    if (up > 32 && up > Math.abs(e.clientX - pull.current.x) * 1.5) {
      pulled.current = true;
      setMoreOpen(true);
    }
  };

  const handleDockChange = useCallback(
    (id: string) => {
      if (pulled.current) return;
      try {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(8);
        }
      } catch {
        // Ignore unsupported browsers
      }
      if (id === 'hoje' || id === 'carrinhos' || id === 'salas') showTab(id);
      else setMoreOpen(true);
    },
    [onNavigate, tab]
  );

  const handleMoreNavigate = useCallback(
    (id: HomeMoreMenuItemId) => {
      setMoreOpen(false);
      onNavigate(id);
    },
    [onNavigate]
  );

  return (
    <div className="zh-home min-h-screen pb-[calc(84px+env(safe-area-inset-bottom,0px))] lg:pb-8">
      <div className="flex-1 w-full max-w-none px-0 pt-0 pb-2 lg:pl-6 lg:pr-0 flex flex-col gap-4 sm:gap-5">
        <QRCodeReader
          open={quickScan}
          onOpenChange={setQuickScan}
          continuous={false}
          title="Scan"
          onScan={(_data, code) => navigate(`/equipamento/${encodeURIComponent(code)}`)}
        />

        <div className={`zm-in ${showOn('hoje')}`}>
          <HeroBanner
            totalInCarts={(snapshot.counts.free || 0) + (snapshot.counts.loose || 0)}
            totalActiveLoans={totalActiveLoans}
            criticalCount={overdueCount}
          />
        </div>

        <div style={{ '--zm': '60ms' } as React.CSSProperties} className={`zm-in max-lg:order-first lg:hidden grid grid-cols-1 min-[360px]:grid-cols-2 gap-3 px-3 pt-3 ${showOn('hoje')}`}>
          <button
            type="button"
            onClick={() => setQuickScan(true)}
            className="col-span-full h-16 flex items-center justify-center gap-3 rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-lg font-semibold shadow-sm active:scale-[0.98] transition-transform"
          >
            <span className="material-symbols-outlined text-[28px] text-light-primary dark:text-dark-primary" aria-hidden="true">qr_code_scanner</span>
            Scan
          </button>
          {([
            { view: 'loan', label: 'Empréstimo', tone: 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary', line: 'border-white/30 dark:border-black/20' },
            { view: 'return', label: 'Devolução', tone: 'border border-light-primary text-light-primary dark:border-dark-primary dark:text-dark-primary', line: 'border-light-primary/40 dark:border-dark-primary/40' },
          ] as const).map(({ view, label, tone, line }) => (
            <div key={view} className={`flex min-h-14 overflow-hidden rounded-2xl ${tone}`}>
              <button type="button" onClick={() => onNavigate(view)} className="flex-1 min-w-0 px-2 text-base font-semibold active:opacity-70">
                {label}
              </button>
              <button
                type="button"
                aria-label={`${label} com a câmera`}
                onClick={() => {
                  requestCamera();
                  onNavigate(view);
                }}
                className={`grid w-12 shrink-0 place-items-center border-l active:bg-black/10 ${line}`}
              >
                <QrCode className="h-6 w-6" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-stretch">
          <div style={{ '--zm': '80ms' } as React.CSSProperties} className={`zm-in xl:col-span-8 flex flex-col min-w-0 ${showOn('carrinhos')}`}>
            <FleetSection
              snapshot={snapshot}
              loading={fleetLoading}
              error={fleetError}
              onRefresh={refreshFleet}
              highlightedChromebookId={highlightedChromebookId}
              onStartReturn={(chromebookId) => onNavigate('return', undefined, chromebookId)}
            />
          </div>

          <aside style={{ '--zm': '140ms' } as React.CSSProperties} className={`zm-in xl:col-span-4 flex flex-col gap-4 sm:gap-5 min-w-0 ${showOn('hoje')}`}>
            <RecentActivityCard
              items={activities}
              loading={activityLoading}
              error={activityError}
              onRetry={() => void loadActivities()}
              onViewAll={() => onNavigate('history')}
            />
            <div className="max-lg:order-first">
              <ScanCard
                snapshot={snapshot}
                onStartReturn={(chromebookId) => onNavigate('return', undefined, chromebookId)}
                onLocate={(chromebookId) => {
                  setHighlightedChromebookId(chromebookId);
                  showTab('carrinhos');
                }}
              />
            </div>
            <SchedulingPulseCard
              totalFleetCapacity={snapshot.carts.reduce(
                (acc, c) => acc + c.shelves * c.per_shelf,
                0
              )}
              onOpenScheduling={() => onNavigate('scheduling')}
            />
          </aside>
        </div>

        <div className={showOn('salas')}>
          <BuildingMapSection />
        </div>
      </div>

      {/* Mobile Bottom Dock — Liquid Glass, em portal para ficar sempre fixo na viewport */}
      {dockMounted &&
        createPortal(
          <div
            onPointerDownCapture={startPull}
            onPointerMoveCapture={movePull}
            onPointerUpCapture={() => { pull.current = null; }}
            style={{ touchAction: 'none' }}
            className="lg-nav-portal lg:hidden fixed left-0 right-0 bottom-[calc(12px+env(safe-area-inset-bottom,0px))] z-40 flex justify-center px-3 pointer-events-none">
            <LiquidGlassTabBar
              items={MOBILE_TABS}
              value={moreOpen ? 'more' : tab}
              onChange={handleDockChange}
              ariaLabel="Atalhos rápidos"
              semantics="navigation"
              className="pointer-events-auto lg-home-dock"
            />
          </div>,
          document.body
        )}

      {/* Menu "Mais" — módulos que não cabem no dock */}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent
          side="bottom"
          hideCloseButton
          className="border-0 bg-transparent p-0 shadow-none"
        >
          <div className="mx-auto w-full max-w-md px-3 pb-[calc(14px+env(safe-area-inset-bottom,0px))] pt-2">
            <div
              onTouchStart={(e) => { pull.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
              onTouchMove={(e) => {
                const list = e.currentTarget.querySelector('[data-more-list]');
                if (pull.current && !list?.scrollTop) setDragY(Math.max(0, e.touches[0].clientY - pull.current.y));
              }}
              onTouchEnd={() => {
                if (dragY > 80) setMoreOpen(false);
                setDragY(0);
                pull.current = null;
              }}
              style={{
                transform: `translateY(${dragY}px)`,
                transition: dragY ? 'none' : 'transform 350ms cubic-bezier(0.34, 1.4, 0.64, 1)',
                touchAction: 'none',
              }}
              className="lg-sheet-glass overflow-hidden rounded-[28px]">
              <div
                className="mx-auto mt-2 h-1 w-10 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant"
                aria-hidden="true"
              />
              <div className="flex items-start justify-between gap-3 px-5 pb-2 pt-3">
                <div className="min-w-0">
                  <SheetTitle className="font-headline text-[15px] font-semibold leading-tight text-light-on-surface dark:text-dark-on-surface">
                    Mais opções
                  </SheetTitle>
                  <SheetDescription className="mt-0.5 font-body text-[11.5px] leading-4 text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Acesse os módulos restantes do Zelote
                  </SheetDescription>
                </div>
                <SheetClose asChild>
                  <button
                    type="button"
                    aria-label="Fechar"
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-light-surface-container text-light-on-surface-variant transition-colors hover:bg-light-surface-container-high dark:bg-dark-surface-container dark:text-dark-on-surface-variant dark:hover:bg-dark-surface-container-high"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </SheetClose>
              </div>
              <div data-more-list className="grid grid-cols-2 gap-2 max-h-[60vh] overflow-y-auto border-t border-light-outline-variant/50 p-3 dark:border-dark-outline-variant/50">
                {SHEET_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (item.id === 'scheduling' || item.id === 'inventory' || item.id === 'dashboard') {
                        setMoreOpen(false);
                        onNavigate(item.id);
                      } else handleMoreNavigate(item.id);
                    }}
                    className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-2xl bg-white/45 p-2 text-center active:scale-[0.96] transition-transform dark:bg-white/10"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-light-primary/15 bg-light-primary/10 text-light-primary dark:border-dark-primary/20 dark:bg-dark-primary/15 dark:text-dark-primary">
                      {item.id === 'scheduling' ? (
                        tabIcon('calendar_month')
                      ) : item.id === 'inventory' || item.id === 'dashboard' ? (
                        <DockIcon target={item.id} />
                      ) : (
                        <MoreMenuIcon id={item.id} />
                      )}
                    </span>
                    <span className="font-headline text-sm font-semibold leading-tight text-light-on-surface dark:text-dark-on-surface">
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
};
