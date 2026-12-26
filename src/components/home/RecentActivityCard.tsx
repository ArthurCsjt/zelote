import React, { useState, useMemo, useEffect } from 'react';
import { cn } from '@/lib/utils';
import type { ActivityFeedItem, ActivityFilter } from '@/types/zelote-home';
import { ChangelogTimeline, type ChangelogEntry } from '@/components/ui/changelog-timeline';

interface RecentActivityCardProps {
  items: ActivityFeedItem[];
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onViewAll: () => void;
}

export const RecentActivityCard: React.FC<RecentActivityCardProps> = ({
  items,
  loading = false,
  error = null,
  onRetry,
  onViewAll,
}) => {
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const maxItems = isMobile ? 5 : 8;

  const entries: ChangelogEntry[] = useMemo(() => {
    const filtered = items
      .filter((item) => {
        if (filter === 'all') return true;
        if (filter === 'dia') return Date.now() - new Date(item.isoDate).getTime() < 24 * 60 * 60 * 1000;
        return item.kind === filter;
      })
      .slice(0, maxItems);

    return filtered.map((item) => {
      const isReturn = item.kind === 'devolucao';
      const originDest = isReturn
        ? `${item.borrowerName} → Carrinho`
        : `Carrinho → ${item.borrowerName}`;

      return {
        id: item.id,
        date: item.isoDate.slice(0, 10),
        category: isReturn ? 'new' : 'improved',
        title: `${item.chromebookId} · ${item.borrowerName}`,
        summary: `${originDest} · ${item.timestamp} (${item.relativeTime})`,
      };
    });
  }, [items, filter, maxItems]);

  const filters = (
    <div
      role="tablist"
      aria-label="Filtrar atividade recente"
      className="inline-flex items-center gap-px p-0.5 rounded-full bg-light-surface-container/70 dark:bg-dark-surface-container/70 max-w-full overflow-x-auto no-scrollbar"
    >
      {(
        [
          { id: 'all', label: 'Tudo' },
          { id: 'dia', label: '24h' },
          { id: 'retirada', label: 'Saídas' },
          { id: 'devolucao', label: 'Voltas' },
        ] as { id: ActivityFilter; label: string }[]
      ).map((tab) => {
        const active = filter === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => setFilter(tab.id)}
            className={cn(
              'h-6 px-2 rounded-full font-label text-[11px] leading-none transition-all duration-150 whitespace-nowrap',
              active
                ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-semibold shadow-sm'
                : 'text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80 hover:text-light-on-surface dark:hover:text-dark-on-surface'
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );

  const showTimeline = !error && !(loading && items.length === 0) && entries.length > 0;

  return (
    <div id="recent-activity" className="flex flex-col gap-2">
      {/* Filtros ficam fora apenas nos estados sem timeline (erro/carregando/vazio) */}
      {!showTimeline && <div className="px-0.5">{filters}</div>}

      {error ? (
        <div className="flex-1 flex flex-col items-center justify-center gap-2 rounded-md border border-dashed border-light-error/50 p-6 text-center">
          <span className="material-symbols-outlined text-[22px] text-light-error" aria-hidden="true">
            error
          </span>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Não foi possível carregar a atividade recente.
          </p>
          <p className="font-body text-[12px] text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80">
            {error}
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-1 h-7 px-3 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary"
            >
              Tentar novamente
            </button>
          )}
        </div>
      ) : loading && items.length === 0 ? (
        <div className="flex-1 flex items-center justify-center rounded-md border border-dashed border-light-outline-variant p-6 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Carregando atividade recente...
        </div>
      ) : entries.length === 0 ? (
        <div className="flex-1 flex items-center justify-center rounded-md border border-dashed border-light-outline-variant p-6 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {filter === 'all'
            ? 'Nenhuma movimentação registrada ainda.'
            : filter === 'dia'
              ? 'Nenhuma movimentação nas últimas 24 horas.'
              : filter === 'retirada'
                ? 'Nenhuma retirada registrada.'
                : 'Nenhuma devolução registrada.'}
        </div>
      ) : (
        <ChangelogTimeline
          entries={entries}
          title="Atividade recente"
          visibleEntries={isMobile ? 5 : 6}
          headerExtra={filters}
          onHistoryClick={onViewAll}
          historyLabel="Ver tudo"
        />
      )}
    </div>
  );
};
