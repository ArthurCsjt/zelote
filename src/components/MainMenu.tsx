import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchCartsWithSlots } from '@/services/cartService';
import { useDatabase } from '@/hooks/useDatabase';
import type { CartsFleetSnapshot } from '@/types/carts';
import type { ActivityFeedItem, BuildingRoom } from '@/types/zelote-home';
import { FloatingPillRail, type HomeModuleTarget } from './home/FloatingPillRail';
import { HeroBanner } from './home/HeroBanner';
import { FleetSection } from './home/FleetSection';
import { RecentActivityCard } from './home/RecentActivityCard';
import { BuildingMapSection } from './home/BuildingMapSection';
import '@/styles/zelote-home.css';

interface MainMenuProps {
  onNavigate: (view: HomeModuleTarget) => void;
}

const EMPTY_SNAPSHOT: CartsFleetSnapshot = {
  carts: [],
  looseEquipments: [],
  totalSlots: 0,
  occupiedSlots: 0,
  counts: {
    free: 0,
    loose: 0,
    use: 0,
    warn: 0,
    crit: 0,
    maint: 0,
    vago: 0,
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

export const MainMenu: React.FC<MainMenuProps> = ({ onNavigate }) => {
  const navigate = useNavigate();
  const { getLoanHistory, getChromebooks } = useDatabase();

  const [snapshot, setSnapshot] = useState<CartsFleetSnapshot>(EMPTY_SNAPSHOT);
  const [fleetLoading, setFleetLoading] = useState(true);
  const [activities, setActivities] = useState<ActivityFeedItem[]>([]);
  const [rooms, setRooms] = useState<BuildingRoom[]>([]);

  const loadData = useCallback(async () => {
    setFleetLoading(true);
    try {
      const [fleetRes, historyRes, chromebooksRes] = await Promise.all([
        fetchCartsWithSlots(),
        getLoanHistory(),
        getChromebooks(),
      ]);

      setSnapshot(fleetRes);

      if (Array.isArray(historyRes)) {
        const mapped: ActivityFeedItem[] = historyRes.slice(0, 20).map((loan: any) => {
          const isReturned = Boolean(loan.return_date);
          const refDate = (isReturned ? loan.return_date : loan.loan_date) || loan.created_at;
          return {
            id: loan.id,
            kind: isReturned ? 'devolucao' : 'retirada',
            chromebookId: loan.chromebook_id || 'CHR',
            borrowerName: loan.borrower_name || 'Usuário',
            timestamp: new Date(refDate).toLocaleString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
              hour: '2-digit',
              minute: '2-digit',
            }),
            relativeTime: formatRelativeTime(refDate),
          };
        });
        setActivities(mapped);
      }

      if (Array.isArray(chromebooksRes)) {
        const roomMap = new Map<string, BuildingRoom>();
        chromebooksRes.forEach((cb: any) => {
          if (!cb.location || cb.location === 'Carrinho') return;
          const roomName = String(cb.location);
          if (!roomMap.has(roomName)) {
            roomMap.set(roomName, {
              id: roomName,
              name: roomName,
              floor: roomName.toLowerCase().includes('2')
                ? '2Andar'
                : roomName.toLowerCase().includes('1')
                ? '1Andar'
                : 'Terreo',
              equipments: [],
            });
          }
          roomMap.get(roomName)!.equipments.push({
            id: cb.id,
            chromebookId: cb.chromebook_id,
            status: cb.status === 'manutencao' ? 'maint' : cb.status === 'emprestado' ? 'use' : 'free',
          });
        });
        setRooms(Array.from(roomMap.values()));
      }
    } finally {
      setFleetLoading(false);
    }
  }, [getChromebooks, getLoanHistory]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalActiveLoans =
    (snapshot.counts.use || 0) +
    (snapshot.counts.warn || 0) +
    (snapshot.counts.crit || 0);

  return (
    <div className="zl-home-root min-h-screen pb-24 lg:pb-10 lg:pl-16">
      <FloatingPillRail onNavigate={onNavigate} />

      <div className="mx-auto max-w-[1280px] space-y-5">
        <HeroBanner
          totalInCarts={snapshot.counts.free || 0}
          totalActiveLoans={totalActiveLoans}
          criticalCount={snapshot.counts.crit || 0}
          onQuickLoan={() => onNavigate('loan')}
          onQuickReturn={() => onNavigate('return')}
        />

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
          <FleetSection
            snapshot={snapshot}
            loading={fleetLoading}
            onRefresh={loadData}
          />

          <RecentActivityCard
            items={activities}
            onViewAll={() => navigate('/historico')}
          />
        </div>

        <BuildingMapSection rooms={rooms} />
      </div>

      {/* Mobile Bottom Dock */}
      <nav
        aria-label="Atalhos rápidos"
        className="lg:hidden fixed bottom-3 left-3 right-3 z-40 flex items-center justify-around rounded-2xl border border-[#C2C6D0] dark:border-[#3A3A42] bg-white/90 dark:bg-[#1A1C1F]/90 backdrop-blur-md py-2 px-2 shadow-xl"
      >
        {(
          [
            { target: 'loan', label: 'Retirar', icon: 'qr_code_scanner' },
            { target: 'return', label: 'Devolver', icon: 'assignment_return' },
            { target: 'scheduling', label: 'Agenda', icon: 'calendar_month' },
            { target: 'inventory', label: 'Estoque', icon: 'laptop_chromebook' },
            { target: 'dashboard', label: 'Painel', icon: 'analytics' },
          ] as { target: HomeModuleTarget; label: string; icon: string }[]
        ).map((item) => (
          <button
            key={item.target}
            type="button"
            onClick={() => onNavigate(item.target)}
            className="flex flex-col items-center gap-0.5 px-2 py-1 text-[#42474F] dark:text-[#C2C6D0] hover:text-[#1B3ECF] dark:hover:text-[#A1C9FE]"
          >
            <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
            <span className="text-[10px] font-semibold">{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
};
