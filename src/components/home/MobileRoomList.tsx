import React from 'react';
import { cn } from '@/lib/utils';
import type { BuildingRoom, FloorId } from '@/types/zelote-home';
import { FLOOR_IDS, FLOOR_NAMES } from '@/services/roomService';

interface Props {
  rooms: BuildingRoom[];
  areaOrder: Partial<Record<FloorId, string[]>>;
  spaceLabel: (floor: FloorId) => string;
  onSelect: (room: BuildingRoom) => void;
  onShowPlan: () => void;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
}

const DOT: Record<string, string> = {
  free: 'bg-emerald-500',
  use: 'bg-blue-500',
  warn: 'bg-amber-500',
  crit: 'bg-rose-500',
  maint: 'bg-rose-500',
};

/** Visão de celular: andar, espaço e sala, sem precisar arrastar o mapa. */
export const MobileRoomList: React.FC<Props> = ({ rooms, areaOrder, spaceLabel, onSelect, onShowPlan, loading, error, onRetry }) => (
  <div className="sm:hidden px-3 py-3 space-y-5">
    <div className="flex justify-end">
      <button
        type="button"
        onClick={onShowPlan}
        className="h-11 px-4 inline-flex items-center gap-2 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-sm font-semibold text-light-primary dark:text-dark-primary active:scale-[0.97] transition-transform"
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">map</span>
        Ver planta
      </button>
    </div>

    {error ? (
      <div role="alert" className="py-6 px-4 flex flex-col items-center gap-3 text-center rounded-2xl border border-dashed border-light-error/50">
        <p className="text-sm">Não foi possível carregar as salas.</p>
        <button type="button" onClick={onRetry} className="h-11 px-5 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-sm font-semibold">
          Tentar novamente
        </button>
      </div>
    ) : loading && rooms.length === 0 ? (
      <p role="status" className="py-8 text-center text-sm opacity-70">Carregando salas…</p>
    ) : rooms.length === 0 ? (
      <p className="py-8 text-center text-sm opacity-70">Nenhuma sala para este filtro.</p>
    ) : null}

    {FLOOR_IDS.map((floor) => {
      const onFloor = rooms.filter((r) => r.floor === floor);
      if (!onFloor.length) return null;
      const order = areaOrder[floor] || [];
      const rank = (a: string) => order.indexOf(a) + 1 || order.length + 1;
      const areas = Array.from(new Set(onFloor.map((r) => r.area || ''))).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, 'pt-BR'));
      return (
        <section key={floor} className="space-y-3">
          <h3 className="font-headline text-lg font-bold">{FLOOR_NAMES[floor]}</h3>
          {areas.map((area) => {
            const list = onFloor.filter((r) => (r.area || '') === area);
            return (
              <details key={area} open className="group">
                <summary className="min-h-11 flex items-center justify-between gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  <span className="text-[13px] font-semibold uppercase tracking-wide opacity-70 truncate">
                    {area || spaceLabel(floor)} · {list.length}
                  </span>
                  <span className="material-symbols-outlined text-[20px] opacity-60 -rotate-90 group-open:rotate-0 transition-transform" aria-hidden="true">
                    expand_more
                  </span>
                </summary>
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  {list.map((room) => (
                    <button
                      key={room.id}
                      type="button"
                      onClick={() => onSelect(room)}
                      className={cn(
                        'min-h-[92px] p-3 flex flex-col justify-between gap-2 text-left rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container shadow-sm active:scale-[0.97] transition-transform',
                        !room.equipments.length && 'border-dashed shadow-none opacity-70'
                      )}
                    >
                      <span className="text-[15px] font-semibold leading-snug line-clamp-2 break-words">{room.name}</span>
                      <span className="flex flex-wrap gap-1">
                        {room.equipments.slice(0, 2).map((e) => (
                          <span key={e.id} className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-light-surface-container dark:bg-dark-surface-container-high font-mono text-[11px]">
                            <span className={cn('w-1.5 h-1.5 rounded-full', DOT[e.status] || DOT.free)} aria-hidden="true" />
                            {e.chromebookId}
                          </span>
                        ))}
                        {room.equipments.length > 2 && <span className="text-[11px] py-0.5 opacity-70">+{room.equipments.length - 2}</span>}
                        {!room.equipments.length && <span className="text-[12px]">Sem Chromebook</span>}
                      </span>
                    </button>
                  ))}
                </div>
              </details>
            );
          })}
        </section>
      );
    })}
  </div>
);
