import { beforeEach, describe, expect, it, vi } from 'vitest';
import { supabase } from '@/integrations/supabase/client';
import { fetchBuildingData, saveRoomsStructure } from './roomService';
vi.mock('@/services/cartService', () => ({ fetchActiveLoanMap: vi.fn(async () => new Map()), classifyLoanState: () => 'use' }));

function mockDatabase(existing: any[] = []) {
  const updates = vi.fn();
  const inserts = vi.fn();
  const selects = vi.fn();
  vi.mocked(supabase.from).mockImplementation(((table: string) => {
    let inserting = false;
    const query: any = {
      select: (fields: string) => { selects(table, fields); return query; },
      eq: () => query, order: () => query,
      update: (value: unknown) => { updates(table, value); return query; },
      insert: (value: unknown) => { inserting = true; inserts(table, value); return query; },
      delete: () => query,
      single: async () => ({ data: { id: 'real-id' }, error: null }),
      then: (resolve: any) => Promise.resolve({ data: inserting ? [] : table === 'rooms' ? existing : [], error: null }).then(resolve),
    };
    return query;
  }) as any);
  return { updates, inserts, selects };
}

describe('espaço das salas', () => {
  beforeEach(() => vi.clearAllMocks());
  it('lê a área no carregamento', async () => {
    const { selects } = mockDatabase([{ id: 'r', name: 'Sala 1', floor: 'Terreo', area: 'Biblioteca' }]);
    expect((await fetchBuildingData()).rooms[0].area).toBe('Biblioteca');
    expect(selects).toHaveBeenCalledWith('rooms', 'id, name, floor, area, kind, geometry');
  });
  it('envia a estrutura inteira em uma única chamada', async () => {
    const rpc = vi.fn(async () => ({ error: null }));
    (supabase as any).rpc = rpc;
    await saveRoomsStructure([{ id: 'r', name: ' Sala 1 ', floor: 'Terreo', area: '', equipments: [] }], ['r']);
    expect(rpc).toHaveBeenCalledWith('salvar_estrutura_salas', {
      p_salas: [{ id: 'r', name: 'Sala 1', floor: 'Terreo', area: null, codes: [] }],
      p_conhecidas: ['r'],
    });
  });
});
