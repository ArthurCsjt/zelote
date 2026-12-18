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

/* Ícones vetoriais autorais do dock mobile (traço uniforme e cantos suaves) */
const DockIcon: React.FC<{ target: HomeModuleTarget }> = React.memo(({ target }) => {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    'aria-hidden': true,
    className: 'h-[22px] w-[22px]',
  } as const;

  switch (target) {
    case 'loan':
      return (
        <svg {...common}>
          <path
            d="M4 8.2V6.6A2.6 2.6 0 0 1 6.6 4h1.6M15.8 4h1.6A2.6 2.6 0 0 1 20 6.6v1.6M20 15.8v1.6a2.6 2.6 0 0 1-2.6 2.6h-1.6M8.2 20H6.6A2.6 2.6 0 0 1 4 17.4v-1.6"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
          <rect x="7.6" y="7.6" width="3.6" height="3.6" rx="1.1" fill="currentColor" />
          <rect x="12.8" y="7.6" width="3.6" height="3.6" rx="1.1" fill="currentColor" opacity="0.55" />
          <rect x="7.6" y="12.8" width="3.6" height="3.6" rx="1.1" fill="currentColor" opacity="0.55" />
          <rect x="12.8" y="12.8" width="3.6" height="3.6" rx="1.1" fill="currentColor" />
        </svg>
      );
    case 'return':
      return (
        <svg {...common}>
          <path d="M12 4.2v9.6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <path
            d="M8.4 10.6 12 14.2l3.6-3.6"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M4.6 14.6v2.1a2.7 2.7 0 0 0 2.7 2.7h9.4a2.7 2.7 0 0 0 2.7-2.7v-2.1"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'scheduling':
      return (
        <svg {...common}>
          <rect x="4" y="5.4" width="16" height="14.2" rx="3.2" stroke="currentColor" strokeWidth="1.9" />
          <path d="M4.4 10.2h15.2" stroke="currentColor" strokeWidth="1.9" />
          <path d="M8.4 3.4v3M15.6 3.4v3" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <rect x="8.2" y="13" width="3.4" height="3.4" rx="1" fill="currentColor" />
          <circle cx="15.2" cy="14.7" r="1" fill="currentColor" opacity="0.5" />
        </svg>
      );
    case 'inventory':
      return (
        <svg {...common}>
          <rect x="4.1" y="4.5" width="15.8" height="10.6" rx="2.5" stroke="currentColor" strokeWidth="1.9" />
          <path d="M2.4 18.4h19.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M9.6 18.4h4.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" opacity="0.4" />
        </svg>
      );
    case 'dashboard':
      return (
        <svg {...common}>
          <rect x="4" y="13" width="3.8" height="7" rx="1.7" fill="currentColor" opacity="0.5" />
          <rect x="10.1" y="7" width="3.8" height="13" rx="1.7" fill="currentColor" />
          <rect x="16.2" y="10.4" width="3.8" height="9.6" rx="1.7" fill="currentColor" opacity="0.75" />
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
          <div className="lg-nav-portal lg:hidden fixed left-0 right-0 bottom-[calc(12px+env(safe-area-inset-bottom,0px))] z-40 flex justify-center px-3 pointer-events-none">
            <LiquidGlassTabBar
              items={dockItems}
              value=""
              onChange={handleDockChange}
              ariaLabel="Atalhos rápidos"
              className="pointer-events-auto lg-home-dock"
            />
          </div>,
          document.body
        )}
    </div>
  );
};
