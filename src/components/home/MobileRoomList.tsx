import React from 'react';
import type { BuildingRoom, FloorId } from '@/types/zelote-home';
import { FLOOR_IDS, FLOOR_NAMES } from '@/services/roomService';

interface Props {
  rooms: BuildingRoom[];
  areaOrder: Partial<Record<FloorId, string[]>>;
  spaceLabel: (floor: FloorId) => string;
  onSelect: (room: BuildingRoom) => void;
  onShowPlan: () => void;
}

/** Visão de celular: andar, espaço e sala, sem precisar arrastar o mapa. */
export const MobileRoomList: React.FC<Props> = ({ rooms, areaOrder, spaceLabel, onSelect, onShowPlan }) => (
  <div className="sm:hidden p-3 space-y-4">
    <button
      type="button"
      onClick={onShowPlan}
      className="w-full min-h-12 rounded-xl border border-light-primary/40 text-light-primary dark:text-dark-primary font-label text-base font-semibold active:scale-[0.98] transition-transform"
    >
      Ver planta
    </button>
    {FLOOR_IDS.map((floor) => {
      const onFloor = rooms.filter((r) => r.floor === floor);
      if (!onFloor.length) return null;
      const order = areaOrder[floor] || [];
      const rank = (a: string) => order.indexOf(a) + 1 || order.length + 1;
      const areas = Array.from(new Set(onFloor.map((r) => r.area || ''))).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b, 'pt-BR'));
      return (
        <section key={floor} className="space-y-2">
          <h3 className="font-headline text-lg font-bold">{FLOOR_NAMES[floor]}</h3>
          {areas.map((area) => {
            const list = onFloor.filter((r) => (r.area || '') === area);
            return (
              <details key={area} open className="rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container overflow-hidden">
                <summary className="min-h-12 px-4 flex items-center justify-between cursor-pointer text-base font-semibold">
                  <span>{area || spaceLabel(floor)}</span>
                  <span className="text-sm font-normal opacity-70">{list.length} {list.length === 1 ? 'sala' : 'salas'}</span>
                </summary>
                {list.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => onSelect(room)}
                    className="w-full min-h-14 px-4 flex items-center justify-between gap-3 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 text-left active:bg-light-surface-container dark:active:bg-dark-surface-container-high"
                  >
                    <span className="text-base">{room.name}</span>
                    <span className="text-sm opacity-70">
                      {room.equipments.map((e) => e.chromebookId).join(', ') || 'Sem Chromebook'} ›
                    </span>
                  </button>
                ))}
              </details>
            );
          })}
        </section>
      );
    })}
  </div>
);
