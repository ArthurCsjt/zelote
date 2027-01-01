import { useRoomClasses } from '@/lib/roomClasses';
import '@/lib/dotSpotlight';
import { RoomRoundModal } from './RoomRoundModal';
import '@/styles/zelote-map.css';
import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import { cn } from '@/lib/utils';
import { useCanvasViewport } from '@/hooks/useCanvasViewport';
import { useProfileRole } from '@/hooks/use-profile-role';
import type {
  BuildingRoom,
  FloorShape,
  FloorShapeKind,
  FloorTab,
  RoomGeometry,
} from '@/types/zelote-home';
import { StitchZoomToolbar } from './StitchZoomToolbar';
import { StructureEditorModal } from './StructureEditorModal';
import { RoomInspectorModal } from './RoomInspectorModal';
import {
  fetchBuildingData,
  saveBuildingPlan,
  saveRoomsStructure,
  saveAreaOrder,
} from '@/services/roomService';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

type RoomStatusFilter = 'all' | 'free' | 'use' | 'maint' | 'empty';

type PlanDragState =
  | { kind: 'space'; floorKey: Exclude<FloorTab, 'all'>; sx: number; sy: number; ow: number; oh: number }
  | { kind: 'room-pos'; roomId: string; sx: number; sy: number; ox: number; oy: number }
  | { kind: 'room-size'; roomId: string; sx: number; sy: number; ow: number; oh: number }
  | { kind: 'shape-pos'; shapeId: string; sx: number; sy: number; ox: number; oy: number }
  | { kind: 'shape-size'; shapeId: string; sx: number; sy: number; ow: number; oh: number }
  | null;

type PlanSnapshot = {
  shapes: FloorShape[];
  roomGeo: Record<string, RoomGeometry>;
  spaceGeo: Record<string, { w: number; h: number }>;
};

const clonePlanSnapshot = (plan: PlanSnapshot): PlanSnapshot => {
  const roomGeo: Record<string, RoomGeometry> = {};
  Object.entries(plan.roomGeo).forEach(([id, geo]) => {
    roomGeo[id] = { ...geo };
  });
  const spaceGeo: Record<string, { w: number; h: number }> = {};
  Object.entries(plan.spaceGeo).forEach(([key, geo]) => {
    spaceGeo[key] = { ...geo };
  });
  return {
    shapes: plan.shapes.map((shape) => ({ ...shape })),
    roomGeo,
    spaceGeo,
  };
};

const snap10 = (v: number) => Math.round(v / 10) * 10;

const FLOOR_TABS: { id: FloorTab; label: string }[] = [
  { id: 'all', label: 'Todos' },
  { id: '2Andar', label: '2º' },
  { id: '1Andar', label: '1º' },
  { id: 'Terreo', label: 'Térreo' },
  { id: 'Subsolo', label: 'Subsolo' },
];

const FLOOR_LABELS: Record<Exclude<FloorTab, 'all'>, string> = {
  '2Andar': '2º Andar',
  '1Andar': '1º Andar',
  Terreo: 'Térreo',
  Subsolo: 'Subsolo',
};

export const BuildingMapSection: React.FC = () => {
  const { isAdmin } = useProfileRole();
  const [floor, setFloor] = useState<FloorTab>('all');
  const [statusFilter, setStatusFilter] = useState<RoomStatusFilter>('all');
  const [search, setSearch] = useState('');
  const [planEdit, setPlanEdit] = useState(false);
  const [maquete, setMaquete] = useState(false);
  const [structOpen, setStructOpen] = useState(false);
  const [inspectedRoom, setInspectedRoom] = useState<BuildingRoom | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [localRooms, setLocalRooms] = useState<BuildingRoom[]>([]);
  const [roundRoom, setRoundRoom] = useState<BuildingRoom | null>(null);
  const roomClasses = useRoomClasses();
  // Salas que existiam quando o editor foi aberto: só essas podem ser excluídas por ele
  const knownIdsRef = useRef<string[]>([]);
  useEffect(() => {
    if (structOpen) knownIdsRef.current = localRooms.map((r) => r.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [structOpen]);
  const [targetFloor, setTargetFloor] = useState<Exclude<FloorTab, 'all'>>('2Andar');
  const [loadingBuilding, setLoadingBuilding] = useState(true);
  const [buildingError, setBuildingError] = useState<string | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planDirty, setPlanDirty] = useState(false);

  const [shapes, setShapes] = useState<FloorShape[]>([]);
  const [roomGeo, setRoomGeo] = useState<Record<string, RoomGeometry>>({});
  const [areaOrder, setAreaOrder] = useState<Partial<Record<Exclude<FloorTab, 'all'>, string[]>>>({});
  const [spaceGeo, setSpaceGeo] = useState<Record<string, { w: number; h: number }>>({});
  const [spaceNames, setSpaceNames] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem('zelote_space_names');
      return raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });
  const [editingSpaceName, setEditingSpaceName] = useState<string | null>(null);
  const [spaceNameDraft, setSpaceNameDraft] = useState('');

  const getSpaceLabel = useCallback(
    (floorKey: Exclude<FloorTab, 'all'>) => {
      const custom = spaceNames[floorKey]?.trim();
      return custom || `Ala ${FLOOR_LABELS[floorKey]}`;
    },
    [spaceNames]
  );

  const commitSpaceName = useCallback(
    (floorKey: string) => {
      const nextName = spaceNameDraft.trim();
      setSpaceNames((prev) => {
        const next = { ...prev };
        if (nextName) next[floorKey] = nextName;
        else delete next[floorKey];
        try {
          localStorage.setItem('zelote_space_names', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setEditingSpaceName(null);
    },
    [spaceNameDraft]
  );

  const planBaselineRef = useRef<PlanSnapshot | null>(null);
  const planRevisionRef = useRef(0);
  const planPointerIdRef = useRef<number | null>(null);
  const planDragRef = useRef<PlanDragState>(null);

  const markPlanDirty = useCallback(() => {
    planRevisionRef.current += 1;
    setPlanDirty(true);
  }, []);

  // silent: atualização em segundo plano, mantém a planta na tela
  const loadBuilding = useCallback(async (silent = false) => {
    if (!silent) setLoadingBuilding(true);
    setBuildingError(null);
    try {
      const data = await fetchBuildingData();
      const validIds = new Set(data.rooms.map((r) => r.id));
      const prunedGeo: Record<string, RoomGeometry> = {};
      Object.entries(data.plan.roomGeo).forEach(([roomId, geo]) => {
        if (validIds.has(roomId)) prunedGeo[roomId] = geo;
      });
      const loadedSpaceGeo = data.plan.spaceGeo as Record<string, { w: number; h: number }>;
      setLocalRooms(data.rooms);
      setShapes(data.plan.shapes);
      setRoomGeo(prunedGeo);
      setSpaceGeo(loadedSpaceGeo);
      setAreaOrder(data.plan.areaOrder || {});
      planBaselineRef.current = clonePlanSnapshot({
        shapes: data.plan.shapes,
        roomGeo: prunedGeo,
        spaceGeo: loadedSpaceGeo,
      });
      planRevisionRef.current = 0;
      setPlanDirty(false);
    } catch (err: any) {
      const message =
        err?.message || 'Não foi possível carregar as salas e a planta do banco de dados.';
      if (silent) return; // mantém o que já está na tela
      setBuildingError(message);
      setLocalRooms([]);
      toast.error('Falha ao carregar as salas fixas', { description: message });
    } finally {
      setLoadingBuilding(false);
    }
  }, []);

  useEffect(() => {
    void loadBuilding();
  }, [loadBuilding]);

  useEffect(() => {
    if (planEdit || planDirty) return;
    let timer: number | null = null;
    const scheduleReload = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        void loadBuilding(true);
      }, 450);
    };

    const channel = supabase
      .channel('building-map-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms' }, scheduleReload)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chromebooks' }, scheduleReload)
      .subscribe();

    return () => {
      if (timer !== null) window.clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [planEdit, planDirty, loadBuilding]);

  const persistPlan = useCallback(
    async (plan?: PlanSnapshot): Promise<boolean> => {
      if (savingPlan) return false;
      setSavingPlan(true);
      try {
        await saveBuildingPlan(
          plan ?? {
            shapes,
            roomGeo,
            spaceGeo,
          }
        );
        return true;
      } catch (err: any) {
        toast.error('Não foi possível salvar a planta no banco de dados.', {
          description: err?.message,
        });
        return false;
      } finally {
        setSavingPlan(false);
      }
    },
    [shapes, roomGeo, spaceGeo, savingPlan]
  );

  const handleSavePlan = useCallback(async () => {
    if (savingPlan) return;
    const revisionAtSave = planRevisionRef.current;
    const snapshot = clonePlanSnapshot({ shapes, roomGeo, spaceGeo });
    const ok = await persistPlan(snapshot);
    if (!ok) return;
    planBaselineRef.current = snapshot;
    if (planRevisionRef.current !== revisionAtSave) {
      toast.info('Versão salva. Ainda há alterações não salvas na planta.');
      return;
    }
    planRevisionRef.current = 0;
    setPlanDirty(false);
    setPlanEdit(false);
    toast.success('Planta salva no banco de dados.');
  }, [persistPlan, roomGeo, savingPlan, shapes, spaceGeo]);

  const handleCancelPlan = useCallback(() => {
    if (savingPlan) return;
    if (
      planDirty &&
      !window.confirm('Descartar as alterações não salvas da planta?')
    ) {
      return;
    }
    const baseline = planBaselineRef.current;
    if (baseline) {
      const restored = clonePlanSnapshot(baseline);
      setShapes(restored.shapes);
      setRoomGeo(restored.roomGeo);
      setSpaceGeo(restored.spaceGeo);
    }
    planDragRef.current = null;
    planPointerIdRef.current = null;
    planRevisionRef.current = 0;
    setPlanDirty(false);
    setPlanEdit(false);
  }, [planDirty, savingPlan]);

  useEffect(() => {
    if (!planEdit || !planDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [planEdit, planDirty]);

  // Modais de forma
  const [addShapeFloor, setAddShapeFloor] = useState<Exclude<FloorTab, 'all'> | null>(null);
  const [newShapeLabel, setNewShapeLabel] = useState('Mesa / Bancada');
  const [newShapeKind, setNewShapeKind] = useState<FloorShapeKind>('rect');
  const [renameShape, setRenameShape] = useState<{ id: string; label: string } | null>(null);

  const {
    viewportRef,
    zoom,
    minZoom,
    maxZoom,
    setZoom,
    pan,
    tool,
    setTool,
    isPanning,
    zoomIn,
    zoomOut,
    resetView,
    canvasHandlers,
    setPan,
  } = useCanvasViewport({ minZoom: 0.25, touchPan: true });

  const startPlanDrag = (
    e: React.PointerEvent<HTMLElement>,
    nextDrag: Exclude<PlanDragState, null>
  ) => {
    if (savingPlan) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    planDragRef.current = nextDrag;
    planPointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if pointer capture is not available
    }
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const pd = planDragRef.current;
      if (!pd) return;
      if (planPointerIdRef.current !== null && e.pointerId !== planPointerIdRef.current) {
        return;
      }
      const dx = (e.clientX - pd.sx) / zoom;
      const dy = (e.clientY - pd.sy) / zoom;
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;

      markPlanDirty();

      if (pd.kind === 'space') {
        setSpaceGeo((prev) => ({
          ...prev,
          [pd.floorKey]: {
            w: Math.min(960, Math.max(260, snap10(pd.ow + dx))),
            h: Math.min(720, Math.max(180, snap10(pd.oh + dy))),
          },
        }));
      } else if (pd.kind === 'room-pos') {
        setRoomGeo((prev) => ({
          ...prev,
          [pd.roomId]: {
            ...(prev[pd.roomId] || { w: 164, h: 104 }),
            x: Math.max(0, snap10(pd.ox + dx)),
            y: Math.max(0, snap10(pd.oy + dy)),
          },
        }));
      } else if (pd.kind === 'room-size') {
        setRoomGeo((prev) => ({
          ...prev,
          [pd.roomId]: {
            ...(prev[pd.roomId] || { x: 10, y: 10 }),
            w: Math.min(360, Math.max(140, snap10(pd.ow + dx))),
            h: Math.min(280, Math.max(96, snap10(pd.oh + dy))),
          },
        }));
      } else if (pd.kind === 'shape-pos') {
        setShapes((prev) =>
          prev.map((sh) =>
            sh.id === pd.shapeId
              ? { ...sh, x: Math.max(0, snap10(pd.ox + dx)), y: Math.max(0, snap10(pd.oy + dy)) }
              : sh
          )
        );
      } else if (pd.kind === 'shape-size') {
        setShapes((prev) =>
          prev.map((sh) =>
            sh.id === pd.shapeId
              ? {
                  ...sh,
                  w: Math.min(600, Math.max(80, snap10(pd.ow + dx))),
                  h: Math.min(400, Math.max(40, snap10(pd.oh + dy))),
                }
              : sh
          )
        );
      }
    };

    const onUp = (e: PointerEvent) => {
      if (!planDragRef.current) return;
      if (planPointerIdRef.current !== null && e.pointerId !== planPointerIdRef.current) {
        return;
      }
      planDragRef.current = null;
      planPointerIdRef.current = null;
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [zoom, markPlanDirty]);

  const summary = useMemo(() => {
    let inRoom = 0;
    let outRoom = 0;
    let maint = 0;
    let emptyRooms = 0;
    localRooms.forEach((r) => {
      if (r.equipments.length === 0) emptyRooms += 1;
      r.equipments.forEach((eq) => {
        if (eq.status === 'free') inRoom += 1;
        else if (eq.status === 'maint') maint += 1;
        else outRoom += 1;
      });
    });
    return { inRoom, outRoom, maint, emptyRooms };
  }, [localRooms]);

  const planRooms = useMemo(() => {
    return localRooms.filter((room) => {
      if (floor !== 'all' && room.floor !== floor) return false;
      if (statusFilter === 'free' && !room.equipments.some((e) => e.status === 'free')) return false;
      if (statusFilter === 'use' && !room.equipments.some((e) => e.status === 'use' || e.status === 'warn' || e.status === 'crit')) return false;
      if (statusFilter === 'maint' && !room.equipments.some((e) => e.status === 'maint')) return false;
      if (statusFilter === 'empty' && room.equipments.length > 0) return false;
      return true;
    });
  }, [localRooms, floor, statusFilter]);

  const matchIds = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [] as string[];
    return planRooms
      .filter(
        (room) =>
          room.name.toLowerCase().includes(q) ||
          room.equipments.some((eq) => eq.chromebookId.toLowerCase().includes(q))
      )
      .map((room) => room.id);
  }, [planRooms, search]);

  const filteredRooms = useMemo(
    () => (search.trim() ? planRooms.filter((room) => matchIds.includes(room.id)) : planRooms),
    [planRooms, matchIds, search]
  );

  const openRoom = inspectedRoom ? localRooms.find((r) => r.id === inspectedRoom.id) ?? null : null;

  // Desliza a planta até a primeira sala encontrada
  const firstMatch = matchIds[0];
  useEffect(() => {
    if (!firstMatch) return;
    const timer = window.setTimeout(() => {
      const view = viewportRef.current;
      const el = view?.querySelector<HTMLElement>(`[data-room-id="${firstMatch}"]`);
      if (!view || !el) return;
      const v = view.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      if (!v.width) return;
      setPan((p) => ({
        x: p.x + (v.left + v.width / 2) - (r.left + r.width / 2),
        y: p.y + (v.top + v.height / 2) - (r.top + r.height / 2),
      }));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [firstMatch, setPan, viewportRef]);

  const groupedByFloor = useMemo(() => {
    const map = new Map<Exclude<FloorTab, 'all'>, BuildingRoom[]>();
    planRooms.forEach((room) => {
      const list = map.get(room.floor) || [];
      list.push(room);
      map.set(room.floor, list);
    });
    // Também exibe andares que tenham formas da planta, mesmo sem salas ainda
    {
      shapes.forEach((sh) => {
        if (floor !== 'all' && sh.floor !== floor) return;
        if (!map.has(sh.floor)) {
          map.set(sh.floor, []);
        }
      });
    }
    return Array.from(map.entries());
  }, [planRooms, shapes, floor]);

  useEffect(() => {
    if (groupedByFloor.length === 0) return;
    const exists = groupedByFloor.some(([fk]) => fk === targetFloor);
    if (!exists) {
      setTargetFloor(groupedByFloor[0][0]);
    }
  }, [groupedByFloor, targetFloor]);

  const handleAddShape = (
    label: string,
    kind: FloorShapeKind,
    w = 160,
    h = 72,
    floorOverride?: Exclude<FloorTab, 'all'>
  ) => {
    const fKey = floorOverride || targetFloor;
    setShapes((prev) => [
      ...prev,
      {
        id: `sh-${Date.now()}`,
        floor: fKey,
        label,
        kind,
        x: 20 + (prev.length % 4) * 20,
        y: 20 + (prev.length % 4) * 20,
        w,
        h,
      },
    ]);
    if (floor !== 'all' && floor !== fKey) {
      setFloor(fKey);
    }
    markPlanDirty();
    toast.info(`"${label}" adicionado em ${FLOOR_LABELS[fKey]}. Salve a planta para confirmar.`);
  };

  const handleCycleShapeKind = (shapeId: string) => {
    const order: FloorShapeKind[] = ['rect', 'zone', 'accent'];
    setShapes((prev) =>
      prev.map((sh) =>
        sh.id === shapeId
          ? { ...sh, kind: order[(order.indexOf(sh.kind) + 1) % order.length] }
          : sh
      )
    );
    markPlanDirty();
  };

  const handleDuplicateShape = (shapeId: string) => {
    setShapes((prev) => {
      const sh = prev.find((x) => x.id === shapeId);
      if (!sh) return prev;
      return [...prev, { ...sh, id: `sh-${Date.now()}`, x: sh.x + 20, y: sh.y + 20 }];
    });
    markPlanDirty();
  };

  const handleOrganizeRooms = () => {
    const next: Record<string, RoomGeometry> = { ...roomGeo };
    const floorRooms = localRooms.filter((r) => r.floor === targetFloor);
    const spW = spaceGeo[targetFloor]?.w || 580;
    const cols = Math.max(1, Math.floor((spW - 20) / 180));
    floorRooms.forEach((r, idx) => {
      next[r.id] = {
        x: 10 + (idx % cols) * 180,
        y: 10 + Math.floor(idx / cols) * 124,
        w: 164,
        h: 112,
      };
    });
    setRoomGeo(next);
    markPlanDirty();
    toast.info(`Salas de ${FLOOR_LABELS[targetFloor]} alinhadas em grade. Salve a planta para confirmar.`);
  };

  // Reduz a planta até a largura caber na tela
  const fitPlan = () => {
    resetView();
    const view = viewportRef.current;
    const stage = view?.querySelector<HTMLElement>('#map-stage');
    if (view && stage?.scrollWidth) {
      setZoom(Math.max(window.innerWidth < 640 ? 0.5 : minZoom, Math.min(1, view.clientWidth / stage.scrollWidth)));
    }
  };

  const fitRef = useRef(fitPlan);
  fitRef.current = fitPlan;
  useEffect(() => {
    const view = viewportRef.current;
    if (loadingBuilding || !view || typeof ResizeObserver === 'undefined') return;
    let width = 0;
    const observer = new ResizeObserver(() => {
      const next = view.clientWidth;
      if (next && next !== width && window.innerWidth < 640) fitRef.current();
      width = next;
    });
    observer.observe(view);
    return () => observer.disconnect();
  }, [floor, loadingBuilding, viewportRef]);

  const startPlanEdit = () => {
                if (!isAdmin) {
                  toast.error('Apenas administradores podem editar a planta.');
                  return;
                }
                if (savingPlan) return;
                if (planEdit) {
                  toast.info('Use "Salvar" ou "Cancelar" para concluir a edição da planta.');
                  return;
                }
                planBaselineRef.current = clonePlanSnapshot({ shapes, roomGeo, spaceGeo });
                planRevisionRef.current = 0;
                setPlanDirty(false);
                setMaquete(false);
                setPlanEdit(true);
                toast.info('Planta virtual ativa: arraste salas e formas livremente ou redimensione pelas bordas.');
              };
  const openStructure = () => {
                if (planEdit) {
                  toast.info('Salve ou cancele a edição da planta antes de editar a estrutura.');
                  return;
                }
                if (!isAdmin) {
                  toast.error('Apenas administradores podem editar a estrutura de salas.');
                  return;
                }
                setStructOpen(true);
              };
  const toggleMaquete = () => {
              setPlanEdit(false);
              setMaquete((m) => !m);
              window.setTimeout(fitPlan, 750);
            };

  // Celular: uma barra fina; busca e filtros abrem num painel
  const [mobilePanel, setMobilePanel] = useState(false);
  const filtering = Boolean(search.trim()) || floor !== 'all' || statusFilter !== 'all';
  const barButton = (active: boolean) =>
    cn(
      'h-9 min-w-9 px-2 inline-flex items-center justify-center gap-1.5 rounded-full text-[12px] font-semibold transition-all duration-200 active:scale-95',
      active
        ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary px-3'
        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
    );
  const chip = (active: boolean) =>
    cn(
      'h-8 shrink-0 px-3 rounded-full text-[12px] font-medium border transition-colors',
      active
        ? 'border-light-primary bg-light-primary/10 text-light-primary dark:border-dark-primary dark:text-dark-primary'
        : 'border-light-outline-variant/70 dark:border-dark-outline-variant/70'
    );
  const icon = (name: string) => (
    <span className="material-symbols-outlined text-[19px]" aria-hidden="true">{name}</span>
  );

  return (
    <section
      id="building-map"
      aria-labelledby="map-title"
      className={cn(
        'bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/80 dark:border-dark-outline-variant/80 rounded-2xl shadow-sm overflow-hidden flex flex-col transition-shadow duration-200',
        fullscreen && 'fixed inset-0 z-[60] rounded-none border-0 shadow-2xl'
      )}
    >
      <div className="sm:hidden px-3 py-2 space-y-2">
        <div role="toolbar" aria-label="Ferramentas da planta" className="flex items-center justify-between gap-1 p-1 rounded-full bg-light-surface-container/70 dark:bg-dark-surface-container/70">
          <div className="flex items-center gap-1">
            <button type="button" aria-pressed={maquete} onClick={toggleMaquete} className={barButton(maquete)}>
              {icon('view_in_ar')}
              <span>Maquete</span>
            </button>
            <button type="button" aria-pressed={planEdit} disabled={savingPlan} onClick={startPlanEdit} className={barButton(planEdit)}>
              {icon('architecture')}
              <span>Editar</span>
            </button>
          </div>
          <div className="flex items-center">
            <button type="button" aria-label="Buscar e filtrar" aria-expanded={mobilePanel} onClick={() => setMobilePanel((v) => !v)} className={cn(barButton(mobilePanel), 'relative')}>
              {icon(mobilePanel ? 'close' : 'search')}
              {filtering && !mobilePanel && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-light-primary dark:bg-dark-primary" />}
            </button>
            <button type="button" aria-label="Editar estrutura" onClick={openStructure} className={barButton(false)}>
              {icon('settings')}
            </button>
          </div>
        </div>

        {mobilePanel && (
          <div className="space-y-2 animate-in fade-in slide-in-from-top-2 duration-200">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Sala ou CHR…"
              aria-label="Buscar sala ou Chromebook"
              className="w-full h-10 px-4 rounded-full border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-transparent text-base"
            />
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {FLOOR_TABS.filter((t) => t.id === 'all' || localRooms.some((r) => r.floor === t.id)).map((t) => (
                <button key={t.id} type="button" aria-pressed={floor === t.id} onClick={() => setFloor(t.id)} className={chip(floor === t.id)}>
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  ['free', summary.inRoom, 'na sala'],
                  ['use', summary.outRoom, 'fora'],
                  ['maint', summary.maint, 'manutenção'],
                  ['empty', summary.emptyRooms, 'sem fixo'],
                ] as const
              )
                .filter(([key, count]) => count > 0 || statusFilter === key)
                .map(([key, count, label]) => (
                  <button key={key} type="button" aria-pressed={statusFilter === key} onClick={() => setStatusFilter(statusFilter === key ? 'all' : key)} className={chip(statusFilter === key)}>
                    {count} {label}
                  </button>
                ))}
            </div>
          </div>
        )}
      </div>

      {/* Header */}
      <div className="px-4 sm:px-5 py-3 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-low/25 dark:bg-dark-surface-container/20 flex flex-col gap-2.5 max-sm:hidden">
        {/* Linha 1: título + indicadores à esquerda, ações de edição discretas à direita */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 max-sm:contents">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0 max-sm:contents">
            <h2
              id="map-title"
              className="font-headline text-[17px] sm:text-[18px] font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface whitespace-nowrap max-sm:order-1 max-sm:basis-full max-sm:!text-[15px]"
            >
              Chromebooks fixos nas salas
            </h2>

            <div
              id="map-summary"
              role="group"
              aria-label="Filtrar salas por situação"
              className="flex flex-wrap items-center gap-1.5 max-sm:order-5 max-sm:w-full max-sm:flex-nowrap max-sm:justify-between max-sm:gap-1 max-sm:overflow-x-auto max-sm:no-scrollbar max-sm:[&>button]:h-6 max-sm:[&>button]:shrink-0 max-sm:[&>button]:gap-1 max-sm:[&>button]:px-1.5 max-sm:[&>button]:border-transparent max-sm:[&>button]:bg-transparent max-sm:[&>button]:text-[11px]"
            >
              {(
                [
                  {
                    key: 'free' as const,
                    count: summary.inRoom,
                    label: 'na sala',
                    dot: 'bg-success',
                    active: 'bg-success-container text-on-success-container border-success/40 shadow-xs',
                  },
                  {
                    key: 'use' as const,
                    count: summary.outRoom,
                    label: 'fora da sala',
                    dot: 'bg-warning',
                    active: 'bg-warning-container text-on-warning-container border-warning/40 shadow-xs',
                  },
                  {
                    key: 'maint' as const,
                    count: summary.maint,
                    label: 'manutenção',
                    dot: 'bg-light-error dark:bg-dark-error',
                    active: 'bg-light-error-container text-light-on-error-container border-light-error/40 dark:bg-dark-error-container dark:text-dark-on-error-container dark:border-dark-error/40 shadow-xs',
                  },
                  {
                    key: 'empty' as const,
                    count: summary.emptyRooms,
                    label: 'sem fixo',
                    dot: 'bg-light-outline',
                    active: 'bg-light-surface-container text-light-on-surface border-light-outline/50 dark:bg-dark-surface-container-high dark:text-dark-on-surface shadow-xs',
                  },
                ]
              ).map((item) => {
                const active = statusFilter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(active ? 'all' : item.key)}
                    className={cn(
                      'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full border font-label text-[11.5px] font-medium transition-colors',
                      active
                        ? item.active
                        : 'border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container-lowest/80 dark:bg-dark-surface-container/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-outline-variant dark:hover:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    )}
                  >
                    <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', item.dot)} aria-hidden="true" />
                    <span className="tabular-nums font-semibold">{item.count}</span>
                    <span className="font-normal opacity-80">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            aria-pressed={maquete}
            onClick={toggleMaquete}
            className={cn(
              'max-sm:flex-1 max-sm:justify-center',
              'inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border font-label text-[12px] font-medium shrink-0 transition-colors max-sm:order-2 max-sm:h-10',
              maquete
                ? 'border-light-primary dark:border-dark-primary bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                : 'border-light-outline-variant/70 dark:border-dark-outline-variant/70'
            )}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">view_in_ar</span>
            Maquete
          </button>

          <div className="inline-flex items-center rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-lowest dark:bg-dark-surface-container overflow-hidden shrink-0 max-sm:order-2 max-sm:flex-[1.4] max-sm:[&>button]:h-10 max-sm:[&>button]:min-w-11 max-sm:[&>button]:justify-center">
            <button
              id="btn-map-plan"
              type="button"
              aria-pressed={planEdit}
              disabled={savingPlan}
              onClick={startPlanEdit}
              className={cn(
                'max-sm:flex-1',
                'inline-flex items-center gap-1.5 h-8 px-2.5 font-label text-[12px] font-medium transition-colors disabled:opacity-50 border-r border-light-outline-variant/60 dark:border-dark-outline-variant/60',
                planEdit
                  ? 'bg-light-primary/10 text-light-primary dark:text-dark-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface'
              )}
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">architecture</span>
              {planEdit ? 'Editando planta' : 'Editar planta'}
            </button>

            <button
              id="btn-map-menu"
              type="button"
              aria-disabled={planEdit}
              title={planEdit ? 'Salve ou cancele a edição da planta antes de editar a estrutura.' : undefined}
              onClick={openStructure}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 font-label text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors aria-disabled:opacity-50 aria-disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">edit</span>
              <span className="max-sm:sr-only">Editar estrutura</span>
            </button>
          </div>
        </div>

        {/* Linha 2: busca à esquerda, filtro de andar à direita */}
        <div className="flex flex-wrap items-center justify-between gap-2 max-sm:contents">
          <div className="relative flex-1 min-w-0 max-sm:order-3 sm:min-w-[180px] sm:max-w-[280px]">
            <span
              className="material-symbols-outlined text-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            >
              search
            </span>
            <input
              id="map-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar sala ou CHR..."
              aria-label="Filtrar sala ou Chromebook fixo"
              className="w-full h-8 max-sm:h-9 max-sm:!text-base pl-8 pr-3 rounded-lg border border-transparent bg-light-surface-container/70 dark:bg-dark-surface-container/70 font-body text-[12px] text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/80 dark:placeholder:text-dark-on-surface-variant/70 focus:bg-light-surface-container-lowest dark:focus:bg-dark-surface focus:border-light-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/40 transition-colors"
            />
          </div>

          <div
            id="map-floor-tabs"
            role="tablist"
            aria-label="Filtrar por andar"
            className="inline-flex max-sm:order-4 max-w-full w-auto items-center gap-0.5 p-0.5 rounded-lg bg-light-surface-container/70 dark:bg-dark-surface-container/70 overflow-x-auto no-scrollbar"
          >
            {FLOOR_TABS.filter((t) => t.id === 'all' || localRooms.some((r) => r.floor === t.id)).map((tab) => {
              const active = floor === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFloor(tab.id)}
                  className={cn(
                    'h-7 max-sm:h-8 flex-1 sm:flex-initial px-1.5 sm:px-2.5 rounded-md font-label text-[12px] transition-colors whitespace-nowrap',
                    active
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface font-semibold shadow-xs'
                      : 'text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80 hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Contextual Virtual Floor Plan Toolbar */}
      {planEdit && (
        // Flutua sobre o mapa: a altura zero não empurra a planta para baixo
        <div className="relative h-0 z-30">
          <div
            id="map-plan-bar"
            className="absolute top-2 left-1/2 -translate-x-1/2 flex items-center gap-1 p-1 rounded-full whitespace-nowrap bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-high/95 backdrop-blur-md border border-light-outline-variant/80 dark:border-dark-outline-variant shadow-lg animate-in fade-in slide-in-from-top-2 duration-200"
          >
            {planDirty && (
              <span role="status" className="inline-flex items-center gap-1.5 px-2 font-label text-[11.5px] font-medium">
                <span className="w-2 h-2 rounded-full bg-warning" aria-hidden="true" />
                <span className="max-sm:sr-only">Alterações não salvas</span>
              </span>
            )}
            <button
              id="btn-plan-cancel"
              type="button"
              disabled={savingPlan}
              onClick={handleCancelPlan}
              className="inline-flex items-center gap-1 h-8 px-3 rounded-full font-label text-[12px] font-medium hover:bg-light-surface-container dark:hover:bg-dark-surface-container disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">close</span>
              Cancelar
            </button>
            <button
              id="btn-plan-save"
              type="button"
              disabled={savingPlan || !planDirty}
              onClick={() => void handleSavePlan()}
              className="inline-flex items-center gap-1 h-8 px-3.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[12px] font-semibold active:scale-[0.98] disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">check</span>
              {savingPlan ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </div>
      )}

      {/* Spatial dot-grid canvas */}

      <div
        ref={viewportRef}
        id="map-viewport"
        {...canvasHandlers}
        style={{ touchAction: tool === 'pan' ? 'none' : 'pan-y' }}
        className={cn(
          'relative flex-1 stitch-dot-canvas min-h-[240px] sm:min-h-[380px] select-none',
          !fullscreen && 'max-sm:!h-[max(300px,calc(100dvh-300px))] max-sm:!min-h-0 max-sm:touch-none',
          fullscreen ? 'overflow-auto' : 'overflow-hidden',
          tool === 'pan' ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
        )}
      >
        <div className="max-sm:hidden pointer-events-none absolute top-3 left-3.5 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-light-surface-container-lowest/85 dark:bg-dark-surface-container-low/85 backdrop-blur-sm border border-light-outline-variant/70 dark:border-dark-outline-variant/70 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-[calc(100%-28px)]">
          <span className="material-symbols-outlined text-[14px] shrink-0" aria-hidden="true">open_with</span>
          <span className="sm:hidden">Pinça para zoom · Mover: use a barra</span>
          <span className="hidden sm:inline">Arraste para mover · Ctrl + Scroll para zoom</span>
        </div>

        <div
          id="map-stage"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'top left',
          }}
          className="p-4 pt-10 pb-12 sm:p-6 sm:pt-12 sm:pb-16 transition-transform duration-150 ease-out origin-top-left"
        >
          <div id="building-floors" data-maquete={maquete ? 'true' : undefined} className="flex flex-wrap gap-x-8 gap-y-5 items-start">
            {loadingBuilding ? (
              <div className="w-full py-12 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Carregando salas e planta...
              </div>
            ) : buildingError ? (
              <div
                role="alert"
                className="w-full py-10 px-4 text-center rounded-lg border border-dashed border-light-error/50 flex flex-col items-center gap-2"
              >
                <span className="material-symbols-outlined text-[24px] text-light-error" aria-hidden="true">
                  error
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Não foi possível carregar as salas fixas.
                </span>
                <span className="font-body text-[12px] text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80">
                  {buildingError}
                </span>
                <button
                  type="button"
                  onClick={() => void loadBuilding()}
                  className="h-7 px-3 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm hover:border-light-primary"
                >
                  Tentar novamente
                </button>
              </div>
            ) : groupedByFloor.length === 0 ? (
              <div className="w-full py-12 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {localRooms.length === 0
                  ? 'Nenhuma sala cadastrada no banco de dados. Use "Editar estrutura" para cadastrar as salas.'
                  : 'Nenhuma sala encontrada para este filtro.'}
              </div>
            ) : (
              groupedByFloor.map(([floorKey, allFloorRooms]) => {
                const areas = Array.from(new Set(allFloorRooms.map((room) => room.area || null)));
                if (shapes.some((sh) => sh.floor === floorKey) && !areas.includes(null)) areas.unshift(null);
                const order = areaOrder[floorKey] || [];
                const rank = (a: string | null) => (order.indexOf(a || '') + 1) || order.length + 1;
                areas.sort((a, b) => rank(a) - rank(b) || (a === null ? -1 : b === null ? 1 : a.localeCompare(b, 'pt-BR')));
                return (
                <div key={floorKey} className="flex flex-col gap-3">
                {areas.map((area, areaIndex) => {
                const floorRooms = allFloorRooms.filter((room) => (room.area || null) === area);
                const namedArea = area !== null;
                const spaceKey = (namedArea ? `${floorKey}::${area}` : floorKey) as typeof floorKey;
                const floorShapes = areaIndex === 0 ? shapes.filter((sh) => sh.floor === floorKey) : [];
                const cols = Math.min(3, Math.max(1, floorRooms.length));
                const defaultW = Math.max(380, cols * 185 + 24);
                const defaultH = Math.max(240, Math.ceil(floorRooms.length / 3) * 130 + 60);
                const bounds = floorRooms.reduce((size, room, idx) => {
                  const geo = roomGeo[room.id] || { x: 10 + (idx % 3) * 180, y: 10 + Math.floor(idx / 3) * 124, w: 164, h: 112 };
                  return { w: Math.max(size.w, geo.x + geo.w + 28), h: Math.max(size.h, geo.y + geo.h + 84) };
                }, { w: defaultW, h: defaultH });
                const spW = spaceGeo[spaceKey]?.w || (namedArea ? bounds.w : defaultW);
                const spH = spaceGeo[spaceKey]?.h || (namedArea ? bounds.h : defaultH);

                return (
                  <div key={JSON.stringify([floorKey, area])} className="space-y-2.5">
                    {areaIndex === 0 && (
                    <div className="zl-floor-title flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-light-primary dark:bg-dark-primary" />
                      <span className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface">
                        {FLOOR_LABELS[floorKey]}
                      </span>
                    </div>
                    )}

                    <div
                      data-space-box={namedArea ? `${floorKey}:${area}` : floorKey}
                      style={{ width: `${spW}px`, minHeight: `${spH}px` }}
                      className={cn(
                        'relative flex flex-col bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/95 border rounded-md shadow-xs p-3.5 transition-shadow',
                        planEdit
                          ? 'border-light-primary/60 ring-1 ring-light-primary/15'
                          : 'border-light-outline-variant dark:border-dark-outline-variant'
                      )}
                    >
                      {/* Cabeçalho da caixa do espaço */}
                      <div className="flex items-center justify-between gap-2 pb-2 mb-2.5 border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                        <div className="zl-space-name flex items-center gap-2 min-w-0">
                          {namedArea ? (
                            <span className="font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface truncate">{area}</span>
                          ) : editingSpaceName === floorKey ? (
                            <input
                              type="text"
                              autoFocus
                              value={spaceNameDraft}
                              onChange={(e) => setSpaceNameDraft(e.target.value)}
                              onBlur={() => commitSpaceName(floorKey)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') commitSpaceName(floorKey);
                                if (e.key === 'Escape') setEditingSpaceName(null);
                              }}
                              placeholder={`Ala ${FLOOR_LABELS[floorKey]}`}
                              className="h-7 px-2 rounded-md border border-light-primary/60 bg-light-surface-container-lowest dark:bg-dark-surface font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary/20 min-w-[140px]"
                            />
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                if (!isAdmin) return;
                                setSpaceNameDraft(spaceNames[floorKey] || `Ala ${FLOOR_LABELS[floorKey]}`);
                                setEditingSpaceName(floorKey);
                              }}
                              title={isAdmin ? 'Clique para renomear este espaço' : undefined}
                              className={cn(
                                'group/name inline-flex items-center gap-1.5 font-headline text-title-sm text-light-on-surface dark:text-dark-on-surface truncate',
                                isAdmin && 'hover:text-light-primary dark:hover:text-dark-primary cursor-pointer'
                              )}
                            >
                              <span className="truncate">{getSpaceLabel(floorKey)}</span>
                              {isAdmin && (
                                <span
                                  className="material-symbols-outlined text-[14px] opacity-0 group-hover/name:opacity-70 transition-opacity shrink-0"
                                  aria-hidden="true"
                                >
                                  edit
                                </span>
                              )}
                            </button>
                          )}
                          {planEdit && (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-xs bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              {spW}×{spH}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {planEdit && areaIndex === 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setNewShapeLabel('Mesa / Bancada');
                                setNewShapeKind('rect');
                                setAddShapeFloor(floorKey);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-xs bg-light-primary/10 text-light-primary dark:text-dark-primary font-label text-[11px] hover:bg-light-primary/20"
                            >
                              <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                                crop_square
                              </span>
                              + Forma
                            </button>
                          )}
                          <span className="font-mono text-mono-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {floorRooms.length} {floorRooms.length === 1 ? 'sala' : 'salas'}
                          </span>
                        </div>
                      </div>

                      {/* Área interna com grade 20x20 */}
                      <div
                        className={cn(
                          'relative flex-1 min-h-[150px]',
                          planEdit &&
                            'bg-[linear-gradient(to_right,rgba(148,163,184,0.14)_1px,transparent_1px),linear-gradient(to_bottom,rgba(148,163,184,0.14)_1px,transparent_1px)] bg-[size:20px_20px] rounded-sm'
                        )}
                      >
                        {/* Formas da planta */}
                        {floorShapes.map((sh) => {
                          const shCls =
                            sh.kind === 'zone'
                              ? 'border-dashed border-light-primary/45 bg-light-primary/5 text-light-primary dark:text-dark-primary'
                              : sh.kind === 'accent'
                                ? 'border-light-primary/50 bg-light-primary/10 text-light-primary dark:text-dark-primary'
                                : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container/75 dark:bg-dark-surface-container-high/75 text-light-on-surface-variant dark:text-dark-on-surface-variant';
                          return (
                            <div
                              key={sh.id}
                              data-no-pan="true"
                              onPointerDown={(e) => {
                                if (!planEdit) return;
                                if ((e.target as HTMLElement).closest('button')) return;
                                startPlanDrag(e, {
                                  kind: 'shape-pos',
                                  shapeId: sh.id,
                                  sx: e.clientX,
                                  sy: e.clientY,
                                  ox: sh.x,
                                  oy: sh.y,
                                });
                              }}
                              style={{ left: sh.x, top: sh.y, width: sh.w, height: sh.h }}
                              className={cn(
                                'absolute rounded-sm border p-2 flex flex-col justify-between select-none',
                                shCls,
                                planEdit
                                  ? 'cursor-move touch-none hover:border-light-primary ring-1 ring-light-primary/15 z-20'
                                  : 'z-0 pointer-events-none'
                              )}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="font-label text-[11px] truncate">{sh.label}</span>
                                {planEdit && (
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    <button
                                      type="button"
                                      title="Alterar estilo"
                                      onClick={() => handleCycleShapeKind(sh.id)}
                                      className="w-5 h-5 grid place-items-center rounded-xs hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest text-light-on-surface-variant"
                                    >
                                      <span className="material-symbols-outlined text-[12px]" aria-hidden="true">palette</span>
                                    </button>
                                    <button
                                      type="button"
                                      title="Duplicar forma"
                                      onClick={() => handleDuplicateShape(sh.id)}
                                      className="w-5 h-5 grid place-items-center rounded-xs hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest text-light-on-surface-variant"
                                    >
                                      <span className="material-symbols-outlined text-[12px]" aria-hidden="true">content_copy</span>
                                    </button>
                                    <button
                                      type="button"
                                      title="Renomear forma"
                                      onClick={() => setRenameShape({ id: sh.id, label: sh.label })}
                                      className="w-5 h-5 grid place-items-center rounded-xs hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest text-light-on-surface-variant"
                                    >
                                      <span className="material-symbols-outlined text-[12px]" aria-hidden="true">edit</span>
                                    </button>
                                    <button
                                      type="button"
                                      title="Remover forma"
                                      disabled={savingPlan}
                                      onClick={() => {
                                        setShapes((prev) => prev.filter((s) => s.id !== sh.id));
                                        markPlanDirty();
                                      }}
                                      className="w-5 h-5 grid place-items-center rounded-xs hover:bg-light-error-container text-light-error disabled:opacity-50"
                                    >
                                      <span className="material-symbols-outlined text-[12px]" aria-hidden="true">close</span>
                                    </button>
                                  </div>
                                )}
                              </div>
                              {planEdit && (
                                <>
                                  <span className="font-mono text-[10px] opacity-70 tabular-nums">
                                    {sh.w}×{sh.h}
                                  </span>
                                  <span
                                    title="Redimensionar forma"
                                    onPointerDown={(e) => {
                                      startPlanDrag(e, {
                                        kind: 'shape-size',
                                        shapeId: sh.id,
                                        sx: e.clientX,
                                        sy: e.clientY,
                                        ow: sh.w,
                                        oh: sh.h,
                                      });
                                    }}
                                    className="absolute right-0.5 bottom-0.5 w-4 h-4 grid place-items-center cursor-nwse-resize touch-none text-light-primary/80 hover:text-light-primary"
                                  >
                                    <span className="material-symbols-outlined text-[13px]" aria-hidden="true">south_east</span>
                                  </span>
                                </>
                              )}
                            </div>
                          );
                        })}

                        {/* Salas */}
                        {floorRooms.map((room, rIdx) => {
                          const geo = roomGeo[room.id] || {
                            x: 10 + (rIdx % 3) * 180,
                            y: 10 + Math.floor(rIdx / 3) * 124,
                            w: 164,
                            h: 112,
                          };
                          return (
                            <div
                              key={room.id}
                              data-no-pan={planEdit ? 'true' : 'mouse'}
                              data-room-id={room.id}
                              data-match={matchIds.includes(room.id) ? 'true' : search.trim() ? 'false' : undefined}
                              role={planEdit ? undefined : 'button'}
                              tabIndex={planEdit ? undefined : 0}
                              aria-label={planEdit ? undefined : `Abrir ${room.name}`}
                              onKeyDown={(e) => {
                                if (planEdit || (e.key !== 'Enter' && e.key !== ' ')) return;
                                e.preventDefault();
                                setInspectedRoom(room);
                              }}
                              onPointerDown={(e) => {
                                if (!planEdit) return;
                                if ((e.target as HTMLElement).closest('[data-resize-room]')) return;
                                startPlanDrag(e, {
                                  kind: 'room-pos',
                                  roomId: room.id,
                                  sx: e.clientX,
                                  sy: e.clientY,
                                  ox: geo.x,
                                  oy: geo.y,
                                });
                              }}
                              style={{ left: geo.x, top: geo.y, width: geo.w, minHeight: geo.h }}
                              onClick={() => {
                                if (!planEdit) setInspectedRoom(room);
                              }}
                              className={cn(
                                'room-chip absolute z-10 flex flex-col justify-between rounded-xl border border-light-outline-variant/85 dark:border-dark-outline-variant/80 bg-light-surface-container-lowest dark:bg-dark-surface-container-high p-3 shadow-sm transition-shadow duration-150',
                                planEdit ? 'cursor-move touch-none ring-2 ring-light-primary/20' : 'room-open cursor-pointer'
                              )}
                            >
                              <div className="flex items-center justify-between gap-2 pb-2 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50">
                                <div className="flex items-center gap-2 min-w-0">
                                  {planEdit ? (
                                    <span className="material-symbols-outlined text-[14px] text-light-primary/80 shrink-0" aria-hidden="true">
                                      drag_indicator
                                    </span>
                                  ) : (
                                    <span
                                      className={cn(
                                        'w-2 h-2 rounded-full shrink-0',
                                        room.equipments.length > 0
                                          ? 'bg-success ring-2 ring-success/20'
                                          : 'border border-light-outline dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container'
                                      )}
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span className="font-headline text-[13.5px] font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface truncate">
                                    {room.name}
                                    {roomClasses.get(room.name) && (
                                      <span className="block text-[11px] font-medium opacity-60 normal-case truncate">{roomClasses.get(room.name)}</span>
                                    )}
                                  </span>
                                </div>
                                <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/60 dark:border-dark-outline-variant/60 font-mono text-[10.5px] font-semibold text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                  {room.equipments.length}
                                </span>
                              </div>

                              <div className="flex flex-wrap gap-1.5 pt-2.5 pb-1 flex-1 content-start">
                                {room.equipments.length === 0 ? (
                                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-dashed border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-low/50 dark:bg-dark-surface-container/40 font-body text-[11px] text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/75">
                                    <span className="material-symbols-outlined text-[13px] opacity-70" aria-hidden="true">laptop_chromebook</span>
                                    <span>Sem fixo</span>
                                  </div>
                                ) : (
                                  room.equipments.map((eq) => (
                                    <span
                                      key={eq.id}
                                      data-room-cb="true"
                                      className={cn(
                                        'inline-flex items-center gap-1.5 px-2 py-1 rounded-md border font-mono text-[10.5px] font-medium shadow-2xs',
                                        eq.status === 'free' &&
                                          'border-success/40 bg-success/5 text-light-on-surface dark:text-dark-on-surface',
                                        eq.status === 'use' &&
                                          'room-cb-loan border-light-primary/50 text-light-primary dark:text-dark-primary bg-light-primary/10',
                                        eq.status === 'warn' &&
                                          'room-cb-warn border-warning text-on-warning-container bg-warning-container/70',
                                        eq.status === 'crit' &&
                                          'room-cb-crit border-light-error text-light-on-error-container bg-light-error-container/60',
                                        eq.status === 'maint' &&
                                          'room-cb-crit border-light-error bg-light-error-container/60 text-light-on-error-container'
                                      )}
                                    >
                                      <span
                                        className={cn(
                                          'w-1.5 h-1.5 rounded-full shrink-0',
                                          eq.status === 'free' && 'bg-success',
                                          eq.status === 'use' && 'bg-light-primary dark:bg-dark-primary',
                                          eq.status === 'warn' && 'bg-warning',
                                          (eq.status === 'crit' || eq.status === 'maint') && 'bg-light-error dark:bg-dark-error'
                                        )}
                                      />
                                      {eq.chromebookId}
                                    </span>
                                  ))
                                )}
                              </div>

                              {planEdit && (
                                <span
                                  data-resize-room={room.id}
                                  title="Redimensionar sala"
                                  onPointerDown={(e) => {
                                    startPlanDrag(e, {
                                      kind: 'room-size',
                                      roomId: room.id,
                                      sx: e.clientX,
                                      sy: e.clientY,
                                      ow: geo.w,
                                      oh: geo.h,
                                    });
                                  }}
                                  className="absolute right-0.5 bottom-0.5 w-4 h-4 grid place-items-center cursor-nwse-resize touch-none text-light-primary/80 hover:text-light-primary"
                                >
                                  <span className="material-symbols-outlined text-[13px]" aria-hidden="true">south_east</span>
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      {/* Alça de redimensionamento do espaço */}
                      {planEdit && (
                        <span
                          data-resize-space={spaceKey}
                          title="Redimensionar espaço"
                          onPointerDown={(e) => {
                            startPlanDrag(e, {
                              kind: 'space',
                              floorKey: spaceKey,
                              sx: e.clientX,
                              sy: e.clientY,
                              ow: spW,
                              oh: spH,
                            });
                          }}
                          className="absolute right-1 bottom-1 w-5 h-5 grid place-items-center cursor-nwse-resize touch-none rounded-xs bg-light-surface-container-lowest/90 border border-light-outline-variant text-light-primary shadow-2xs z-30"
                        >
                          <span className="material-symbols-outlined text-[14px]" aria-hidden="true">south_east</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
                })}
                </div>
                );
              })
            )}
          </div>
        </div>

        <div className="absolute bottom-3.5 right-3.5 z-20 max-sm:bottom-auto max-sm:top-2 max-sm:right-2">
          <div className="contents">
          <StitchZoomToolbar
            zoom={zoom}
            tool={tool}
            fullscreen={fullscreen}
            onToolChange={setTool}
            onZoomIn={zoomIn}
            onZoomOut={zoomOut}
            onReset={window.innerWidth < 640 ? fitPlan : resetView}
            simpleOnMobile
            onSetZoom={setZoom}
            onToggleFullscreen={() => setFullscreen((v) => !v)}
            minZoom={minZoom}
            maxZoom={maxZoom}
            presets={[
              { v: 0.7, label: '70%' },
              { v: 0.85, label: '85%' },
              { v: 1, label: '100% (Padrão)' },
              { v: 1.25, label: '125%' },
              { v: 1.5, label: '150%' },
            ]}
          />
          </div>
        </div>
      </div>

      <StructureEditorModal
        open={structOpen}
        rooms={localRooms}
        areaOrder={areaOrder}
        onClose={() => setStructOpen(false)}
        onSave={async (updated, order) => {
          await saveRoomsStructure(updated, knownIdsRef.current);
          if (order) await saveAreaOrder(order);
          await loadBuilding();
          toast.success('Estrutura do prédio salva no banco de dados!');
        }}
      />

      {/* Modal: Adicionar Forma */}
      {addShapeFloor && (
        <div
          onClick={() => setAddShapeFloor(null)}
          className="fixed inset-0 z-50 bg-light-on-surface/50 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="modal-animate-in w-full max-w-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden shadow-2xl"
          >
            <header className="px-6 py-4 border-b border-light-outline-variant/80 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-light-primary/10 text-light-primary grid place-items-center">
                  <span className="material-symbols-outlined text-[20px]">door_front</span>
                </div>
                <div>
                  <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                    Adicionar forma · Ala {FLOOR_LABELS[addShapeFloor]}
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Crie um bloco visual na planta deste espaço.
                  </p>
                </div>
              </div>
              <button type="button" onClick={() => setAddShapeFloor(null)} className="w-8 h-8 grid place-items-center rounded-full hover:bg-light-surface-container">
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </header>
            <div className="px-6 py-5 space-y-3">
              <div>
                <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">Nome / Rótulo</label>
                <input
                  type="text"
                  value={newShapeLabel}
                  onChange={(e) => setNewShapeLabel(e.target.value)}
                  className="w-full min-h-10 rounded-lg border border-light-outline-variant bg-light-surface dark:bg-dark-surface px-3 font-body text-body-md"
                />
              </div>
              <div>
                <label className="block font-label text-label-sm text-light-on-surface-variant mb-1">Tipo de forma</label>
                <select
                  value={newShapeKind}
                  onChange={(e) => setNewShapeKind(e.target.value as FloorShapeKind)}
                  className="w-full min-h-10 rounded-lg border border-light-outline-variant bg-light-surface dark:bg-dark-surface px-3 font-body text-body-md"
                >
                  <option value="rect">Quadrado / Mobiliário (borda sólida)</option>
                  <option value="zone">Zona / Área comum (borda tracejada)</option>
                </select>
              </div>
            </div>
            <footer className="px-6 py-3.5 border-t border-light-outline-variant/80 flex justify-end gap-2">
              <button type="button" onClick={() => setAddShapeFloor(null)} className="h-9 px-4 rounded-full border border-light-outline-variant font-label text-label-lg">
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  handleAddShape(newShapeLabel.trim() || 'Forma', newShapeKind, 160, 72, addShapeFloor);
                  setAddShapeFloor(null);
                }}
                className="h-9 px-5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg"
              >
                Adicionar forma
              </button>
            </footer>
          </div>
        </div>
      )}

      {/* Modal: Renomear Forma */}
      {renameShape && (
        <div
          onClick={() => setRenameShape(null)}
          className="fixed inset-0 z-50 bg-light-on-surface/50 dark:bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
            className="modal-animate-in w-full max-w-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-xl overflow-hidden shadow-2xl"
          >
            <header className="px-6 py-4 border-b border-light-outline-variant/80 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-light-primary/10 text-light-primary grid place-items-center">
                  <span className="material-symbols-outlined text-[20px]">door_front</span>
                </div>
                <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Renomear forma
                </h3>
              </div>
              <button type="button" onClick={() => setRenameShape(null)} className="w-8 h-8 grid place-items-center rounded-full hover:bg-light-surface-container">
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </header>
            <div className="px-6 py-5">
              <input
                type="text"
                value={renameShape.label}
                onChange={(e) => setRenameShape({ ...renameShape, label: e.target.value })}
                className="w-full min-h-10 rounded-lg border border-light-outline-variant bg-light-surface dark:bg-dark-surface px-3 font-body text-body-md"
              />
            </div>
            <footer className="px-6 py-3.5 border-t border-light-outline-variant/80 flex justify-end gap-2">
              <button type="button" onClick={() => setRenameShape(null)} className="h-9 px-4 rounded-full border border-light-outline-variant font-label text-label-lg">
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  const v = renameShape.label.trim();
                  if (!v) return;
                  setShapes((prev) => prev.map((s) => (s.id === renameShape.id ? { ...s, label: v } : s)));
                  markPlanDirty();
                  setRenameShape(null);
                }}
                className="h-9 px-5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg"
              >
                Salvar
              </button>
            </footer>
          </div>
        </div>
      )}
      {roundRoom && (
        <RoomRoundModal
          room={roundRoom}
          rooms={localRooms}
          onClose={() => setRoundRoom(null)}
          onChanged={() => void loadBuilding(true)}
        />
      )}

      <RoomInspectorModal
        room={openRoom}
        rooms={localRooms}
        canManage={isAdmin}
        classes={openRoom ? roomClasses.get(openRoom.name) : ''}
        onSaveClasses={openRoom ? (value) => roomClasses.save(openRoom.name, value) : undefined}
        onStartRound={isAdmin && openRoom ? () => { setRoundRoom(openRoom); setInspectedRoom(null); } : undefined}
        onChanged={() => void loadBuilding(true)}
        floorLabel={openRoom ? FLOOR_LABELS[openRoom.floor as Exclude<FloorTab, 'all'>] : undefined}
        onClose={() => setInspectedRoom(null)}
        onEditStructure={isAdmin ? () => setStructOpen(true) : undefined}
      />
    </section>
  );
};
