import { supabase } from '@/integrations/supabase/client';
import logger from '@/utils/logger';
import { classifyLoanState, fetchActiveLoanMap } from '@/services/cartService';
import type {
  BuildingPlan,
  BuildingRoom,
  FloorId,
  FloorShape,
  RoomFixedEquipment,
  RoomGeometry,
  SpaceGeometry,
} from '@/types/zelote-home';

export const FLOOR_IDS: FloorId[] = ['Terreo', '1Andar', '2Andar', 'Subsolo'];

export const FLOOR_NAMES: Record<FloorId, string> = {
  Subsolo: 'Subsolo',
  Terreo: 'Térreo',
  '1Andar': '1º Andar',
  '2Andar': '2º Andar',
};

function isFloorId(value: unknown): value is FloorId {
  return typeof value === 'string' && (FLOOR_IDS as string[]).includes(value);
}

function parseRoomGeometry(value: unknown): RoomGeometry | null {
  if (!value || typeof value !== 'object') return null;
  const g = value as Partial<RoomGeometry>;
  if (
    typeof g.x === 'number' &&
    typeof g.y === 'number' &&
    typeof g.w === 'number' &&
    typeof g.h === 'number'
  ) {
    return { x: g.x, y: g.y, w: g.w, h: g.h };
  }
  return null;
}

/**
 * Carrega salas (com equipamentos fixos e status real de empréstimo) e a
 * planta visual salva no banco. Nada vem de localStorage.
 */
export async function fetchBuildingData(): Promise<{ rooms: BuildingRoom[]; plan: BuildingPlan }> {
  const [roomsRes, planRes, chromebooksRes] = await Promise.all([
    (supabase.from as any)('rooms')
      .select('id, name, floor, area, kind, geometry')
      .eq('kind', 'sala')
      .order('name', { ascending: true }),
    (supabase.from as any)('building_plans').select('floor, shapes, space_geo'),
    (supabase.from as any)('chromebooks')
      .select('id, chromebook_id, status, room_id')
      .order('chromebook_id', { ascending: true }),
  ]);

  if (roomsRes.error) throw roomsRes.error;
  if (planRes.error) throw planRes.error;
  if (chromebooksRes.error) throw chromebooksRes.error;

  const activeLoanMap = await fetchActiveLoanMap();

  const roomGeo: Record<string, RoomGeometry> = {};
  const rooms: BuildingRoom[] = [];

  (roomsRes.data || []).forEach((row: any) => {
    const floor: FloorId = isFloorId(row.floor) ? row.floor : 'Terreo';
    rooms.push({
      id: row.id,
      name: row.name,
      floor,
      area: row.area ?? null,
      equipments: [],
    });
    const geo = parseRoomGeometry(row.geometry);
    if (geo) roomGeo[row.id] = geo;
  });

  const roomById = new Map(rooms.map((r) => [r.id, r]));

  (chromebooksRes.data || []).forEach((cb: any) => {
    if (!cb.room_id) return;
    const room = roomById.get(cb.room_id);
    if (!room) return;

    const loan = activeLoanMap.get(String(cb.chromebook_id || '').toUpperCase());
    let status: RoomFixedEquipment['status'];
    let borrowerName: string | undefined;

    if (cb.status === 'manutencao') {
      status = 'maint';
    } else if (cb.status === 'emprestado' || loan) {
      status = classifyLoanState(loan?.hours ?? 0);
      borrowerName = loan?.borrower || undefined;
    } else {
      status = 'free';
    }

    room.equipments.push({
      id: cb.id,
      chromebookId: cb.chromebook_id,
      status,
      borrowerName,
    });
  });

  const shapes: FloorShape[] = [];
  const spaceGeo: Partial<Record<FloorId, SpaceGeometry>> = {};

  const areaOrder: Partial<Record<FloorId, string[]>> = {};

  (planRes.data || []).forEach((row: any) => {
    const orderFloor: unknown = row.floor;
    if (isFloorId(orderFloor) && Array.isArray(row.space_geo?.order)) {
      areaOrder[orderFloor] = row.space_geo.order;
    }
    if (Array.isArray(row.shapes)) {
      (row.shapes as FloorShape[]).forEach((sh) => {
        if (sh && isFloorId(sh.floor)) shapes.push(sh);
      });
    }
    const space = row.space_geo as Partial<SpaceGeometry> | null;
    const rowFloor: unknown = row.floor;
    const areaSizes = (space as { areas?: Record<string, { w: number; h: number }> } | null)?.areas;
    if (isFloorId(rowFloor) && areaSizes) {
      Object.entries(areaSizes).forEach(([area, size]) => {
        (spaceGeo as Record<string, { w: number; h: number }>)[`${rowFloor}::${area}`] = size;
      });
    }
    if (isFloorId(rowFloor) && space && typeof space.w === 'number' && typeof space.h === 'number') {
      spaceGeo[rowFloor] = { w: space.w, h: space.h };
    }
  });

  return { rooms, plan: { shapes, roomGeo, spaceGeo, areaOrder } };
}

/**
 * Salva a estrutura do prédio: salas (inclusive vazias), andares, e vínculo
 * dos chromebooks fixos (chromebooks.room_id + location sincronizada).
 */
/**
 * Salva a estrutura em uma única transação no banco (função salvar_estrutura_salas).
 * knownIds: salas que existiam quando o editor foi aberto; só elas podem ser excluídas.
 */
export async function saveRoomsStructure(updated: BuildingRoom[], knownIds: string[]): Promise<void> {
  const seenNames = new Set<string>();
  const rooms = updated.map((room) => {
    const name = room.name.trim();
    if (!name) throw new Error('Toda sala precisa de um nome.');
    if (!isFloorId(room.floor)) throw new Error(`Andar inválido para a sala "${name}".`);
    if (seenNames.has(name.toLowerCase())) throw new Error(`A sala "${name}" está repetida.`);
    seenNames.add(name.toLowerCase());
    return {
      id: room.id,
      name,
      floor: room.floor,
      area: room.area?.trim() || null,
      codes: room.equipments.map((eq) => eq.chromebookId.trim().toUpperCase()).filter(Boolean),
    };
  });

  const { error } = await (supabase.rpc as any)('salvar_estrutura_salas', {
    p_salas: rooms,
    p_conhecidas: knownIds,
  });
  if (!error) return;
  if (error.code === '23505') throw new Error('Já existe uma sala com esse nome.');
  if (error.code === 'PGRST202') throw new Error('Falta criar a função de salvamento no banco.');
  throw new Error(error.message);
}

async function getOrganizationId(): Promise<string> {
  const { data, error } = await (supabase.rpc as any)('get_my_organization_id');
  if (error) throw error;
  if (!data) throw new Error('Organização do usuário não identificada.');
  return data as string;
}

/** Persiste formas, dimensões dos espaços e geometria das salas no banco. */
/** Tamanho do espaço principal mais o dos espaços nomeados (chaves "andar::nome"). */
function floorSpaceGeo(spaceGeo: BuildingPlan['spaceGeo'], floor: FloorId) {
  const areas = Object.fromEntries(
    Object.entries(spaceGeo)
      .filter(([key]) => key.startsWith(`${floor}::`))
      .map(([key, size]) => [key.slice(floor.length + 2), size])
  );
  const main = spaceGeo[floor];
  return Object.keys(areas).length ? { ...main, areas } : (main ?? null);
}

export async function saveBuildingPlan(plan: BuildingPlan): Promise<void> {
  const orgId = await getOrganizationId();
  const now = new Date().toISOString();

  // A ordem dos espaços é gravada pelo editor de estrutura: preserva ao salvar a planta
  const saved = await (supabase.from as any)('building_plans').select('floor, space_geo');
  if (saved.error) throw saved.error;
  const orderOf = new Map<string, string[] | undefined>(
    (saved.data || []).map((r: any) => [r.floor, r.space_geo?.order])
  );

  const rows = FLOOR_IDS.map((floor) => ({
    organization_id: orgId,
    floor,
    shapes: plan.shapes.filter((sh) => sh.floor === floor),
    space_geo: orderOf.get(floor)
      ? { ...floorSpaceGeo(plan.spaceGeo, floor), order: orderOf.get(floor) }
      : floorSpaceGeo(plan.spaceGeo, floor),
    updated_at: now,
  }));

  const { error: planErr } = await (supabase.from as any)('building_plans')
    .upsert(rows, { onConflict: 'organization_id,floor' });
  if (planErr) throw planErr;

  for (const [roomId, geo] of Object.entries(plan.roomGeo)) {
    const { error } = await (supabase.from as any)('rooms')
      .update({ geometry: geo, updated_at: now })
      .eq('id', roomId);
    if (error) {
      logger.error('Erro ao salvar geometria da sala:', error);
      throw new Error(`Erro ao salvar a posição da sala: ${error.message}`);
    }
  }
}

/** Grava a ordem dos espaços sem mexer nos tamanhos e formas já salvos. */
export async function saveAreaOrder(order: Partial<Record<FloorId, string[]>>): Promise<void> {
  const orgId = await getOrganizationId();
  const saved = await (supabase.from as any)('building_plans').select('floor, shapes, space_geo');
  if (saved.error) throw saved.error;
  const rows = Object.entries(order).map(([floor, list]) => {
    const current = (saved.data || []).find((r: any) => r.floor === floor);
    return {
      organization_id: orgId,
      floor,
      shapes: current?.shapes ?? [],
      space_geo: { ...current?.space_geo, order: list },
      updated_at: new Date().toISOString(),
    };
  });
  const { error } = await (supabase.from as any)('building_plans')
    .upsert(rows, { onConflict: 'organization_id,floor' });
  if (error) throw error;
}
