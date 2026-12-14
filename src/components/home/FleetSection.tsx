import React, { useState, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { useCanvasViewport } from '@/hooks/useCanvasViewport';
import { useProfileRole } from '@/hooks/use-profile-role';
import {
  assignChromebookToSlot,
  removeChromebookToTray,
} from '@/services/cartService';
import type { CartsFleetSnapshot, CartSlotItem } from '@/types/carts';
import type { FleetFilter, FleetSlotStatus } from '@/types/zelote-home';
import { StitchZoomToolbar } from './StitchZoomToolbar';
import { SlotTile } from './SlotTile';
import { toast } from 'sonner';

interface FleetSectionProps {
  snapshot: CartsFleetSnapshot;
  loading: boolean;
  onRefresh: () => Promise<void>;
}

const LEGEND_ITEMS: { key: FleetSlotStatus; label: string; swatchClass: string }[] = [
  { key: 'free', label: 'no carrinho', swatchClass: 'st-free' },
  { key: 'loose', label: 'fora do carrinho', swatchClass: 'st-loose' },
  { key: 'use', label: 'emprestado', swatchClass: 'st-use' },
  { key: 'warn', label: 'atraso 24–48 h', swatchClass: 'st-warn' },
  { key: 'crit', label: 'atraso +48 h', swatchClass: 'st-crit' },
  { key: 'maint', label: 'manutenção', swatchClass: 'st-maint' },
  { key: 'vago', label: 'vago', swatchClass: 'st-vago' },
];

export const FleetSection: React.FC<FleetSectionProps> = ({
  snapshot,
  loading,
  onRefresh,
}) => {
  const { isAdmin } = useProfileRole();
  const [filter, setFilter] = useState<FleetFilter>('all');
  const [selectedSlot, setSelectedSlot] = useState<CartSlotItem | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);

  const {
    zoom,
    pan,
    tool,
    setTool,
    isPanning,
    isSemanticDetail,
    zoomIn,
    zoomOut,
    resetView,
    canvasHandlers,
  } = useCanvasViewport();

  const counts = snapshot.counts;
  const totalSlots = Math.max(1, snapshot.totalSlots);

  const handleAssign = useCallback(
    async (chromebookId: string, cartId: string, slotIndex: number) => {
      if (!isAdmin) return;
      setMovingId(chromebookId);
      try {
        const res = await assignChromebookToSlot(chromebookId, cartId, slotIndex);
        if (!res.success) {
          toast.error(res.error || 'Erro ao mover equipamento');
        } else {
          toast.success('Equipamento posicionado no nicho');
          await onRefresh();
        }
      } finally {
        setMovingId(null);
        setSelectedSlot(null);
      }
    },
    [isAdmin, onRefresh]
  );

  const handleRemoveToTray = useCallback(
    async (chromebookId: string) => {
      if (!isAdmin) return;
      setMovingId(chromebookId);
      try {
        const res = await removeChromebookToTray(chromebookId);
        if (!res.success) {
          toast.error(res.error || 'Erro ao remover do carrinho');
        } else {
          toast.success('Equipamento movido para fora dos carrinhos');
          await onRefresh();
        }
      } finally {
        setMovingId(null);
        setSelectedSlot(null);
      }
    },
    [isAdmin, onRefresh]
  );

  const handleSlotClick = (slot: CartSlotItem, cartId?: string, slotIndex?: number) => {
    if (!isAdmin) return;

    if (slot.status === 'vago' && selectedSlot?.chromebook && cartId && slotIndex !== undefined) {
      void handleAssign(selectedSlot.chromebook.id, cartId, slotIndex);
      return;
    }

    if (slot.chromebook && (slot.status === 'free' || slot.status === 'loose')) {
      if (selectedSlot?.chromebook?.id === slot.chromebook.id) {
        setSelectedSlot(null);
      } else {
        setSelectedSlot(slot);
      }
    }
  };

  return (
    <section
      id="fleet"
      data-filter={filter}
      className={cn(
        'rounded-xl border border-[#C2C6D0] dark:border-[#3A3A42] bg-white dark:bg-[#1A1C1F] shadow-sm overflow-hidden',
        isSemanticDetail && 'fleet-detail'
      )}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-2">
        <div className="flex items-baseline gap-3 flex-wrap">
          <h2 className="font-headline text-[18px] font-bold text-[#1A1C1F] dark:text-[#E2E2E6]">
            Carrinhos agora
          </h2>
          <span className="text-xs font-medium text-[#42474F] dark:text-[#9AA7BF]">
            {snapshot.carts.length} carrinhos, {snapshot.occupiedSlots} de {snapshot.totalSlots} espaços ocupados
          </span>
        </div>

        <div className="flex items-center gap-2">
          {selectedSlot?.chromebook && (
            <div className="flex items-center gap-2 rounded-lg bg-[#1B3ECF]/10 px-2.5 py-1 text-xs font-semibold text-[#1B3ECF] dark:text-[#A1C9FE]">
              <span>Selecionado: {selectedSlot.chromebook.chromebook_id}</span>
              <button
                type="button"
                onClick={() => setSelectedSlot(null)}
                className="hover:underline"
              >
                Cancelar
              </button>
            </div>
          )}
          <StitchZoomToolbar
            zoom={zoom}
            tool={tool}
            onToolChange={setTool}
            onZoomIn={zoomIn}
            onZoomOut={zoomOut}
            onReset={resetView}
          />
        </div>
      </div>

      {/* Proportional bar */}
      <div className="mx-5 my-2 flex h-2 gap-0.5 overflow-hidden rounded-full bg-[#EEEDF2] dark:bg-[#282A2D]">
        {LEGEND_ITEMS.map((item) => {
          const val = counts[item.key] || 0;
          if (val === 0) return null;
          return (
            <div
              key={item.key}
              style={{ width: `${(val / totalSlots) * 100}%` }}
              className={cn('h-full transition-all duration-500', item.swatchClass)}
              title={`${val} ${item.label}`}
            />
          );
        })}
      </div>

      {/* 7-state legend */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-1 px-4 pb-3 border-b border-[#E2E2E6] dark:border-[#282A2D]">
        {LEGEND_ITEMS.map((item) => {
          const isPressed = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={isPressed}
              onClick={() => setFilter(isPressed ? 'all' : item.key)}
              className={cn(
                'flex flex-col items-start rounded-lg px-2.5 py-1.5 text-left transition-colors',
                isPressed
                  ? 'bg-[#EEEDF2] dark:bg-[#282A2D] ring-1 ring-[#93A1B8]'
                  : 'hover:bg-[#F3F3F8] dark:hover:bg-[#282A2D]/60'
              )}
            >
              <div className="flex items-center gap-1.5">
                <span className={cn('h-3 w-3 rounded-[3px] inline-block', item.swatchClass)} />
                <span className="text-base font-bold leading-none text-[#1A1C1F] dark:text-[#E2E2E6] tabular-nums">
                  {counts[item.key] || 0}
                </span>
              </div>
              <span className="mt-1 text-[11px] text-[#42474F] dark:text-[#9AA7BF] leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Dot-grid Canvas */}
      <div
        {...canvasHandlers}
        className={cn(
          'stitch-dot-canvas relative overflow-hidden p-4 sm:p-5',
          tool === 'pan' ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
        )}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'top left',
          }}
          className="transition-transform duration-150 ease-out space-y-4"
        >
          {loading && snapshot.carts.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#42474F] dark:text-[#9AA7BF]">
              Carregando mapa dos carrinhos...
            </div>
          ) : (
            snapshot.carts.map((cart) => {
              const rows: CartSlotItem[][] = [];
              for (let s = 0; s < cart.shelves; s++) {
                rows.push(
                  cart.slots.slice(s * cart.per_shelf, (s + 1) * cart.per_shelf)
                );
              }
              const availCount = cart.slots.filter((sl) => sl.status === 'free').length;

              return (
                <div
                  key={cart.id}
                  className="grid grid-cols-1 md:grid-cols-[120px_1fr] gap-3 items-center rounded-lg bg-white/80 dark:bg-[#1E2023]/80 p-3 border border-[#C2C6D0]/70 dark:border-[#3A3A42]/70"
                >
                  <div>
                    <div className="font-bold text-sm text-[#1A1C1F] dark:text-[#E2E2E6]">
                      {cart.name}
                    </div>
                    <div className="text-xs text-[#42474F] dark:text-[#9AA7BF]">
                      {availCount} disponíveis
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {rows.map((rowSlots, shelfIdx) => (
                      <div key={shelfIdx} className="grid grid-cols-[14px_1fr] gap-2 items-center">
                        <span className="font-mono text-[10.5px] font-semibold text-[#737780] text-center">
                          {shelfIdx + 1}
                        </span>
                        <div
                          className="slots-grid"
                          style={{ '--cols': cart.per_shelf } as React.CSSProperties}
                        >
                          {rowSlots.map((slot) => {
                            const code = slot.chromebook?.chromebook_id?.replace(/\D/g, '') || '';
                            const label = code.slice(-3).padStart(3, '0') || '---';
                            const subLabel = isSemanticDetail
                              ? slot.activeLoan?.borrower_name?.split(' ')[0] ||
                                (slot.status === 'free' ? 'Livre' : undefined)
                              : undefined;

                            return (
                              <SlotTile
                                key={`${cart.id}-${slot.slotIndex}`}
                                label={label}
                                subLabel={subLabel}
                                status={slot.status as FleetSlotStatus}
                                selected={
                                  Boolean(
                                    selectedSlot?.chromebook &&
                                      selectedSlot.chromebook.id === slot.chromebook?.id
                                  )
                                }
                                draggable={
                                  isAdmin &&
                                  !movingId &&
                                  (slot.status === 'free' || slot.status === 'loose')
                                }
                                title={
                                  slot.chromebook
                                    ? `${slot.chromebook.chromebook_id}${
                                        slot.activeLoan
                                          ? ` · ${slot.activeLoan.borrower_name}`
                                          : ''
                                      }`
                                    : `Nicho ${slot.slotIndex + 1} (Vago)`
                                }
                                onClick={() => handleSlotClick(slot, cart.id, slot.slotIndex)}
                                onDragStart={(e) => {
                                  if (slot.chromebook) {
                                    e.dataTransfer.setData('text/plain', slot.chromebook.id);
                                  }
                                }}
                                onDragOver={(e) => {
                                  if (isAdmin && slot.status === 'vago') {
                                    e.preventDefault();
                                  }
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  const cbId = e.dataTransfer.getData('text/plain');
                                  if (cbId && slot.status === 'vago') {
                                    void handleAssign(cbId, cart.id, slot.slotIndex);
                                  }
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}

          {/* Loose tray */}
          <div
            onDragOver={(e) => {
              if (isAdmin) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              const cbId = e.dataTransfer.getData('text/plain');
              if (cbId) void handleRemoveToTray(cbId);
            }}
            className="grid grid-cols-1 md:grid-cols-[120px_1fr] gap-3 items-center rounded-lg border-2 border-dashed border-[#93A1B8] dark:border-[#3A3A42] bg-white/50 dark:bg-[#1E2023]/50 p-3"
          >
            <div>
              <div className="font-bold text-sm text-[#1A1C1F] dark:text-[#E2E2E6]">
                Fora dos carrinhos
              </div>
              <div className="text-xs text-[#42474F] dark:text-[#9AA7BF]">
                {snapshot.looseEquipments.length} soltos
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {snapshot.looseEquipments.length === 0 ? (
                <span className="text-xs text-[#737780] dark:text-[#9AA7BF] py-1">
                  Nenhum equipamento solto no momento.
                </span>
              ) : (
                snapshot.looseEquipments.map((slot) => {
                  const code = slot.chromebook?.chromebook_id?.replace(/\D/g, '') || '';
                  const label = code.slice(-3).padStart(3, '0') || '---';
                  return (
                    <div key={slot.chromebook?.id} className="w-8">
                      <SlotTile
                        label={label}
                        status={slot.status as FleetSlotStatus}
                        selected={
                          Boolean(
                            selectedSlot?.chromebook &&
                              selectedSlot.chromebook.id === slot.chromebook?.id
                          )
                        }
                        draggable={isAdmin && !movingId}
                        title={slot.chromebook?.chromebook_id}
                        onClick={() => handleSlotClick(slot)}
                        onDragStart={(e) => {
                          if (slot.chromebook) {
                            e.dataTransfer.setData('text/plain', slot.chromebook.id);
                          }
                        }}
                      />
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
