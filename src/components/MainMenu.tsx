import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { fetchCartsWithSlots } from '@/services/cartService';
import { getLoanHistory } from '@/services/loanService';
import type { CartsSnapshot } from '@/types/carts';
import type { LoanHistoryItem } from '@/types/database';
import type { ActivityFeedItem } from '@/types/zelote-home';
import type { HomeModuleTarget } from './home/FloatingPillRail';
import { HeroBanner } from './home/HeroBanner';
import { FleetSection } from './home/FleetSection';
import { RecentActivityCard } from './home/RecentActivityCard';
import { BuildingMapSection } from './home/BuildingMapSection';
import { LiquidGlassTabBar, type LiquidGlassTabItem } from '@/components/ui/liquid-glass-tab-bar';
import { toast } from 'sonner';
import '@/styles/zelote-home.css';
import '@/styles/liquid-glass-nav.css';

const HOME_DOCK_ITEMS: { target: HomeModuleTarget; label: string }[] = [
  { target: 'loan', label: 'Retirar' },
  { target: 'return', label: 'Devolver' },
  { target: 'scheduling', label: 'Agenda' },
  { target: 'inventory', label: 'Estoque' },
  { target: 'dashboard', label: 'Painel' },
];

/* Ícones preenchidos autorais no estilo SF Symbols — mesmo padrão da barra do Agendamento */
const DockIcon: React.FC<{ target: HomeModuleTarget }> = React.memo(({ target }) => {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'currentColor',
    'aria-hidden': true,
    className: 'h-[22px] w-[22px]',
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
    default:
      return null;
  }
});
DockIcon.displayName = 'DockIcon';

interface MainMenuProps {
  onNavigate: (view: HomeModuleTarget) => void;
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
  const navigate = useNavigate();

  const [snapshot, setSnapshot] = useState<CartsSnapshot>(EMPTY_SNAPSHOT);
  const [fleetLoading, setFleetLoading] = useState(true);
  const [fleetError, setFleetError] = useState<string | null>(null);
  const [activities, setActivities] = useState<ActivityFeedItem[]>([]);
  const [activityLoading, setActivityLoading] = useState(true);
  const [activityError, setActivityError] = useState<string | null>(null);

  const loadFleet = useCallback(async () => {
    setFleetLoading(true);
    setFleetError(null);
    try {
      const fleetRes = await fetchCartsWithSlots();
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

  const totalActiveLoans =
    (snapshot.counts.use || 0) +
    (snapshot.counts.warn || 0) +
    (snapshot.counts.crit || 0);
  const overdueCount = (snapshot.counts.warn || 0) + (snapshot.counts.crit || 0);

  const [dockMounted, setDockMounted] = useState(false);
  useEffect(() => {
    setDockMounted(true);
  }, []);

  const dockItems = useMemo<LiquidGlassTabItem[]>(
    () =>
      HOME_DOCK_ITEMS.map((item) => ({
        id: item.target,
        label: item.label,
        icon: <DockIcon target={item.target} />,
      })),
    []
  );

  const handleDockChange = useCallback(
    (id: string) => {
      try {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(8);
        }
      } catch {
        // Ignore unsupported browsers
      }
      const item = HOME_DOCK_ITEMS.find((entry) => entry.target === id);
      if (item) onNavigate(item.target);
    },
    [onNavigate]
  );

  return (
    <div className="zl-home-root min-h-screen pb-[calc(96px+env(safe-area-inset-bottom,0px))] lg:pb-8">
      <main className="flex-1 w-full max-w-none px-0 pt-0 pb-2 lg:pl-6 lg:pr-0 flex flex-col gap-4 sm:gap-5">
        <HeroBanner
          totalInCarts={snapshot.counts.free || 0}
          totalActiveLoans={totalActiveLoans}
          criticalCount={overdueCount}
        />

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 items-stretch">
          <div className="xl:col-span-8 flex flex-col min-w-0">
            <FleetSection
              snapshot={snapshot}
              loading={fleetLoading}
              error={fleetError}
              onRefresh={refreshFleet}
            />
          </div>

          <aside className="xl:col-span-4 flex flex-col min-w-0">
            <RecentActivityCard
              items={activities}
              loading={activityLoading}
              error={activityError}
              onRetry={() => void loadActivities()}
              onViewAll={() => navigate('/historico')}
            />
          </aside>
        </div>

        <BuildingMapSection />
      </main>

      {/* Mobile Bottom Dock — Liquid Glass, em portal para ficar sempre fixo na viewport */}
      {dockMounted &&
        createPortal(
          <div className="lg-nav-portal lg:hidden fixed left-0 right-0 bottom-[calc(16px+env(safe-area-inset-bottom,0px))] z-40 flex justify-center px-4 pointer-events-none">
            <LiquidGlassTabBar
              items={dockItems}
              value=""
              onChange={handleDockChange}
              ariaLabel="Atalhos rápidos"
              className="pointer-events-auto"
            />
          </div>,
          document.body
        )}
    </div>
  );
};
