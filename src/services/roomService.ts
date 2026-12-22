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
export async function saveRoomsStructure(updated: BuildingRoom[]): Promise<void> {
  const seenNames = new Set<string>();
  for (const room of updated) {
    const name = room.name.trim();
    if (!name) throw new Error('Toda sala precisa de um nome.');
    if (!isFloorId(room.floor)) throw new Error(`Andar inválido para a sala "${name}".`);
    const key = name.toLowerCase();
    if (seenNames.has(key)) throw new Error(`A sala "${name}" está repetida.`);
    seenNames.add(key);

    const seenCodes = new Set<string>();
    for (const eq of room.equipments) {
      const code = eq.chromebookId.trim().toUpperCase();
      if (!code) continue;
      if (seenCodes.has(code)) {
        throw new Error(`O equipamento ${code} está repetido na sala "${name}".`);
      }
      seenCodes.add(code);
    }
  }

  const [roomsRes, cbsRes] = await Promise.all([
    (supabase.from as any)('rooms').select('id, name, floor, area').eq('kind', 'sala'),
    (supabase.from as any)('chromebooks').select('id, chromebook_id, room_id, location, cart_id'),
  ]);
  if (roomsRes.error) throw roomsRes.error;
  if (cbsRes.error) throw cbsRes.error;

  const existingById = new Map<string, any>(
    (roomsRes.data || []).map((r: any) => [r.id, r])
  );
  const cbByCode = new Map<string, any>();
  (cbsRes.data || []).forEach((cb: any) => {
    cbByCode.set(String(cb.chromebook_id || '').toUpperCase(), cb);
  });

  // Valida códigos antes de escrever qualquer coisa
  for (const room of updated) {
    for (const eq of room.equipments) {
      const code = eq.chromebookId.trim().toUpperCase();
      if (!code) continue;
      if (!cbByCode.has(code)) {
        throw new Error(`Equipamento "${code}" não encontrado no inventário.`);
      }
    }
  }

  // 1. Cria/atualiza salas e mapeia id do rascunho -> id real
  const finalIds = new Set<string>();
  const draftToRealId = new Map<string, string>();
  const roomNameByRealId = new Map<string, string>();

  for (const room of updated) {
    const name = room.name.trim();
    const area = room.area?.trim() || null;
    const prev = existingById.get(room.id);
    if (prev) {
      if (prev.name !== name || prev.floor !== room.floor || (prev.area ?? null) !== area) {
        const { error } = await (supabase.from as any)('rooms')
          .update({ name, floor: room.floor, area, updated_at: new Date().toISOString() })
          .eq('id', room.id);
        if (error?.code === '23505') throw new Error(`Já existe uma sala chamada "${name}".`);
        if (error) throw error;
      }
      finalIds.add(room.id);
      draftToRealId.set(room.id, room.id);
      roomNameByRealId.set(room.id, name);
    } else {
      const { data, error } = await (supabase.from as any)('rooms')
        .insert({ name, floor: room.floor, area, kind: 'sala' })
        .select('id')
        .single();
      if (error?.code === '23505') throw new Error(`Já existe uma sala chamada "${name}".`);
      if (error) throw error;
      const realId = data.id as string;
      finalIds.add(realId);
      draftToRealId.set(room.id, realId);
      roomNameByRealId.set(realId, name);
    }
  }

  // 2. Atualiza vínculo dos chromebooks
  const desired = new Map<string, { roomId: string; roomName: string }>();
  for (const room of updated) {
    const realId = draftToRealId.get(room.id)!;
    const roomName = roomNameByRealId.get(realId)!;
    for (const eq of room.equipments) {
      const code = eq.chromebookId.trim().toUpperCase();
      if (!code) continue;
      const cb = cbByCode.get(code);
      if (cb) desired.set(cb.id, { roomId: realId, roomName });
    }
  }

  for (const cb of cbsRes.data || []) {
    const target = desired.get(cb.id) || null;
    const isLinked = Boolean(cb.room_id);
    if (!target && !isLinked) continue;

    const nextRoomId = target?.roomId ?? null;
    // Não mexe na localização de equipamentos que estão em carrinhos
    const nextLocation = target ? target.roomName : cb.cart_id ? cb.location ?? null : null;

    if ((cb.room_id ?? null) === nextRoomId && (cb.location ?? null) === nextLocation) continue;

    const { error } = await (supabase.from as any)('chromebooks')
      .update({ room_id: nextRoomId, location: nextLocation })
      .eq('id', cb.id);
    if (error) {
      throw new Error(`Erro ao atualizar o equipamento ${cb.chromebook_id}: ${error.message}`);
    }
  }

  // 3. Remove salas que saíram do rascunho
  for (const prev of roomsRes.data || []) {
    if (finalIds.has(prev.id)) continue;
    const { error } = await (supabase.from as any)('rooms').delete().eq('id', prev.id);
    if (error) throw error;
  }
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
