import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { CartWithSlots } from '@/types/carts';

export interface EditableCart {
  id: string;
  name: string;
  code: string;
  shelves: number;
  per_shelf: number;
  occupiedCount: number;
}

interface CartsEditorModalProps {
  open: boolean;
  carts: CartWithSlots[];
  onClose: () => void;
  onSave: (updated: EditableCart[]) => Promise<void> | void;
}

export const CartsEditorModal: React.FC<CartsEditorModalProps> = ({
  open,
  carts,
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<EditableCart[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setError(null);
      setDraft(
        carts.map((c) => ({
          id: c.id,
          name: c.name,
          code: c.code,
          shelves: c.shelves,
          per_shelf: c.per_shelf,
          occupiedCount: c.slots.filter((s) => Boolean(s)).length,
        }))
      );
    }
  }, [open, carts]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleAddCart = () => {
    const nextNum = draft.length + 1;
    const letter = String.fromCharCode(64 + nextNum);
    setDraft((prev) => [
      ...prev,
      {
        id: `new-cart-${Date.now()}`,
        name: `Carrinho ${letter}`,
        code: `CT-${100 + nextNum}`,
        shelves: 2,
        per_shelf: 18,
        occupiedCount: 0,
      },
    ]);
  };

  const handleUpdate = (id: string, patch: Partial<EditableCart>) => {
    setDraft((prev) => prev.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const handleRemove = (id: string) => {
    setDraft((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSubmit = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(draft);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar os carrinhos no banco de dados.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-light-on-surface/50 dark:bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="carts-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="modal-animate-in w-full sm:max-w-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-t-2xl sm:rounded-2xl flex flex-col max-h-[88vh] sm:max-h-[90vh] overflow-hidden shadow-2xl"
      >
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <span className="w-10 h-1 rounded-full bg-light-outline-variant dark:bg-dark-outline-variant" />
        </div>

        {/* Header */}
        <header className="px-5 sm:px-6 py-3.5 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-light-primary/10 dark:bg-dark-primary/15 border border-light-primary/15 dark:border-dark-primary/20 grid place-items-center shrink-0">
              <span
                className="material-symbols-outlined text-[19px] text-light-primary dark:text-dark-primary"
                aria-hidden="true"
              >
                shelves
              </span>
            </div>
            <div className="min-w-0">
              <h2
                id="carts-modal-title"
                className="font-headline text-[16px] sm:text-[17px] font-bold tracking-tight leading-tight text-light-on-surface dark:text-dark-on-surface truncate"
              >
                Editar carrinhos e andares
              </h2>
              <p className="font-body text-[11.5px] leading-snug text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                Configure nome, código QR, quantidade de andares e vagas por andar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="w-8 h-8 grid place-items-center rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3 bg-light-surface-container-low/30 dark:bg-dark-surface/40">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-light-error/50 bg-light-error-container/40 px-3 py-2 font-body text-body-sm text-light-on-error-container dark:text-dark-error"
            >
              {error}
            </div>
          )}
          {draft.map((cart) => (
            <div
              key={cart.id}
              className="rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container p-4 space-y-3 shadow-xs"
            >
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px_76px_84px_36px] gap-2.5 items-end">
                <div>
                  <label className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                    Nome do carrinho
                  </label>
                  <input
                    type="text"
                    value={cart.name}
                    onChange={(e) => handleUpdate(cart.id, { name: e.target.value })}
                    className="w-full min-h-9 px-3 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface font-body text-[13px] text-light-on-surface dark:text-dark-on-surface"
                  />
                </div>

                <div>
                  <label className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                    Código QR
                  </label>
                  <input
                    type="text"
                    value={cart.code}
                    onChange={(e) => handleUpdate(cart.id, { code: e.target.value.toUpperCase() })}
                    className="w-full min-h-9 px-2.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface font-mono text-[12px] text-light-on-surface dark:text-dark-on-surface"
                  />
                </div>

                <div>
                  <label className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                    Andares
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={4}
                    value={cart.shelves}
                    onChange={(e) =>
                      handleUpdate(cart.id, {
                        shelves: Math.max(1, Math.min(4, Number(e.target.value) || 1)),
                      })
                    }
                    className="w-full min-h-9 px-2.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface font-mono text-[12px] text-center"
                  />
                </div>

                <div>
                  <label className="block font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                    Por andar
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={40}
                    value={cart.per_shelf}
                    onChange={(e) =>
                      handleUpdate(cart.id, {
                        per_shelf: Math.max(1, Math.min(40, Number(e.target.value) || 1)),
                      })
                    }
                    className="w-full min-h-9 px-2.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface font-mono text-[12px] text-center"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => handleRemove(cart.id)}
                  disabled={cart.occupiedCount > 0}
                  title={
                    cart.occupiedCount > 0
                      ? 'Remova os equipamentos do carrinho antes de excluí-lo'
                      : 'Remover carrinho'
                  }
                  className="w-9 h-9 grid place-items-center rounded-md border border-light-outline-variant dark:border-dark-outline-variant text-light-error hover:bg-light-error-container/50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    delete
                  </span>
                </button>
              </div>

              <div className="flex items-center justify-between text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <span>
                  Capacidade:{' '}
                  <strong className="font-mono text-light-on-surface dark:text-dark-on-surface">
                    {cart.shelves} × {cart.per_shelf} = {cart.shelves * cart.per_shelf} espaços
                  </strong>
                </span>
                <span className="font-mono text-[11px]">{cart.occupiedCount} ocupados</span>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={handleAddCart}
            className="inline-flex items-center gap-1.5 min-h-9 px-4 rounded-full border border-dashed border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary transition-colors"
          >
            + Adicionar novo carrinho
          </button>
        </div>

        {/* Footer */}
        <footer className="px-6 py-3.5 border-t border-light-outline-variant/80 dark:border-dark-outline-variant bg-light-surface-container-low/70 dark:bg-dark-surface-container/70 flex items-center justify-end gap-2.5 shrink-0 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))]">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-lg transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit()}
            className="h-9 px-5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg shadow-sm disabled:opacity-50"
          >
            {saving ? 'Salvando...' : 'Salvar carrinhos'}
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
};
