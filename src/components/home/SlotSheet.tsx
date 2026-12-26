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

const BTN = 'w-full min-h-12 rounded-xl text-base font-semibold active:scale-[0.98] transition-transform';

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
      <SheetContent side="bottom" className="mx-auto max-w-md rounded-t-2xl bg-white dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]">
        {item && (
          <>
            <SheetHeader className="text-left">
              <SheetTitle className="font-mono text-xl">{item.chromebook_id}</SheetTitle>
              <SheetDescription className="text-base">{STATUS[item.state] || item.state}</SheetDescription>
            </SheetHeader>
            <dl className="my-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-base">
              <dt className="opacity-70">Local</dt>
              <dd>{place}</dd>
              {item.borrower_name && (<><dt className="opacity-70">Com</dt><dd>{item.borrower_name}</dd></>)}
              {!!item.hours_out && (<><dt className="opacity-70">Fora há</dt><dd>{item.hours_out} h</dd></>)}
            </dl>
            <div className="space-y-2">
              {loaned && onReturn && (
                <button type="button" onClick={() => onReturn(item.chromebook_id)} className={`${BTN} bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary`}>
                  Devolver
                </button>
              )}
              {movable && (
                <button type="button" onClick={onMove} className={`${BTN} border border-light-outline-variant dark:border-dark-outline-variant`}>
                  Mover
                </button>
              )}
              {movable && onRemove && (
                <button type="button" onClick={onRemove} className={`${BTN} text-light-error dark:text-dark-error`}>
                  Tirar deste local
                </button>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};
