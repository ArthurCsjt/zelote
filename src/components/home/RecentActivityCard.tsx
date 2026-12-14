import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import type { ActivityFeedItem, ActivityFilter } from '@/types/zelote-home';

interface RecentActivityCardProps {
  items: ActivityFeedItem[];
  onViewAll: () => void;
}

export const RecentActivityCard: React.FC<RecentActivityCardProps> = ({
  items,
  onViewAll,
}) => {
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [inspected, setInspected] = useState<ActivityFeedItem | null>(null);

  const filtered = items.filter((item) =>
    filter === 'all' ? true : item.kind === filter
  );

  return (
    <section
      id="recent-activity"
      className="rounded-xl border border-[#C2C6D0] dark:border-[#3A3A42] bg-white dark:bg-[#1A1C1F] p-5 shadow-sm flex flex-col"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E2E6] dark:border-[#282A2D]">
        <div className="flex items-center gap-2">
          <h2 className="font-headline text-[18px] font-bold text-[#1A1C1F] dark:text-[#E2E2E6]">
            Atividade recente
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#146C3B]/10 px-2 py-0.5 text-[11px] font-semibold text-[#146C3B] dark:text-[#4CC38A]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#146C3B] dark:bg-[#4CC38A] animate-pulse" />
            Ao vivo
          </span>
        </div>

        <button
          type="button"
          onClick={onViewAll}
          className="text-xs font-semibold text-[#1B3ECF] dark:text-[#A1C9FE] hover:underline"
        >
          Ver tudo
        </button>
      </div>

      {/* Filter pills */}
      <div className="flex items-center gap-1.5 py-3">
        {(
          [
            { id: 'all', label: 'Tudo' },
            { id: 'retirada', label: 'Retiradas' },
            { id: 'devolucao', label: 'Devoluções' },
          ] as { id: ActivityFilter; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
              filter === tab.id
                ? 'bg-[#1A1C1F] text-white dark:bg-[#E2E2E6] dark:text-[#1A1C1F]'
                : 'bg-[#F3F3F8] dark:bg-[#282A2D] text-[#42474F] dark:text-[#9AA7BF] hover:bg-[#E8E8EC]'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Inspection bar */}
      {inspected && (
        <div className="mb-3 flex items-center justify-between rounded-lg bg-[#F3F3F8] dark:bg-[#282A2D] px-3 py-2 text-xs">
          <div>
            <span className="font-mono font-bold text-[#1B3ECF] dark:text-[#A1C9FE]">
              {inspected.chromebookId}
            </span>{' '}
            · {inspected.borrowerName} ({inspected.timestamp})
          </div>
          <button
            type="button"
            onClick={() => setInspected(null)}
            className="text-[#737780] hover:text-[#1A1C1F] dark:hover:text-white"
          >
            ✕
          </button>
        </div>
      )}

      {/* Vertical timeline */}
      <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <div className="py-8 text-center text-sm text-[#737780] dark:text-[#9AA7BF]">
            Nenhuma movimentação registrada.
          </div>
        ) : (
          filtered.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setInspected(item)}
              className="w-full flex items-start gap-3 rounded-lg p-2 text-left hover:bg-[#F3F3F8] dark:hover:bg-[#282A2D]/70 transition-colors"
            >
              <span
                className={cn(
                  'mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[15px]',
                  item.kind === 'retirada'
                    ? 'bg-[#1B3ECF]/10 text-[#1B3ECF] dark:bg-[#4C6FF5]/20 dark:text-[#A1C9FE]'
                    : 'bg-[#146C3B]/10 text-[#146C3B] dark:bg-[#4CC38A]/20 dark:text-[#4CC38A]'
                )}
              >
                <span className="material-symbols-outlined text-[16px]">
                  {item.kind === 'retirada' ? 'arrow_outward' : 'call_received'}
                </span>
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-[#1A1C1F] dark:text-[#E2E2E6]">
                    {item.chromebookId}
                  </span>
                  <span className="text-[11px] text-[#737780] dark:text-[#9AA7BF]">
                    {item.relativeTime}
                  </span>
                </div>
                <p className="truncate text-xs font-medium text-[#42474F] dark:text-[#C2C6D0]">
                  {item.borrowerName}
                </p>
              </div>
            </button>
          ))
        )}
      </div>
    </section>
  );
};
