import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type { BuildingRoom, FloorId } from '@/types/zelote-home';
import { FLOOR_IDS, FLOOR_NAMES } from '@/services/roomService';

export interface StructureFloor {
  id: FloorId;
  name: string;
}

interface StructureEditorModalProps {
  open: boolean;
  rooms: BuildingRoom[];
  onClose: () => void;
  onSave: (updatedRooms: BuildingRoom[]) => Promise<void>;
}

const FLOORS: StructureFloor[] = FLOOR_IDS.map((id) => ({ id, name: FLOOR_NAMES[id] }));

const FIELD =
  'h-9 px-3 rounded-lg border border-light-outline-variant/85 dark:border-dark-outline-variant/75 bg-light-surface-container-lowest dark:bg-dark-surface font-body text-[12.5px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/55 dark:placeholder:text-dark-on-surface-variant/55 shadow-sm focus:border-light-primary/70 dark:focus:border-dark-primary/70 focus:ring-2 focus:ring-light-primary/15 dark:focus:ring-dark-primary/20 focus:outline-none transition-all';

const SECONDARY_BTN =
  'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-light-outline-variant/85 dark:border-dark-outline-variant/75 bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-label text-[12px] font-medium text-light-on-surface dark:text-dark-on-surface shadow-sm hover:border-light-primary/50 dark:hover:border-dark-primary/50 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container hover:text-light-primary dark:hover:text-dark-primary transition-all disabled:opacity-40 disabled:cursor-not-allowed';

const ROOM_DOT = (status?: string) =>
  status === 'free'
    ? 'bg-success ring-4 ring-success/15'
    : status === 'maint'
      ? 'bg-light-error dark:bg-dark-error ring-4 ring-light-error/15'
      : status === 'crit' || status === 'warn'
        ? 'bg-warning ring-4 ring-warning/15'
        : status
          ? 'bg-light-primary dark:bg-dark-primary ring-4 ring-light-primary/15'
          : 'border-[1.5px] border-dashed border-light-outline-variant dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container';

interface RoomRowProps {
  room: BuildingRoom;
  onRename: (id: string, name: string) => void;
  onDelete: (id: string) => void;
  onAddEquipment: (roomId: string, code: string) => boolean;
  onUnlinkEquipment: (roomId: string, eqId: string) => void;
}

const RoomRow: React.FC<RoomRowProps> = ({
  room,
  onRename,
  onDelete,
  onAddEquipment,
  onUnlinkEquipment,
}) => {
  const [code, setCode] = useState('');
  const firstEq = room.equipments[0];

  const submit = () => {
    const clean = code.trim();
    if (!clean) return;
    if (onAddEquipment(room.id, clean)) setCode('');
  };

  return (
    <div className="px-3 sm:px-4 py-2.5 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(210px,260px)_36px] gap-2.5 sm:items-center transition-colors hover:bg-light-surface-container-low/60 dark:hover:bg-dark-surface-container/35">
      {/* Nome da sala */}
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className={cn('w-2.5 h-2.5 rounded-full shrink-0', ROOM_DOT(firstEq?.status))}
          title={
            !firstEq
              ? 'Sem Chromebook fixo'
              : firstEq.status === 'free'
                ? 'Chromebook fixo na sala'
                : firstEq.status === 'maint'
                  ? 'Em manutenção'
                  : firstEq.status === 'crit' || firstEq.status === 'warn'
                    ? 'Em atraso'
                    : 'Em uso'
          }
          aria-hidden="true"
        />
        <input
          type="text"
          value={room.name}
          onChange={(e) => onRename(room.id, e.target.value)}
          aria-label="Nome da sala"
          placeholder="Nome da sala"
          className={cn(FIELD, 'w-full min-w-0')}
        />
      </div>

      {/* Chromebooks fixos */}
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        {room.equipments.map((eq) => (
          <span
            key={eq.id}
            className="inline-flex items-center gap-0.5 h-8 pl-2.5 pr-1 rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container/50 dark:bg-dark-surface-container/60 font-mono text-[10.5px] uppercase text-light-on-surface dark:text-dark-on-surface"
          >
            {eq.chromebookId}
            <button
              type="button"
              onClick={() => onUnlinkEquipment(room.id, eq.id)}
              title="Desvincular"
              aria-label={`Desvincular ${eq.chromebookId}`}
              className="w-5 h-5 grid place-items-center rounded-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:bg-light-error-container/50 dark:hover:bg-dark-error-container/40 transition-colors"
            >
              <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                close
              </span>
            </button>
          </span>
        ))}

        <div className="flex items-center gap-1 min-w-[128px] flex-1">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            }}
            placeholder={room.equipments.length === 0 ? 'CHR001' : '+ CHR'}
            maxLength={12}
            aria-label={`Vincular Chromebook fixo em ${room.name || 'sala'}`}
            className={cn(FIELD, 'w-full min-w-0 font-mono text-[10.5px] uppercase border-dashed')}
          />
          {code.trim() && (
            <button
              type="button"
              onClick={submit}
              className="h-8 px-2.5 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[11px] font-semibold shrink-0 hover:opacity-95 transition-opacity"
            >
              Vincular
            </button>
          )}
        </div>
      </div>

      {/* Remover sala */}
      <button
        type="button"
        onClick={() => onDelete(room.id)}
        title="Remover sala"
        aria-label={`Remover sala ${room.name}`}
        className="hidden sm:grid w-9 h-9 place-items-center rounded-lg border border-transparent text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80 hover:border-light-error/30 hover:text-light-error dark:hover:text-dark-error hover:bg-light-error-container/40 dark:hover:bg-dark-error-container/30 transition-all"
      >
        <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
          delete
        </span>
      </button>
      <button
        type="button"
        onClick={() => onDelete(room.id)}
        className="sm:hidden inline-flex items-center justify-center gap-1 h-8 rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant/70 font-label text-[11.5px] font-medium text-light-error dark:text-dark-error hover:bg-light-error-container/40 dark:hover:bg-dark-error-container/30 transition-colors"
      >
        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
          delete
        </span>
        Remover sala
      </button>
    </div>
  );
};

export const StructureEditorModal: React.FC<StructureEditorModalProps> = ({
  open,
  rooms,
  onClose,
  onSave,
}) => {
  const [floors, setFloors] = useState<StructureFloor[]>(FLOORS);
  const [selectedFloor, setSelectedFloor] = useState<FloorId>('Terreo');
  const [draftRooms, setDraftRooms] = useState<BuildingRoom[]>(rooms);
  const [search, setSearch] = useState('');
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchText, setBatchText] = useState('');
  const [pendingRemoveFloor, setPendingRemoveFloor] = useState<FloorId | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraftRooms(rooms);
      setError(null);
      setBatchOpen(false);
      setBatchText('');
      setSearch('');
      setPendingRemoveFloor(null);
      const used = FLOOR_IDS.filter((id) => rooms.some((r) => r.floor === id));
      const initial: FloorId[] = used.length > 0 ? used : ['Terreo'];
      setFloors(FLOORS.filter((f) => initial.includes(f.id)));
      setSelectedFloor(initial[0]);
    }
  }, [open, rooms]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const roomsOnFloor = useMemo(
    () => draftRooms.filter((r) => r.floor === selectedFloor),
    [draftRooms, selectedFloor]
  );

  const floorRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roomsOnFloor;
    return roomsOnFloor.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.equipments.some((eq) => eq.chromebookId.toLowerCase().includes(q))
    );
  }, [roomsOnFloor, search]);

  const availableFloors = useMemo(
    () => FLOORS.filter((f) => !floors.some((used) => used.id === f.id)),
    [floors]
  );

  if (!open) return null;

  const nextRoomName = () => {
    let n = draftRooms.length + 1;
    const existing = new Set(draftRooms.map((r) => r.name.trim().toLowerCase()));
    while (existing.has(`sala ${n}`.toLowerCase())) n += 1;
    return `Sala ${n}`;
  };

  const handleAddRoom = () => {
    const newRoom: BuildingRoom = {
      id: `room-${Date.now()}`,
      name: nextRoomName(),
      floor: selectedFloor,
      equipments: [],
    };
    setDraftRooms((prev) => [...prev, newRoom]);
  };

  const handleCreateBatch = () => {
    const raw = batchText.trim();
    if (!raw) return;
    const names: string[] = [];
    raw.split(',').forEach((part) => {
      const p = part.trim();
      const range = p.match(/^(\d+)-(\d+)$/);
      if (range) {
        const start = Number(range[1]);
        const end = Number(range[2]);
        for (let i = start; i <= Math.min(end, start + 30); i++) {
          names.push(`Sala ${i}`);
        }
      } else if (p) {
        names.push(p.toLowerCase().startsWith('sala') ? p : `Sala ${p}`);
      }
    });

    if (names.length > 0) {
      const existing = new Set(draftRooms.map((r) => r.name.trim().toLowerCase()));
      const unique = names.filter((name, idx) => {
        const key = name.trim().toLowerCase();
        if (existing.has(key)) return false;
        existing.add(key);
        return names.findIndex((n) => n.trim().toLowerCase() === key) === idx;
      });
      const created: BuildingRoom[] = unique.map((name, idx) => ({
        id: `room-${Date.now()}-${idx}`,
        name,
        floor: selectedFloor,
        equipments: [],
      }));
      if (created.length < names.length) {
        toast.info('Algumas salas já existiam e não foram duplicadas.');
      }
      setDraftRooms((prev) => [...prev, ...created]);
    }
    setBatchText('');
    setBatchOpen(false);
  };

  const handleRenameRoom = (id: string, name: string) => {
    setDraftRooms((prev) => prev.map((r) => (r.id === id ? { ...r, name } : r)));
  };

  const handleDeleteRoom = (id: string) => {
    setDraftRooms((prev) => prev.filter((r) => r.id !== id));
  };

  const handleUnlinkEquipment = (roomId: string, eqId: string) => {
    setDraftRooms((prev) =>
      prev.map((r) =>
        r.id === roomId
          ? { ...r, equipments: r.equipments.filter((e) => e.id !== eqId) }
          : r
      )
    );
  };

  const handleAddEquipment = (roomId: string, code: string): boolean => {
    const clean = code.trim().toUpperCase();
    if (!clean) return false;
    const already = draftRooms.some((r) =>
      r.equipments.some((e) => e.chromebookId.toUpperCase() === clean)
    );
    if (already) {
      toast.error(`O equipamento ${clean} já está vinculado a uma sala.`);
      return false;
    }
    setDraftRooms((prev) =>
      prev.map((r) =>
        r.id === roomId
          ? {
              ...r,
              equipments: [
                ...r.equipments,
                { id: `eq-${Date.now()}`, chromebookId: clean, status: 'free' },
              ],
            }
          : r
      )
    );
    return true;
  };

  const handleRemoveFloor = (floorId: FloorId) => {
    if (floors.length <= 1) return;
    const remaining = floors.filter((x) => x.id !== floorId);
    setFloors(remaining);
    setDraftRooms((prev) => prev.filter((r) => r.floor !== floorId));
    if (selectedFloor === floorId) setSelectedFloor(remaining[0].id);
    setPendingRemoveFloor(null);
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(draftRooms);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Não foi possível salvar a estrutura no banco de dados.');
    } finally {
      setSaving(false);
    }
  };

  const showSearch = roomsOnFloor.length > 6;

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-light-on-surface/50 dark:bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="struct-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="modal-animate-in w-full sm:max-w-2xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-t-2xl sm:rounded-2xl flex flex-col max-h-[88vh] sm:max-h-[90vh] overflow-hidden shadow-2xl"
      >
        {/* Mobile drag handle */}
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
                domain
              </span>
            </div>
            <div className="min-w-0">
              <h2
                id="struct-modal-title"
                className="font-headline text-[16px] sm:text-[17px] font-bold tracking-tight leading-tight text-light-on-surface dark:text-dark-on-surface truncate"
              >
                Estrutura do prédio
              </h2>
              <p className="font-body text-[11.5px] leading-snug text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                Escolha o andar e cadastre salas e Chromebooks fixos.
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
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5 bg-[#EEF3F9] dark:bg-dark-surface/60">
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-light-error/30 dark:border-dark-error/40 bg-light-error-container/40 dark:bg-dark-error-container/40 px-3 py-2 font-body text-[12px] text-light-on-error-container dark:text-dark-on-error-container"
            >
              {error}
            </div>
          )}

          {/* 1. Andar */}
          <section aria-labelledby="struct-floor-label">
            <div className="flex items-center justify-between gap-3 mb-2">
              <h3
                id="struct-floor-label"
                className="font-label text-[11px] font-semibold uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Andar
              </h3>
              <div className="flex items-center gap-1.5">
                {floors.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setPendingRemoveFloor(selectedFloor)}
                    className="inline-flex items-center gap-1 h-8 px-2 rounded-lg font-label text-[11.5px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:bg-light-error-container/40 dark:hover:bg-dark-error-container/30 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      delete
                    </span>
                    Excluir andar
                  </button>
                )}
                <button
                  type="button"
                  disabled={availableFloors.length === 0}
                  onClick={() => {
                    const next = availableFloors[0];
                    if (!next) return;
                    setFloors((prev) => [...prev, next]);
                    setSelectedFloor(next.id);
                    setSearch('');
                    setPendingRemoveFloor(null);
                  }}
                  className={SECONDARY_BTN}
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    add
                  </span>
                  {availableFloors.length === 0 ? 'Todos os andares' : 'Novo andar'}
                </button>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="Andares"
              className="inline-flex flex-wrap items-center gap-0.5 p-0.5 rounded-lg bg-light-surface-container/70 dark:bg-dark-surface-container/70"
            >
              {floors.map((f) => {
                const active = selectedFloor === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      setSelectedFloor(f.id);
                      setSearch('');
                      setPendingRemoveFloor(null);
                    }}
                    className={cn(
                      'h-8 px-3 rounded-md font-label text-[12px] transition-colors whitespace-nowrap',
                      active
                        ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-semibold shadow-xs'
                        : 'text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80 hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    )}
                  >
                    {f.name}
                  </button>
                );
              })}
            </div>

            {pendingRemoveFloor && (
              <div
                role="alertdialog"
                aria-label="Confirmar exclusão do andar"
                className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-light-error/30 dark:border-dark-error/40 bg-light-error-container/40 dark:bg-dark-error-container/40 px-3 py-2"
              >
                <span className="font-body text-[12px] text-light-on-error-container dark:text-dark-on-error-container">
                  Excluir o andar {FLOOR_NAMES[pendingRemoveFloor]} e suas{' '}
                  {draftRooms.filter((r) => r.floor === pendingRemoveFloor).length} salas?
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleRemoveFloor(pendingRemoveFloor)}
                    className="h-7 px-2.5 rounded-md bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-[11.5px] font-semibold hover:opacity-95 transition-opacity"
                  >
                    Excluir
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingRemoveFloor(null)}
                    className="h-7 px-2.5 rounded-md border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-label text-[11.5px] font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 2. Salas do andar */}
          <section aria-labelledby="struct-rooms-label">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <h3
                  id="struct-rooms-label"
                  className="font-headline text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate"
                >
                  Salas do {FLOOR_NAMES[selectedFloor]}
                </h3>
                <span className="h-5 inline-flex items-center px-2 rounded-md bg-light-surface-container/70 dark:bg-dark-surface-container/70 font-mono text-[10.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap">
                  {roomsOnFloor.length}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                {showSearch && (
                  <div className="relative">
                    <span
                      className="material-symbols-outlined text-[15px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    >
                      search
                    </span>
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Buscar sala..."
                      aria-label="Buscar sala ou Chromebook"
                      className="w-full sm:w-40 h-8 pl-8 pr-2.5 rounded-lg border border-transparent bg-light-surface-container/70 dark:bg-dark-surface-container/70 font-body text-[12px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/80 dark:placeholder:text-dark-on-surface-variant/70 focus:bg-light-surface-container-lowest dark:focus:bg-dark-surface focus:border-light-primary/60 dark:focus:border-dark-primary/60 focus:outline-none transition-colors"
                    />
                  </div>
                )}
                <button type="button" onClick={handleAddRoom} className={SECONDARY_BTN}>
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    add
                  </span>
                  Nova sala
                </button>
              </div>
            </div>

            {floorRooms.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-4 py-6 flex flex-col items-center gap-2.5 text-center">
                <span
                  className="material-symbols-outlined text-[24px] text-light-on-surface-variant/50 dark:text-dark-on-surface-variant/50"
                  aria-hidden="true"
                >
                  meeting_room
                </span>
                <div>
                  <p className="font-headline text-[13px] font-semibold text-light-on-surface dark:text-dark-on-surface">
                    {search.trim() ? 'Nenhuma sala encontrada' : 'Nenhuma sala neste andar'}
                  </p>
                  <p className="font-body text-[11.5px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
                    {search.trim()
                      ? 'Tente outro nome de sala ou código CHR.'
                      : 'Crie a primeira sala para começar a vincular Chromebooks fixos.'}
                  </p>
                </div>
                {search.trim() ? (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className={SECONDARY_BTN}
                  >
                    Limpar busca
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleAddRoom}
                    className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[11.5px] font-semibold hover:opacity-95 transition-opacity"
                  >
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      add
                    </span>
                    Criar primeira sala
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-light-outline-variant/70 dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container overflow-hidden shadow-xs">
                <div className="hidden sm:grid grid-cols-[minmax(0,1fr)_minmax(210px,260px)_32px] gap-2 px-4 py-1.5 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-light-surface-container-low/50 dark:bg-dark-surface-container/40 font-label text-[10.5px] font-semibold uppercase tracking-wider text-light-on-surface-variant/90 dark:text-dark-on-surface-variant/90">
                  <span>Sala</span>
                  <span>Chromebook fixo</span>
                  <span className="text-right">Ações</span>
                </div>
                <div className="divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
                  {floorRooms.map((room) => (
                    <RoomRow
                      key={room.id}
                      room={room}
                      onRename={handleRenameRoom}
                      onDelete={handleDeleteRoom}
                      onAddEquipment={handleAddEquipment}
                      onUnlinkEquipment={handleUnlinkEquipment}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Adicionar em lote (recolhido por padrão) */}
            <div className="mt-2">
              {batchOpen ? (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2.5">
                  <label
                    htmlFor="struct-batch"
                    className="font-label text-[11.5px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                  >
                    Salas em lote
                  </label>
                  <input
                    id="struct-batch"
                    type="text"
                    value={batchText}
                    onChange={(e) => setBatchText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleCreateBatch();
                    }}
                    placeholder="Ex.: 201, 202, 203 ou 201-205"
                    className={cn(FIELD, 'flex-1 min-w-[180px]')}
                  />
                  <button
                    type="button"
                    onClick={handleCreateBatch}
                    disabled={!batchText.trim()}
                    className="h-8 px-3 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[11.5px] font-semibold hover:opacity-95 disabled:opacity-50 transition-opacity"
                  >
                    Criar salas
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBatchOpen(false);
                      setBatchText('');
                    }}
                    className="h-8 px-2.5 rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant/70 font-label text-[11.5px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors"
                  >
                    Fechar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setBatchOpen(true)}
                  className="inline-flex items-center gap-1 h-7 px-1.5 rounded-md font-label text-[11.5px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary transition-colors"
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    playlist_add
                  </span>
                  Adicionar várias salas em lote
                </button>
              )}
            </div>
          </section>
        </div>

        {/* Footer */}
        <footer className="px-5 sm:px-6 py-3 border-t border-light-outline-variant/80 dark:border-dark-outline-variant bg-light-surface-container-low/70 dark:bg-dark-surface-container/70 flex items-center justify-end gap-2 shrink-0 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:pb-3">
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-[12.5px] font-medium transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="h-9 px-4 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[12.5px] font-semibold shadow-xs hover:opacity-95 disabled:opacity-50 transition-opacity"
          >
            {saving ? 'Salvando...' : 'Salvar alterações'}
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
};
