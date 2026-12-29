import { supabase } from '@/integrations/supabase/client';

export interface EquipmentRecord {
  id: string;
  chromebook_id: string;
  room_id: string | null;
  cart_id: string | null;
  status: string | null;
  patrimony_number: string | null;
  model: string | null;
  location: string | null;
}

/** Cadastro de um Chromebook pelo código da etiqueta. null = não está no inventário. */
export async function findEquipment(code: string): Promise<EquipmentRecord | null> {
  const { data, error } = await (supabase.from as any)('chromebooks').select('*').eq('chromebook_id', code).maybeSingle();
  if (error) throw error;
  return data ?? null;
}

export async function findRoomName(roomId: string): Promise<string | null> {
  const { data } = await (supabase.from as any)('rooms').select('name').eq('id', roomId).maybeSingle();
  return data?.name ?? null;
}

export async function moveToRoom(id: string, roomId: string, roomName: string): Promise<void> {
  const { data, error } = await (supabase.from as any)('chromebooks')
    .update({ room_id: roomId, location: roomName })
    .eq('id', id)
    .select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('Sem permissão para mover este Chromebook.');
}
