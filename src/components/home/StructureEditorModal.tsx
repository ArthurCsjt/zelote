import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import type { BuildingRoom, FloorId } from '@/types/zelote-home';
import { FLOOR_IDS, FLOOR_NAMES } from '@/services/roomService';
import { supabase } from '@/integrations/supabase/client';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandInput, CommandItem, CommandList } from '@/components/ui/command';

interface InventoryItem {
  chromebook_id: string;
  cart_id: string | null;
}

export interface StructureFloor {
  id: FloorId;
  name: string;
}

interface StructureEditorModalProps {
  open: boolean;
  rooms: BuildingRoom[];
  onClose: () => void;
  areaOrder?: Partial<Record<FloorId, string[]>>;
  onSave: (updatedRooms: BuildingRoom[], areaOrder?: Partial<Record<FloorId, string[]>>) => Promise<void>;
}

const FLOORS: StructureFloor[] = FLOOR_IDS.map((id) => ({ id, name: FLOOR_NAMES[id] }));

const FIELD =
  'h-9 px-3 rounded-lg border border-light-outline-variant/85 dark:border-dark-outline-variant/75 bg-light-surface-container-lowest dark:bg-dark-surface font-body text-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/55 dark:placeholder:text-dark-on-surface-variant/55 shadow-sm focus:border-light-primary/70 dark:focus:border-dark-primary/70 focus:ring-2 focus:ring-light-primary/15 dark:focus:ring-dark-primary/20 focus:outline-none transition-all';

const SECONDARY_BTN =
  'inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-light-outline-variant/85 dark:border-dark-outline-variant/75 bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-label text-[13px] font-medium text-light-on-surface dark:text-dark-on-surface shadow-sm hover:border-light-primary/50 dark:hover:border-dark-primary/50 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container hover:text-light-primary dark:hover:text-dark-primary transition-all disabled:opacity-40 disabled:cursor-not-allowed';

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
  areas: string[];
  principalName: string;
  onMoveArea: (id: string, area: string | null) => void;
  onDelete: (id: string) => void;
  onAddEquipment: (roomId: string, code: string) => boolean;
  inventory: InventoryItem[];
  linked: Map<string, string>;
  onUnlinkEquipment: (roomId: string, eqId: string) => void;
}

const RoomRow: React.FC<RoomRowProps> = ({
  room,
  onRename,
  areas,
  principalName,
  onMoveArea,
  onDelete,
  onAddEquipment,
  onUnlinkEquipment,
  inventory,
  linked,
}) => {
  const [picking, setPicking] = useState(false);
  const firstEq = room.equipments[0];

  return (
    <div className={cn('px-3 sm:px-4 py-2.5 grid grid-cols-1 gap-2.5 sm:items-center transition-colors hover:bg-light-surface-container-low/60 dark:hover:bg-dark-surface-container/35', areas.length > 0 ? 'sm:grid-cols-[minmax(0,1fr)_minmax(130px,170px)_minmax(180px,240px)_36px]' : 'sm:grid-cols-[minmax(0,1fr)_minmax(230px,300px)_36px]')}>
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

      {areas.length > 0 && (
        <select
          aria-label={`Espaço da sala ${room.name}`}
          value={room.area || ''}
          onChange={(e) => onMoveArea(room.id, e.target.value || null)}
          className={cn(FIELD, 'w-full min-w-0 truncate')}
        >
          <option value="">{principalName}</option>
          {areas.map((area) => <option key={area} value={area}>{area}</option>)}
        </select>
      )}

      {/* Chromebooks fixos */}
      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
        {room.equipments.map((eq) => (
          <span
            key={eq.id}
            className="inline-flex items-center gap-0.5 h-8 pl-2.5 pr-1 rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container/50 dark:bg-dark-surface-container/60 font-mono text-xs uppercase text-light-on-surface dark:text-dark-on-surface"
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

        <Popover open={picking} onOpenChange={setPicking}>
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`Vincular Chromebook em ${room.name || 'sala'}`}
              className={cn(FIELD, 'flex-1 min-w-[128px] inline-flex items-center gap-1.5 border-dashed text-left')}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">search</span>
              {room.equipments.length ? 'Adicionar outro' : 'Buscar Chromebook'}
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72 p-0">
            <Command>
              <CommandInput placeholder="Digite o código..." />
              <CommandList>
                <CommandEmpty>Nenhum Chromebook no inventário.</CommandEmpty>
                {inventory.map((item) => {
                  const code = item.chromebook_id.toUpperCase();
                  const where = linked.get(code);
                  return (
                    <CommandItem
                      key={code}
                      value={code}
                      disabled={where !== undefined}
                      onSelect={() => {
                        if (onAddEquipment(room.id, code)) setPicking(false);
                      }}
                      className="justify-between gap-2"
                    >
                      <span className="font-mono">{code}</span>
                      <span className="text-xs opacity-70 truncate">
                        {where !== undefined ? `Na ${where || 'sala'}` : item.cart_id ? 'Em carrinho' : 'Disponível'}
                      </span>
                    </CommandItem>
                  );
                })}
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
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
        className="sm:hidden inline-flex items-center justify-center gap-1 h-8 rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant/70 font-label text-xs font-medium text-light-error dark:text-dark-error hover:bg-light-error-container/40 dark:hover:bg-dark-error-container/30 transition-colors"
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
  areaOrder,
}) => {
  const [floors, setFloors] = useState<StructureFloor[]>(FLOORS);
  const [selectedFloor, setSelectedFloor] = useState<FloorId>('Terreo');
  const [draftRooms, setDraftRooms] = useState<BuildingRoom[]>(rooms);
  const [selectedArea, setSelectedArea] = useState<string | null>(null);
  const [draftAreas, setDraftAreas] = useState<Partial<Record<FloorId, string[]>>>({});
  const [areaOpen, setAreaOpen] = useState(false);
  const [areaName, setAreaName] = useState('');
  const [principalNames, setPrincipalNames] = useState<Record<string, string>>({});
  const [search, setSearch] = useState('');
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchText, setBatchText] = useState('');
  const [pendingRemoveFloor, setPendingRemoveFloor] = useState<FloorId | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  // Só guarda os andares reordenados nesta edição
  const [newOrder, setNewOrder] = useState<Partial<Record<FloorId, string[]>>>({});
  const [dragArea, setDragArea] = useState<string | null>(null);
  const reordered = Object.keys(newOrder).length > 0;
  const dirty = reordered || JSON.stringify(draftRooms) !== JSON.stringify(rooms);
  const requestClose = () => {
    if (saving) return;
    if (dirty) setConfirmDiscard(true);
    else onClose();
  };

  useEffect(() => {
    if (!open) return;
    (supabase.from as any)('chromebooks')
      .select('chromebook_id, cart_id')
      .order('chromebook_id')
      .then(({ data, error: err }: { data: InventoryItem[] | null; error: unknown }) => {
        if (err) toast.error('Não foi possível carregar o inventário.');
        setInventory(data || []);
      });
  }, [open]);

  useEffect(() => {
    if (open) {
      setConfirmDiscard(false);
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
      setSelectedArea(null);
      setDraftAreas(Object.fromEntries(FLOOR_IDS.map((id) => [
        id, Array.from(new Set(rooms.filter((r) => r.floor === id).map((r) => r.area).filter((area): area is string => Boolean(area)))),
      ])));
      setAreaOpen(false);
      setAreaName('');
      setNewOrder({});
      try {
        setPrincipalNames(JSON.parse(localStorage.getItem('zelote_space_names') || '{}') || {});
      } catch { setPrincipalNames({}); }
    }
  }, [open, rooms]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const roomsOnFloor = useMemo(
    () => draftRooms.filter((r) => r.floor === selectedFloor),
    [draftRooms, selectedFloor]
  );

  const areas = useMemo(() => Array.from(new Set([
    ...roomsOnFloor.map((r) => r.area).filter((area): area is string => Boolean(area)),
    ...(draftAreas[selectedFloor] || []),
  ])), [roomsOnFloor, draftAreas, selectedFloor]);
  const principalName = principalNames[selectedFloor]?.trim() || 'Principal';
  const roomsInArea = useMemo(() => roomsOnFloor.filter((r) => (r.area || null) === selectedArea), [roomsOnFloor, selectedArea]);

  const floorRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roomsInArea;
    return roomsInArea.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.equipments.some((eq) => eq.chromebookId.toLowerCase().includes(q))
    );
  }, [roomsInArea, search]);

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
      area: selectedArea,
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
        area: selectedArea,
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
    if (selectedFloor === floorId) { setSelectedFloor(remaining[0].id); setSelectedArea(null); }
    setPendingRemoveFloor(null);
  };

  const linked = new Map<string, string>(
    draftRooms.flatMap((r) => r.equipments.map((e) => [e.chromebookId.toUpperCase(), r.name] as [string, string]))
  );
  const emptyFloors = floors.filter((f) => !draftRooms.some((r) => r.floor === f.id));

  const selectFloor = (id: FloorId) => {
    setSelectedFloor(id);
    setSelectedArea(null);
    setAreaOpen(false);
    setAreaName('');
    setBatchOpen(false);
    setSearch('');
    setPendingRemoveFloor(null);
  };

  const handleCreateArea = () => {
    const name = areaName.trim();
    if (!name) return;
    if ([principalName, ...areas].some((a) => a.toLocaleLowerCase() === name.toLocaleLowerCase())) {
      toast.error('Já existe um espaço com esse nome neste andar.');
      return;
    }
    setDraftAreas((prev) => ({ ...prev, [selectedFloor]: [...(prev[selectedFloor] || []), name] }));
    // Já cria a primeira sala: um espaço sem salas não é salvo nem aparece no mapa
    setDraftRooms((prev) => [
      ...prev,
      { id: `room-${Date.now()}`, name: nextRoomName(), floor: selectedFloor, area: name, equipments: [] },
    ]);
    setSelectedArea(name);
    setSearch('');
    setAreaName('');
    setAreaOpen(false);
  };

  const order = newOrder[selectedFloor] || areaOrder?.[selectedFloor] || [];
  const rank = (area: string | null) => {
    const i = order.indexOf(area || '');
    return i === -1 ? order.length : i;
  };
  const sortedAreas = [null, ...areas].sort((a, b) => rank(a) - rank(b));

  const moveArea = (from: string, to: string) => {
    if (from === to) return;
    const list = sortedAreas.map((a) => a || '');
    const target = list.indexOf(to);
    list.splice(list.indexOf(from), 1);
    list.splice(target, 0, from);
    setNewOrder((prev) => ({ ...prev, [selectedFloor]: list }));
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      if (reordered) await onSave(draftRooms, newOrder);
      else await onSave(draftRooms);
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
      onClick={requestClose}
      className="fixed inset-0 z-50 bg-light-on-surface/50 dark:bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="struct-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="modal-animate-in w-full sm:max-w-4xl bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-t-2xl sm:rounded-2xl flex flex-col max-h-[88vh] sm:max-h-[90vh] overflow-hidden shadow-2xl"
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
              <p className="font-body text-xs leading-snug text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {floors.length} {floors.length === 1 ? 'andar' : 'andares'} · {draftRooms.length} {draftRooms.length === 1 ? 'sala' : 'salas'} · {draftRooms.filter((r) => !r.equipments.length).length} sem Chromebook
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Fechar janela"
            className="w-8 h-8 grid place-items-center rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant/70 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row sm:min-h-[420px]">
          <nav aria-label="Andares" className="shrink-0 sm:w-48 flex sm:flex-col gap-1 p-3 overflow-auto border-b sm:border-b-0 sm:border-r border-light-outline-variant dark:border-dark-outline-variant">
            {floors.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-current={selectedFloor === f.id}
                onClick={() => selectFloor(f.id)}
                className={cn(
                  'h-10 px-3 rounded-lg flex items-center justify-between gap-3 whitespace-nowrap font-label text-sm shrink-0',
                  selectedFloor === f.id
                    ? 'bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary font-semibold'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                )}
              >
                {f.name}
                <span className="tabular-nums text-xs">{draftRooms.filter((r) => r.floor === f.id).length}</span>
              </button>
            ))}
            {availableFloors.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setFloors(FLOORS.filter((x) => x.id === f.id || floors.some((u) => u.id === x.id)));
                  selectFloor(f.id);
                }}
                className="h-9 px-3 rounded-lg whitespace-nowrap text-left font-label text-xs shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary"
              >
                + {f.name}
              </button>
            ))}
          </nav>

          <div className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-5 space-y-4 bg-[#EEF3F9] dark:bg-dark-surface/60">
            {error && (
              <div role="alert" className="rounded-lg border border-light-error/30 bg-light-error-container/40 dark:bg-dark-error-container/40 px-3 py-2 text-sm text-light-on-error-container dark:text-dark-on-error-container">
                {error}
              </div>
            )}
            {emptyFloors.length > 0 && (
              <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Andares sem salas não são salvos: {emptyFloors.map((f) => f.name).join(', ')}.
              </p>
            )}
            {pendingRemoveFloor && (
              <div
                role="alertdialog"
                aria-label="Confirmar exclusão do andar"
                className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-light-error/30 dark:border-dark-error/40 bg-light-error-container/40 dark:bg-dark-error-container/40 px-3 py-2"
              >
                <span className="font-body text-[13px] text-light-on-error-container dark:text-dark-on-error-container">
                  Excluir o andar {FLOOR_NAMES[pendingRemoveFloor]} e suas{' '}
                  {draftRooms.filter((r) => r.floor === pendingRemoveFloor).length} salas?
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleRemoveFloor(pendingRemoveFloor)}
                    className="h-7 px-2.5 rounded-md bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error font-label text-xs font-semibold hover:opacity-95 transition-opacity"
                  >
                    Excluir
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingRemoveFloor(null)}
                    className="h-7 px-2.5 rounded-md border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-lowest dark:bg-dark-surface-container-high font-label text-xs font-medium text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
            <nav aria-label="Espaços do andar" className="flex flex-wrap items-center gap-1.5">
              {sortedAreas.map((area) => (
                <button key={area || '__principal'} type="button" aria-pressed={selectedArea === area}
                  onClick={() => { setSelectedArea(area); setSearch(''); setBatchOpen(false); }}
                  draggable={sortedAreas.length > 1}
                  title="Arraste (ou use as setas) para mudar a ordem no mapa"
                  onDragStart={(e) => { e.dataTransfer.setData('text/plain', area || ''); setDragArea(area || ''); }}
                  onDragOver={(e) => { if (dragArea !== null) e.preventDefault(); }}
                  onDrop={(e) => { e.preventDefault(); if (dragArea !== null) moveArea(dragArea, area || ''); setDragArea(null); }}
                  onDragEnd={() => setDragArea(null)}
                  onKeyDown={(e) => {
                    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
                    const target = sortedAreas[sortedAreas.indexOf(area) + step];
                    if (step && target !== undefined) { e.preventDefault(); moveArea(area || '', target || ''); }
                  }}
                  className={cn(SECONDARY_BTN, selectedArea === area && 'bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary')}>
                  {area || principalName} <span className="tabular-nums text-xs">{roomsOnFloor.filter((r) => (r.area || null) === area).length}</span>
                </button>
              ))}
              <button type="button" onClick={() => setAreaOpen(true)} className={SECONDARY_BTN}>+ Novo espaço</button>
            </nav>
            {areaOpen && (
              <div className="flex flex-wrap items-center gap-2">
                <input aria-label="Nome do espaço" value={areaName} onChange={(e) => setAreaName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleCreateArea(); }} placeholder="Nome do espaço" className={FIELD} />
                <button type="button" disabled={!areaName.trim()} onClick={handleCreateArea} className={SECONDARY_BTN}>Criar</button>
              </div>
            )}
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">Ao criar um espaço, a primeira sala dele é criada junto.</p>
            {/* 2. Salas do andar */}
            <section aria-labelledby="struct-rooms-label">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <div className="flex items-center gap-2 min-w-0">
                  <h3
                    id="struct-rooms-label"
                    className="font-headline text-[14px] font-semibold text-light-on-surface dark:text-dark-on-surface truncate"
                  >
                    Salas de {selectedArea || principalName} · {FLOOR_NAMES[selectedFloor]}
                  </h3>
                  <span className="h-5 inline-flex items-center px-2 rounded-md bg-light-surface-container/70 dark:bg-dark-surface-container/70 font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap">
                    {roomsInArea.length}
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
                        className="w-full sm:w-40 h-8 pl-8 pr-2.5 rounded-lg border border-transparent bg-light-surface-container/70 dark:bg-dark-surface-container/70 font-body text-[13px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/80 dark:placeholder:text-dark-on-surface-variant/70 focus:bg-light-surface-container-lowest dark:focus:bg-dark-surface focus:border-light-primary/60 dark:focus:border-dark-primary/60 focus:outline-none transition-colors"
                      />
                    </div>
                  )}
                  {floors.length > 1 && (
                    <button type="button" onClick={() => setPendingRemoveFloor(selectedFloor)} className={SECONDARY_BTN}>
                      Excluir andar
                    </button>
                  )}
                  <button type="button" onClick={() => setBatchOpen(true)} className={SECONDARY_BTN}>
                    Criar em lote
                  </button>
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
                      {search.trim() ? 'Nenhuma sala encontrada' : 'Nenhuma sala neste espaço'}
                    </p>
                    <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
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
                      className="inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-xs font-semibold hover:opacity-95 transition-opacity"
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
                  <div className={cn('hidden sm:grid gap-2 px-4 py-1.5 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-light-surface-container-low/50 dark:bg-dark-surface-container/40 font-label text-xs font-semibold uppercase tracking-wider text-light-on-surface-variant/90 dark:text-dark-on-surface-variant/90', areas.length > 0 ? 'grid-cols-[minmax(0,1fr)_minmax(130px,170px)_minmax(180px,240px)_36px]' : 'grid-cols-[minmax(0,1fr)_minmax(230px,300px)_36px]')}>
                    <span>Sala</span>
                    {areas.length > 0 && <span>Espaço</span>}
                    <span>Chromebook fixo</span>
                    <span className="text-right">Ações</span>
                  </div>
                  <div className="divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
                    {floorRooms.map((room) => (
                      <RoomRow
                        key={room.id}
                        room={room}
                        areas={areas}
                        principalName={principalName}
                        onMoveArea={(id, area) => setDraftRooms((prev) => prev.map((r) => r.id === id ? { ...r, area } : r))}
                        onRename={handleRenameRoom}
                        onDelete={handleDeleteRoom}
                        onAddEquipment={handleAddEquipment}
                        onUnlinkEquipment={handleUnlinkEquipment}
                        inventory={inventory}
                        linked={linked}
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
                      className="font-label text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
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
                      className="h-8 px-3 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-xs font-semibold hover:opacity-95 disabled:opacity-50 transition-opacity"
                    >
                      Criar salas
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBatchOpen(false);
                        setBatchText('');
                      }}
                      className="h-8 px-2.5 rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant/70 font-label text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors"
                    >
                      Fechar
                    </button>
                  </div>
                ) : null}
              </div>
            </section>
          </div>
        </div>

        {/* Footer */}
        <footer className="px-5 sm:px-6 py-3 border-t border-light-outline-variant/80 dark:border-dark-outline-variant bg-light-surface-container-low/70 dark:bg-dark-surface-container/70 flex flex-wrap items-center justify-end gap-2 shrink-0 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:pb-3">
          <span role="status" className="mr-auto text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {confirmDiscard ? 'Descartar as alterações não salvas?' : dirty ? 'Alterações não salvas' : ''}
          </span>
          {confirmDiscard && (
            <>
              <button type="button" onClick={() => setConfirmDiscard(false)} className={SECONDARY_BTN}>Continuar editando</button>
              <button type="button" onClick={onClose} className={cn(SECONDARY_BTN, 'text-light-error dark:text-dark-error')}>Descartar</button>
            </>
          )}
          <button
            type="button"
            onClick={requestClose}
            className="h-9 px-4 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-sm font-medium transition-colors"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="h-9 px-4 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-sm font-semibold shadow-xs hover:opacity-95 disabled:opacity-50 transition-opacity"
          >
            {saving ? 'Salvando...' : 'Salvar alterações'}
          </button>
        </footer>
      </div>
    </div>,
    document.body
  );
};