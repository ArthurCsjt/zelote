import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';

interface ModalShellProps {
  title: string;
  sub?: string;
  icon?: string;
  size?: 'md' | 'wide' | 'xl';
  cancelLabel?: string;
  okLabel?: string | null;
  altLabel?: string | null;
  error?: string;
  onClose: () => void;
  onOk?: () => void;
  onAlt?: () => void;
  children: React.ReactNode;
}

export const ModalShell: React.FC<ModalShellProps> = ({
  title,
  sub,
  icon = 'laptop_chromebook',
  size = 'md',
  cancelLabel = 'Cancelar',
  okLabel,
  altLabel,
  error,
  onClose,
  onOk,
  onAlt,
  children,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const widthClass = size === 'xl' ? 'max-w-4xl' : size === 'wide' ? 'max-w-2xl' : 'max-w-lg';

  return createPortal(
    <div
      id="modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-light-on-surface/50 dark:bg-black/70 backdrop-blur-sm flex items-start justify-center p-4 pt-12 sm:pt-16 overflow-y-auto"
    >
      <div
        id="modal-box"
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-title"
        className={`modal-animate-in w-full ${widthClass} bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/80 dark:border-dark-outline-variant rounded-2xl flex flex-col max-h-[85vh] overflow-hidden shadow-2xl`}
      >
        <header className="px-5 sm:px-6 py-3.5 border-b border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-light-primary/10 dark:bg-dark-primary/15 border border-light-primary/15 dark:border-dark-primary/20 grid place-items-center shrink-0">
              <span
                className="material-symbols-outlined text-[19px] text-light-primary dark:text-dark-primary"
                aria-hidden="true"
              >
                {icon}
              </span>
            </div>
            <div className="min-w-0">
              <h2
                id="modal-title"
                className="font-headline text-[16px] sm:text-[17px] font-bold tracking-tight leading-tight text-light-on-surface dark:text-dark-on-surface truncate"
              >
                {title}
              </h2>
              {sub && (
                <p
                  id="modal-sub"
                  className="font-body text-[11.5px] leading-snug text-light-on-surface-variant dark:text-dark-on-surface-variant truncate"
                >
                  {sub}
                </p>
              )}
            </div>
          </div>
          <button
            id="modal-close-x"
            type="button"
            aria-label="Fechar janela"
            onClick={onClose}
            className="w-8 h-8 grid place-items-center rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        <div id="modal-body" className="px-6 py-5 overflow-y-auto flex-1">
          {children}
        </div>

        {error && (
          <p
            id="modal-err"
            role="alert"
            className="mx-6 mb-3 px-3.5 py-2 rounded-lg bg-light-error/10 border border-light-error/25 font-label text-label-sm text-light-error dark:text-dark-error"
          >
            {error}
          </p>
        )}

        <footer
          id="modal-footer"
          className="px-6 py-3.5 border-t border-light-outline-variant/80 dark:border-dark-outline-variant bg-light-surface-container-low/70 dark:bg-dark-surface-container/70 flex items-center justify-end gap-2.5 shrink-0"
        >
          <button
            id="modal-cancel"
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-full bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-lg transition-colors"
          >
            {cancelLabel}
          </button>
          {altLabel && onAlt && (
            <button
              id="modal-alt"
              type="button"
              onClick={onAlt}
              className="h-9 px-4 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-lg transition-colors"
            >
              {altLabel}
            </button>
          )}
          {okLabel && onOk && (
            <button
              id="modal-ok"
              type="button"
              onClick={onOk}
              className="h-9 px-5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg"
            >
              {okLabel}
            </button>
          )}
        </footer>
      </div>
    </div>,
    document.body
  );
};
