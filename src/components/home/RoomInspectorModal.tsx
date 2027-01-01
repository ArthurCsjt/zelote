import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import type { BuildingRoom } from '@/types/zelote-home';
import { RoomDeviceActions } from './RoomDeviceActions';
import { RoomClassesField } from './RoomClassesField';

interface RoomInspectorModalProps {
  room: BuildingRoom | null;
  floorLabel?: string;
  onClose: () => void;
  onEditStructure?: () => void;
  rooms?: BuildingRoom[];
  /** Só administradores recebem as ações. */
  canManage?: boolean;
  onChanged?: () => void;
  onStartRound?: () => void;
  classes?: string;
  onSaveClasses?: (classes: string) => Promise<void>;
}

const STATUS_META: Record<string, { label: string; dot: string; badge: string }> = {
  free: {
    label: 'Na sala',
    dot: 'bg-emerald-500',
    badge: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  use: {
    label: 'Em uso',
    dot: 'bg-blue-500',
    badge: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
  },
  warn: {
    label: 'Atraso 24–48h',
    dot: 'bg-amber-500',
    badge: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  },
  crit: {
    label: 'Atraso +48h',
    dot: 'bg-rose-500',
    badge: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
  maint: {
    label: 'Manutenção',
    dot: 'bg-rose-500',
    badge: 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300',
  },
};

export const RoomInspectorModal: React.FC<RoomInspectorModalProps> = ({
  room,
  floorLabel,
  onClose,
  onEditStructure,
  rooms = [],
  canManage = false,
  onChanged,
  onStartRound,
  classes = '',
  onSaveClasses,
}) => {
  useEffect(() => {
    if (!room) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [room, onClose]);

  if (!room || typeof document === 'undefined') return null;

  const counts = room.equipments.reduce(
    (acc, eq) => {
      if (eq.status === 'free') acc.free += 1;
      else if (eq.status === 'use') acc.use += 1;
      else if (eq.status === 'maint') acc.maint += 1;
      else if (eq.status === 'warn' || eq.status === 'crit') acc.overdue += 1;
      return acc;
    },
    { free: 0, use: 0, overdue: 0, maint: 0 }
  );

  const total = room.equipments.length;

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="room-inspector-title"
        onClick={(e) => e.stopPropagation()}
        className="modal-animate-in w-full sm:max-w-md bg-white dark:bg-dark-surface-container-low border border-[#C9D4E4] dark:border-dark-outline-variant rounded-t-2xl sm:rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
      >
        <div className="sm:hidden flex justify-center pt-2 pb-1">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-dark-outline-variant" />
        </div>

        {/* Header */}
        <header className="px-5 py-4 border-b border-slate-200/80 dark:border-dark-outline-variant/70 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'w-2.5 h-2.5 rounded-full shrink-0',
                  total === 0
                    ? 'border border-dashed border-slate-400'
                    : counts.maint > 0 || counts.overdue > 0
                      ? 'bg-rose-500 ring-4 ring-rose-500/15'
                      : 'bg-emerald-500 ring-4 ring-emerald-500/15'
                )}
              />
              <h2
                id="room-inspector-title"
                className="font-headline text-[16px] font-bold tracking-tight text-slate-900 dark:text-dark-on-surface truncate"
              >
                {room.name}
              </h2>
            </div>
            <p className="mt-0.5 font-body text-[12px] text-slate-500 dark:text-dark-on-surface-variant">
              {floorLabel ? `${floorLabel} · ` : ''}
              {total === 0 ? 'Nenhum Chromebook fixo' : `${total} equipamento${total > 1 ? 's' : ''} fixo${total > 1 ? 's' : ''}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-dark-outline-variant grid place-items-center text-slate-500 hover:bg-slate-100 dark:hover:bg-dark-surface-container transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
          </button>
        </header>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto bg-[#F4F7FB] dark:bg-dark-surface/40">
          {total > 0 && (
            <p className="text-[13px] font-medium text-slate-700 dark:text-dark-on-surface">
              {[
                counts.free && `${counts.free} na sala`,
                counts.use && `${counts.use} em uso`,
                counts.overdue && `${counts.overdue} em atraso`,
                counts.maint && `${counts.maint} em manutenção`,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}

          {onSaveClasses && <RoomClassesField value={classes} canEdit={canManage} onSave={onSaveClasses} />}

          {onStartRound && (
            <button
              type="button"
              onClick={onStartRound}
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-sm font-semibold"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">qr_code_scanner</span>
              Conferir equipamentos
            </button>
          )}

          {/* Equipment list */}
          {total === 0 ? (
            <div className="rounded-xl border border-dashed border-[#C9D4E4] dark:border-dark-outline-variant bg-white/70 dark:bg-dark-surface-container/50 p-6 text-center space-y-2">
              <span className="material-symbols-outlined text-[26px] text-slate-400" aria-hidden="true">
                laptop_chromebook
              </span>
              <p className="font-body text-[12.5px] text-slate-600 dark:text-dark-on-surface-variant">
                Esta sala ainda não possui Chromebooks fixos vinculados.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {room.equipments.map((eq) => {
                const meta = STATUS_META[eq.status] || STATUS_META.free;
                return (
                  <div
                    key={eq.id}
                    className="space-y-2 px-3 py-2.5 rounded-xl border border-[#D5DEEB] dark:border-dark-outline-variant/60 bg-white dark:bg-dark-surface-container"
                  >
                    <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={cn('w-2 h-2 rounded-full shrink-0', meta.dot)} aria-hidden="true" />
                      <span className="min-w-0">
                        <span className="block font-mono text-[12.5px] font-semibold text-slate-900 dark:text-dark-on-surface truncate">
                          {eq.chromebookId}
                        </span>
                        {eq.borrowerName && (
                          <span className="block text-[11.5px] text-slate-500 dark:text-dark-on-surface-variant break-words">
                            Com {eq.borrowerName}
                          </span>
                        )}
                      </span>
                    </div>
                    <span
                      className={cn(
                        'px-2 py-0.5 rounded-full border font-label text-[10.5px] font-semibold whitespace-nowrap',
                        meta.badge
                      )}
                    >
                      {meta.label}
                    </span>
                    </div>
                    {canManage && (
                      <RoomDeviceActions equipment={eq} roomId={room.id} rooms={rooms} onChanged={() => onChanged?.()} />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="px-5 py-3 border-t border-slate-200/80 dark:border-dark-outline-variant/70 bg-white dark:bg-dark-surface-container-low flex items-center justify-end gap-2">
          {onEditStructure && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditStructure();
              }}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-slate-200 dark:border-dark-outline-variant font-label text-[12px] font-medium text-slate-700 dark:text-dark-on-surface hover:bg-slate-50 dark:hover:bg-dark-surface-container transition-colors"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">edit</span>
              Editar estrutura
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[12px] font-semibold hover:opacity-95 transition-opacity"
          >
            Fechar
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
};
