import React from 'react';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import type { CartChromebookItem } from '@/types/carts';

const STATUS: Record<string, string> = {
  free: 'Disponível no carrinho',
  loose: 'Disponível, fora do carrinho',
  use: 'Em uso',
  warn: 'Atenção: fora há bastante tempo',
  crit: 'Atrasado',
  maint: 'Em manutenção',
};

const TONE: Record<string, string> = {
  free: 'bg-success/10 text-success',
  loose: 'bg-light-primary/10 text-light-primary dark:text-dark-primary',
  use: 'bg-light-primary/10 text-light-primary dark:text-dark-primary',
  warn: 'bg-warning/15 text-amber-700 dark:text-warning',
  crit: 'bg-light-error/10 text-light-error dark:text-dark-error',
  maint: 'bg-light-error/10 text-light-error dark:text-dark-error',
};

const Action: React.FC<{ icon: string; title: string; hint: string; onClick: () => void; tone?: string }> = ({ icon, title, hint, onClick, tone = '' }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full min-h-16 px-4 flex items-center gap-3 text-left active:bg-black/5 dark:active:bg-white/10 sm:hover:bg-black/[0.03] dark:sm:hover:bg-white/5 ${tone}`}
  >
    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">{icon}</span>
    <span className="flex-1 min-w-0">
      <span className="block text-base font-semibold">{title}</span>
      <span className="block text-sm opacity-65">{hint}</span>
    </span>
    <span className="material-symbols-outlined text-[20px] opacity-40" aria-hidden="true">chevron_right</span>
  </button>
);

const GROUP = 'rounded-2xl border border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-white dark:bg-dark-surface-container overflow-hidden divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50';

interface Props {
  item: CartChromebookItem | null;
  place: string;
  onClose: () => void;
  onReturn?: (code: string) => void;
  onMove: () => void;
  onRemove?: () => void;
}

/** Folha inferior com os dados e as ações de um equipamento. */
export const SlotSheet: React.FC<Props> = ({ item, place, onClose, onReturn, onMove, onRemove }) => {
  const loaned = item ? ['use', 'warn', 'crit'].includes(item.state) : false;
  const movable = item ? item.state === 'free' || item.state === 'loose' : false;
  return (
    <Sheet open={!!item} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        className="mx-auto max-w-md max-h-[88vh] overflow-y-auto rounded-t-3xl border-0 p-4 pt-3 bg-[#F2F5FA] dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface shadow-2xl sm:bottom-6 sm:rounded-3xl pb-[calc(1rem+env(safe-area-inset-bottom,0px))]"
      >
        {item && (
          <div className="space-y-3">
            <div aria-hidden="true" className="mx-auto h-1 w-10 rounded-full bg-black/15 dark:bg-white/20" />
            <SheetHeader className="flex-row items-center gap-3 space-y-0 pr-10 text-left">
              <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-2xl ${TONE[item.state] || TONE.loose}`}>
                <span className="material-symbols-outlined text-[28px]" aria-hidden="true">laptop_chromebook</span>
              </span>
              <div className="min-w-0">
                <SheetTitle className="font-headline text-2xl font-bold tracking-tight">{item.chromebook_id}</SheetTitle>
                <SheetDescription className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-sm font-semibold ${TONE[item.state] || TONE.loose}`}>
                  {STATUS[item.state] || item.state}
                </SheetDescription>
              </div>
            </SheetHeader>
            <dl className={GROUP}>
              {[
                ['Local', place],
                ['Com', item.borrower_name],
                ['Fora há', item.hours_out ? `${item.hours_out} h` : null],
              ].map(([label, value]) => value && (
                <div key={label} className="flex min-h-12 items-center justify-between gap-4 px-4 py-2">
                  <dt className="text-sm opacity-65">{label}</dt>
                  <dd className="text-right text-base font-medium">{value}</dd>
                </div>
              ))}
            </dl>
            {((loaned && onReturn) || movable) && (
              <div className={GROUP}>
                {loaned && onReturn && (
                  <Action icon="assignment_return" title="Devolver" hint="Registrar a devolução" onClick={() => onReturn(item.chromebook_id)} tone="text-light-primary dark:text-dark-primary" />
                )}
                {movable && <Action icon="drive_file_move" title="Mover" hint="Escolher outro lugar" onClick={onMove} />}
                {movable && onRemove && (
                  <Action icon="logout" title="Tirar deste local" hint="Vai para fora dos carrinhos" onClick={onRemove} tone="text-light-error dark:text-dark-error" />
                )}
              </div>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
};
