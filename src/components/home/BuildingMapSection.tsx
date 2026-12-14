import React, { useState, useMemo } from 'react';
import { cn } from '@/lib/utils';
import { useCanvasViewport } from '@/hooks/useCanvasViewport';
import type { BuildingRoom, FloorTab } from '@/types/zelote-home';
import { StitchZoomToolbar } from './StitchZoomToolbar';

interface BuildingMapSectionProps {
  rooms: BuildingRoom[];
}

const FLOOR_TABS: { id: FloorTab; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: 'Terreo', label: 'Térreo' },
  { id: '1Andar', label: '1º Andar' },
  { id: '2Andar', label: '2º Andar' },
  { id: 'Subsolo', label: 'Subsolo' },
];

export const BuildingMapSection: React.FC<BuildingMapSectionProps> = ({ rooms }) => {
  const [floor, setFloor] = useState<FloorTab>('all');
  const [search, setSearch] = useState('');

  const {
    zoom,
    pan,
    tool,
    setTool,
    isPanning,
    zoomIn,
    zoomOut,
    resetView,
    canvasHandlers,
  } = useCanvasViewport();

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((room) => {
      if (floor !== 'all' && room.floor !== floor) return false;
      if (!q) return true;
      return (
        room.name.toLowerCase().includes(q) ||
        room.equipments.some((eq) => eq.chromebookId.toLowerCase().includes(q))
      );
    });
  }, [rooms, floor, search]);

  return (
    <section
      id="building-map"
      className="rounded-xl border border-[#C2C6D0] dark:border-[#3A3A42] bg-white dark:bg-[#1A1C1F] shadow-sm overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#E2E2E6] dark:border-[#282A2D]">
        <div>
          <h2 className="font-headline text-[18px] font-bold text-[#1A1C1F] dark:text-[#E2E2E6]">
            Chromebooks fixos nas salas
          </h2>
          <p className="text-xs text-[#42474F] dark:text-[#9AA7BF]">
            {rooms.length} espaços monitorados no prédio
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-2.5 top-1/2 -translate-y-1/2 text-[16px] text-[#737780]">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar sala ou ID..."
              className="h-8 rounded-lg border border-[#C2C6D0] dark:border-[#3A3A42] bg-[#F3F3F8] dark:bg-[#282A2D] pl-8 pr-3 text-xs text-[#1A1C1F] dark:text-[#E2E2E6] focus:outline-none focus:ring-2 focus:ring-[#1B3ECF]"
            />
          </div>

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

      {/* Floor tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto px-5 py-2.5 border-b border-[#E2E2E6] dark:border-[#282A2D]">
        {FLOOR_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFloor(tab.id)}
            className={cn(
              'rounded-full px-3 py-1 text-xs font-semibold whitespace-nowrap transition-colors',
              floor === tab.id
                ? 'bg-[#1B3ECF] text-white'
                : 'bg-[#F3F3F8] dark:bg-[#282A2D] text-[#42474F] dark:text-[#9AA7BF] hover:bg-[#E8E8EC]'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Dot-grid canvas */}
      <div
        {...canvasHandlers}
        className={cn(
          'stitch-dot-canvas p-5 overflow-hidden',
          tool === 'pan' ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
        )}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'top left',
          }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 transition-transform duration-150 ease-out"
        >
          {filteredRooms.length === 0 ? (
            <div className="col-span-full py-10 text-center text-sm text-[#737780] dark:text-[#9AA7BF]">
              Nenhuma sala encontrada para este filtro.
            </div>
          ) : (
            filteredRooms.map((room) => (
              <div
                key={room.id}
                data-space-box="true"
                className="room-chip rounded-xl border border-[#C2C6D0] dark:border-[#3A3A42] bg-white/90 dark:bg-[#1E2023]/90 p-3.5 shadow-sm"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-sm text-[#1A1C1F] dark:text-[#E2E2E6]">
                    {room.name}
                  </span>
                  <span className="text-[11px] font-semibold text-[#737780] dark:text-[#9AA7BF]">
                    {room.equipments.length} equip.
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {room.equipments.map((eq) => (
                    <span
                      key={eq.id}
                      data-room-cb="true"
                      className={cn(
                        'rounded border px-2 py-0.5 font-mono text-[11px] font-semibold',
                        eq.status === 'free' &&
                          'border-[#146C3B]/40 bg-[#D8F3E2] text-[#0B4625]',
                        eq.status === 'use' &&
                          'border-[#1B3ECF]/40 bg-[#1B3ECF]/10 text-[#1B3ECF]',
                        eq.status === 'warn' &&
                          'border-[#EE9A0C] bg-[#FEF0D6] text-[#5C3500]',
                        eq.status === 'crit' &&
                          'border-[#BA1A1A] bg-[#FFDAD6] text-[#93000A]',
                        eq.status === 'maint' &&
                          'border-[#93A1B8] bg-[#EEEDF2] text-[#42474F]'
                      )}
                      title={eq.borrowerName ? `Em uso por ${eq.borrowerName}` : 'Disponível na sala'}
                    >
                      {eq.chromebookId}
                    </span>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
};
