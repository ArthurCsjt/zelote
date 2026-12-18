import React from 'react';
import type { CartSlotItem } from '@/types/carts';
// Slot carrega o equipamento (com borrower_name) e o estado calculado a partir
// dos empréstimos reais.

interface ActionQueueCardProps {
  criticalSlots: CartSlotItem[];
  onQuickReturn: () => void;
}

export const ActionQueueCard: React.FC<ActionQueueCardProps> = ({
  criticalSlots,
  onQuickReturn,
}) => {
  return (
    <section
      aria-labelledby="queue-title"
      className="bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-2xl flex flex-col shadow-sm"
    >
      <div className="px-5 pt-4 pb-3 border-b border-[#E2E2E6] dark:border-[#282A2D] flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2
              id="queue-title"
              className="font-headline text-[18px] font-bold text-[#1A1C1F] dark:text-[#E2E2E6]"
            >
              Precisa de ação
            </h2>
            <span
              id="queue-count"
              className="px-2 py-0.5 rounded-full bg-[#EEEDF2] dark:bg-[#282A2D] border border-[#C2C6D0] dark:border-[#3A3A42] font-mono text-[12px] font-semibold tabular-nums text-[#1A1C1F] dark:text-[#E2E2E6]"
            >
              {criticalSlots.length}
            </span>
          </div>
          <p className="text-xs text-[#42474F] dark:text-[#9AA7BF] mt-0.5">
            {criticalSlots.length === 0
              ? 'Nada acima de 24 h'
              : `${criticalSlots.length} empréstimo(s) em atraso (+24h)`}
          </p>
        </div>

        <button
          type="button"
          onClick={onQuickReturn}
          title="Dar baixa"
          className="w-8 h-8 grid place-items-center rounded-md text-[#42474F] dark:text-[#9AA7BF] hover:bg-[#F3F3F8] dark:hover:bg-[#282A2D]"
        >
          <span className="material-symbols-outlined text-[18px]">more_vert</span>
        </button>
      </div>

      <ul className="divide-y divide-[#E2E2E6]/60 dark:divide-[#282A2D]/60 overflow-y-auto max-h-[212px]">
        {criticalSlots.length === 0 ? (
          <li className="px-5 py-6 text-center text-xs text-[#737780] dark:text-[#9AA7BF]">
            Tudo em dia.
          </li>
        ) : (
          criticalSlots.map((slot, idx) => (
            <li
              key={slot.chromebook?.id || idx}
              className="px-5 py-2.5 flex items-center justify-between gap-2 hover:bg-[#F3F3F8] dark:hover:bg-[#282A2D]/60"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#BA1A1A] dark:text-[#FFB4AB]">
                    {slot.chromebook?.chromebook_id || '—'}
                  </span>
                  <span className="text-xs font-semibold truncate text-[#1A1C1F] dark:text-[#E2E2E6]">
                    {slot.chromebook?.borrower_name || '—'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onQuickReturn}
                className="shrink-0 rounded-full bg-[#BA1A1A]/10 px-2.5 py-1 text-[11px] font-semibold text-[#BA1A1A] dark:text-[#FFB4AB] hover:bg-[#BA1A1A]/20"
              >
                Cobrar
              </button>
            </li>
          ))
        )}
      </ul>
    </section>
  );
};
