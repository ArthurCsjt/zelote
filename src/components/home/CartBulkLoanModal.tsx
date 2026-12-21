import React, { useState, useMemo } from 'react';
import { createPortal } from 'react-dom';
import type { CartWithSlots, CartChromebookItem } from '@/types/carts';
import type { UserType } from '@/types/database';
import { LoanForm } from '../LoanForm';

export interface BulkLoanFormValues {
  studentName: string;
  email: string;
  ra?: string;
  userType: UserType;
  purpose: string;
  expectedReturnDate: Date;
}

interface CartBulkLoanModalProps {
  /** Retirada a partir de um carrinho inteiro */
  cart?: CartWithSlots | null;
  /** Todos os carrinhos disponíveis para alternar/selecionar como acréscimo */
  carts?: CartWithSlots[];
  /** Retirada a partir de uma seleção múltipla (pode envolver vários carrinhos) */
  items?: CartChromebookItem[];
  initialSelectedIds?: string[];
  onClose: () => void;
  onConfirm?: (items: CartChromebookItem[], form: BulkLoanFormValues) => Promise<void>;
}

export const CartBulkLoanModal: React.FC<CartBulkLoanModalProps> = ({
  cart,
  carts = [],
  onClose,
}) => {
  const [activeCartFilter, setActiveCartFilter] = useState<string>(() => cart?.id || 'all');

  const allCarts = useMemo(() => {
    if (carts.length > 0) return carts;
    return cart ? [cart] : [];
  }, [carts, cart]);

  const activeCart = useMemo(
    () => (activeCartFilter === 'all' ? null : allCarts.find((c) => c.id === activeCartFilter) || null),
    [activeCartFilter, allCarts]
  );

  const availIds = useMemo(() => {
    const source = activeCart ? [activeCart] : allCarts;
    const ids: string[] = [];
    source.forEach((c) => {
      c.slots.forEach((s) => {
        if (s && (s.state === 'free' || s.state === 'loose')) {
          ids.push(s.chromebook_id);
        }
      });
    });
    return ids;
  }, [activeCart, allCarts]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Retirada em lote"
      onClick={onClose}
      className="fixed inset-0 z-[120] bg-black/55 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[960px] max-h-[90vh] flex flex-col rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Cabeçalho compacto */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low/70 dark:bg-dark-surface-container/70 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-light-primary/15 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary grid place-items-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">qr_code_scanner</span>
            </div>
            <div className="min-w-0">
              <h2 className="font-headline text-[16px] font-bold leading-tight text-light-on-surface dark:text-dark-on-surface truncate">
                {activeCart ? `Retirada em lote · ${activeCart.name}` : 'Retirada em lote · Carrinhos'}
              </h2>
              <p className="font-body text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {availIds.length} equipamentos disponíveis {activeCart ? `em ${activeCart.code}` : `nos ${allCarts.length} carrinhos`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-8 h-8 rounded-full grid place-items-center text-light-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Barra de seleção de carrinhos (acréscimo) */}
        {allCarts.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-4 py-2 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low/40 dark:bg-dark-surface-container/40 shrink-0">
            <span className="inline-flex items-center gap-1 mr-1 font-label text-[11px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="material-symbols-outlined text-[15px] text-light-primary">shopping_cart</span>
              Carrinhos:
            </span>
            <button
              type="button"
              onClick={() => setActiveCartFilter('all')}
              className={`h-7 px-2.5 rounded-full border font-label text-[11px] transition-colors ${
                activeCartFilter === 'all'
                  ? 'bg-light-primary text-light-on-primary border-light-primary dark:bg-dark-primary dark:text-dark-on-primary dark:border-dark-primary'
                  : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
              }`}
            >
              Todos
            </button>
            {allCarts.map((c) => {
              const availCount = c.slots.filter(
                (s) => s && (s.state === 'free' || s.state === 'loose')
              ).length;
              const isSelected = activeCartFilter === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveCartFilter(c.id)}
                  className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border font-label text-[11px] transition-colors ${
                    isSelected
                      ? 'bg-light-primary text-light-on-primary border-light-primary dark:bg-dark-primary dark:text-dark-on-primary dark:border-dark-primary'
                      : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                  }`}
                >
                  <span>{c.name}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] leading-none ${
                      isSelected
                        ? 'bg-white/20 text-white dark:bg-black/20 dark:text-dark-on-primary'
                        : 'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant'
                    }`}
                  >
                    {availCount}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Corpo compacto com o LoanForm real do menu Empréstimo */}
        <div className="flex-1 overflow-y-auto p-2.5 sm:p-3">
          <div className="origin-top [&_input]:h-9 [&_input]:text-xs [&_textarea]:text-xs [&_textarea]:min-h-[60px] [&_button]:text-xs [&_.text-2xl]:text-lg [&_.text-xl]:text-base">
            <LoanForm onBack={onClose} initialDeviceIds={availIds} />
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
