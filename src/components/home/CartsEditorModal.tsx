import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { CartKind, CartWithSlots } from '@/types/carts';

export interface EditableCart {
  location?: string;
  id: string;
  name: string;
  code: string;
  shelves: number;
  per_shelf: number;
  kind?: CartKind;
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
          kind: c.kind || 'cart',
          location: c.location || '',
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

  const handleAddCart = (kind: CartKind = 'cart') => {
    const nextNum = draft.length + 1;
    const letter = String.fromCharCode(64 + nextNum);
    setDraft((prev) => [
      ...prev,
      {
        id: `new-cart-${Date.now()}`,
        name: kind === 'space' ? `Novo espaço ${nextNum}` : `Carrinho ${letter}`,
        code: kind === 'space' ? `SP-${100 + nextNum}` : `CT-${100 + nextNum}`,
        shelves: kind === 'space' ? 1 : 2,
        per_shelf: kind === 'space' ? 20 : 18,
        kind,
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
          {draft.map((cart, index) => {
            const totalCap = Math.max(1, cart.shelves * cart.per_shelf);
            const pct = Math.min(100, Math.round((cart.occupiedCount / totalCap) * 100));
            return (
            <div
              key={cart.id}
              className="rounded-2xl border border-light-outline-variant/80 dark:border-dark-outline-variant/75 bg-light-surface-container-lowest dark:bg-dark-surface-container p-4 space-y-3 shadow-sm transition-shadow duration-150 hover:shadow-md"
            >
              <div className="flex items-center justify-between gap-2 pb-1 border-b border-light-outline-variant/40 dark:border-dark-outline-variant/40">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="inline-flex items-center justify-center w-6 h-6 rounded-lg bg-light-primary/10 dark:bg-dark-primary/15 font-mono text-[11px] font-bold text-light-primary dark:text-dark-primary shrink-0">
                    {index + 1}
                  </span>
                  <span className="font-headline text-[13.5px] font-bold text-light-on-surface dark:text-dark-on-surface truncate">
                    {cart.name || 'Sem nome'}
                  </span>
                  <span className="px-1.5 py-0.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant/50 dark:border-dark-outline-variant/50 font-mono text-[10px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {cart.code || 'SEM-QR'}
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container-high border border-light-outline-variant/50 dark:border-dark-outline-variant/50 font-label text-[11px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums shrink-0">
                  <span className={`w-1.5 h-1.5 rounded-full ${cart.occupiedCount > 0 ? 'bg-light-primary dark:bg-dark-primary' : 'bg-light-outline'}`} aria-hidden="true" />
                  {cart.occupiedCount}/{totalCap} ocupados
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_116px_80px_88px_36px] gap-2.5 items-end">
                <div>
                  <label className="block font-label text-[11px] font-medium uppercase tracking-wide text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                    Nome do carrinho
                  </label>
                  <input
                    type="text"
                    value={cart.name}
                    onChange={(e) => handleUpdate(cart.id, { name: e.target.value })}
                    className="w-full min-h-9 px-3 rounded-lg border border-light-outline-variant/85 dark:border-dark-outline-variant/75 bg-light-surface-container-lowest dark:bg-dark-surface font-body text-[13px] text-light-on-surface dark:text-dark-on-surface shadow-sm focus:border-light-primary/70 dark:focus:border-dark-primary/70 focus:ring-2 focus:ring-light-primary/15 dark:focus:ring-dark-primary/20 focus:outline-none transition-all"
                  />
                </div>

                <div className="col-span-full">
                  <label className="block font-label text-[11px] font-medium uppercase tracking-wide text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                    Onde fica
                  </label>
                  <input
                    type="text"
                    value={cart.location || ''}
                    onChange={(e) => handleUpdate(cart.id, { location: e.target.value })}
                    placeholder="Ex.: Sala Google"
                    maxLength={60}
                    list="locais-dos-carrinhos"
                    className="w-full min-h-9 px-3 rounded-lg border border-light-outline-variant/85 dark:border-dark-outline-variant/75 bg-light-surface-container-lowest dark:bg-dark-surface font-body text-[13px] text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20"
                  />
                </div>

                <div>
                  <label className="block font-label text-[11px] font-medium uppercase tracking-wide text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                    Código QR
                  </label>
                  <input
                    type="text"
                    value={cart.code}
                    onChange={(e) => handleUpdate(cart.id, { code: e.target.value.toUpperCase() })}
                    className="w-full min-h-9 px-2.5 rounded-lg border border-light-outline-variant/85 dark:border-dark-outline-variant/75 bg-light-surface-container-lowest dark:bg-dark-surface font-mono text-[12px] text-light-on-surface dark:text-dark-on-surface shadow-sm focus:border-light-primary/70 dark:focus:border-dark-primary/70 focus:ring-2 focus:ring-light-primary/15 dark:focus:ring-dark-primary/20 focus:outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block font-label text-[11px] font-medium uppercase tracking-wide text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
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
                    className="w-full min-h-9 px-2.5 rounded-lg border border-light-outline-variant/85 dark:border-dark-outline-variant/75 bg-light-surface-container-lowest dark:bg-dark-surface font-mono text-[12px] text-center shadow-sm focus:border-light-primary/70 dark:focus:border-dark-primary/70 focus:ring-2 focus:ring-light-primary/15 dark:focus:ring-dark-primary/20 focus:outline-none transition-all"
                  />
                </div>

                <div>
                  <label className="block font-label text-[11px] font-medium uppercase tracking-wide text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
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
                    className="w-full min-h-9 px-2.5 rounded-lg border border-light-outline-variant/85 dark:border-dark-outline-variant/75 bg-light-surface-container-lowest dark:bg-dark-surface font-mono text-[12px] text-center shadow-sm focus:border-light-primary/70 dark:focus:border-dark-primary/70 focus:ring-2 focus:ring-light-primary/15 dark:focus:ring-dark-primary/20 focus:outline-none transition-all"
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
                  className="w-9 h-9 grid place-items-center rounded-lg border border-light-outline-variant/80 dark:border-dark-outline-variant/75 text-light-error hover:bg-light-error-container/50 hover:border-light-error/40 transition-all disabled:opacity-35 disabled:cursor-not-allowed"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    delete
                  </span>
                </button>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="h-1.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-light-primary to-light-primary/75 dark:from-dark-primary dark:to-dark-primary/75 transition-[width] duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  <span>
                    Capacidade:{' '}
                    <strong className="font-mono font-semibold text-light-on-surface dark:text-dark-on-surface">
                      {cart.shelves} × {cart.per_shelf} = {cart.shelves * cart.per_shelf} espaços
                    </strong>
                  </span>
                  <span className="font-mono text-[11px] font-medium">{pct}% preenchido</span>
                </div>
              </div>
            </div>
            );
          })}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleAddCart('cart')}
              className="inline-flex items-center gap-1.5 min-h-9 px-4 rounded-full border border-dashed border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary transition-colors"
            >
              + Adicionar novo carrinho
            </button>
            <button
              type="button"
              onClick={() => handleAddCart('space')}
              className="inline-flex items-center gap-1.5 min-h-9 px-4 rounded-full border border-dashed border-teal-500/50 hover:border-teal-500 font-label text-label-sm text-teal-700 dark:text-teal-300 transition-colors"
            >
              + Novo espaço livre (CPD / Sala)
            </button>
          </div>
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
      <datalist id="locais-dos-carrinhos">
        {Array.from(new Set(draft.map((c) => (c.location || '').trim()).filter(Boolean))).map((l) => <option key={l} value={l} />)}
      </datalist>
    </div>,
    document.body
  );
};
