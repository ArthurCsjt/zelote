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
  /** Acionado logo após o empréstimo ser salvo, para atualizar os blocos e a atividade imediatamente */
  onLoanSuccess?: (loanedIds: string[]) => void;
}

export const CartBulkLoanModal: React.FC<CartBulkLoanModalProps> = ({
  cart,
  carts = [],
  onClose,
  onLoanSuccess,
}) => {
  const [activeCartFilter, setActiveCartFilter] = useState<string>(() => cart?.id || 'all');
  const [closing, setClosing] = useState(false);

  const handleAnimatedClose = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(() => {
      onClose();
    }, 200);
  };

  const handleLoanSuccess = (loanedIds: string[]) => {
    onLoanSuccess?.(loanedIds);
    handleAnimatedClose();
  };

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
      onClick={handleAnimatedClose}
      className={`fixed inset-0 z-[45] bg-slate-950/45 backdrop-blur-sm flex items-start sm:items-center justify-center pt-16 sm:pt-20 pb-4 px-2 sm:px-4 overflow-y-auto transition-opacity duration-200 ${
        closing ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-[960px] max-h-[calc(100vh-96px)] flex flex-col rounded-[22px] bg-white dark:bg-dark-surface-container-low shadow-[0_24px_64px_-16px_rgba(15,23,42,0.45)] overflow-hidden border border-white/60 dark:border-dark-outline-variant transition-all duration-200 ease-out ${
          closing
            ? 'opacity-0 scale-95 translate-y-3'
            : 'opacity-100 scale-100 translate-y-0 animate-in fade-in zoom-in-95 duration-150'
        }`}
      >
        {/* Cabeçalho refinado */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-white dark:bg-dark-surface-container border-b border-slate-200/80 dark:border-dark-outline-variant/70 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-headline text-[17.5px] font-bold leading-tight tracking-tight text-slate-900 dark:text-dark-on-surface truncate">
                  {activeCart ? `Retirada em lote · ${activeCart.name}` : 'Retirada em lote · Carrinhos'}
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 font-label text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                  {availIds.length} disponíveis {activeCart ? `em ${activeCart.code}` : `nos ${allCarts.length} carrinhos`}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleAnimatedClose}
            aria-label="Fechar"
            className="w-8 h-8 rounded-lg border border-slate-200/80 dark:border-dark-outline-variant/70 bg-slate-50 dark:bg-dark-surface-container-high hover:bg-slate-100 dark:hover:bg-dark-surface-container-highest grid place-items-center text-slate-500 dark:text-dark-on-surface-variant hover:text-slate-900 dark:hover:text-dark-on-surface transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Barra de seleção de carrinhos (acréscimo) */}
        {allCarts.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 bg-slate-50/80 dark:bg-dark-surface-container/40 border-b border-slate-200/80 dark:border-dark-outline-variant/60 shrink-0">
            <span className="inline-flex items-center gap-1 mr-1 font-label text-[11.5px] font-semibold text-slate-600 dark:text-dark-on-surface-variant">
              <span className="material-symbols-outlined text-[15px] text-[#2563EB] dark:text-dark-primary">shopping_cart</span>
              Carrinhos:
            </span>
            <button
              type="button"
              onClick={() => setActiveCartFilter('all')}
              className={`h-7 px-3 rounded-full border font-label text-[11.5px] font-semibold transition-colors ${
                activeCartFilter === 'all'
                  ? 'bg-[#1E3A8A] text-white border-[#1E3A8A] shadow-sm dark:bg-dark-primary dark:text-dark-on-primary dark:border-dark-primary'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 dark:bg-dark-surface dark:border-dark-outline-variant dark:text-dark-on-surface-variant'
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
                  className={`inline-flex items-center gap-1.5 h-7 px-3 rounded-full border font-label text-[11.5px] font-semibold transition-colors ${
                    isSelected
                      ? 'bg-[#1E3A8A] text-white border-[#1E3A8A] shadow-sm dark:bg-dark-primary dark:text-dark-on-primary dark:border-dark-primary'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100 dark:bg-dark-surface dark:border-dark-outline-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  <span>{c.name}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full font-mono text-[10px] leading-none ${
                      isSelected
                        ? 'bg-white/25 text-white dark:bg-black/20 dark:text-dark-on-primary'
                        : 'bg-slate-100 text-slate-600 dark:bg-dark-surface-container dark:text-dark-on-surface-variant'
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
        <div className="flex-1 overflow-y-auto px-3 pt-1.5 pb-3 bg-[#F8FAFF] dark:bg-dark-surface-container-low">
          <div className="origin-top [&>div]:!pt-0 [&>div]:!mt-0 [&_input]:h-8 [&_input]:text-[11.5px] [&_textarea]:text-[11.5px] [&_textarea]:min-h-[54px] [&_button]:text-[11px] [&_button:has(.lucide-qr-code)]:h-8 [&_button:has(.lucide-qr-code)]:w-8 [&_button:has(.lucide-qr-code)]:p-0 [&_button:has(.lucide-qr-code)]:shrink-0 [&_button:has(.lucide-qr-code)_svg]:h-4 [&_button:has(.lucide-qr-code)_svg]:w-4 [&_.text-2xl]:text-lg [&_.text-xl]:text-base">
            <LoanForm
              onBack={handleAnimatedClose}
              initialDeviceIds={availIds}
              onSuccess={handleLoanSuccess}
            />
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
