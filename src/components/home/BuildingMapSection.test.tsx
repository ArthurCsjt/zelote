import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { supabase } from '@/integrations/supabase/client';
import { fetchBuildingData } from '@/services/roomService';
import { BuildingMapSection } from './BuildingMapSection';
vi.mock('@/hooks/use-profile-role', () => ({ useProfileRole: () => ({ isAdmin: true }) }));
vi.mock('@/services/roomService', () => ({
  fetchBuildingData: vi.fn(), saveBuildingPlan: vi.fn(), saveRoomsStructure: vi.fn(),
  FLOOR_IDS: ['Terreo'], FLOOR_NAMES: { Terreo: 'Térreo' },
}));
it('separa as alas, acomoda salas e mantém formas somente na primeira caixa', async () => {
  const channel: any = { on: () => channel, subscribe: () => channel };
  Object.assign(supabase, { channel: () => channel, removeChannel: vi.fn() });
  vi.mocked(fetchBuildingData).mockResolvedValue({
    rooms: [
      { id: 'r1', name: 'Sala 1', floor: 'Terreo', area: null, equipments: [] },
      { id: 'r2', name: 'Sala 2', floor: 'Terreo', area: 'Biblioteca', equipments: [] },
    ],
    plan: {
      shapes: [{ id: 'shape1', floor: 'Terreo', label: 'Bancada', kind: 'rect', x: 0, y: 0, w: 80, h: 40 }],
      roomGeo: { r2: { x: 700, y: 400, w: 200, h: 150 } },
      spaceGeo: { Terreo: { w: 420, h: 260 } },
    },
  });
  const { container } = render(<BuildingMapSection />);
  await screen.findAllByText('Biblioteca');
  const primary = container.querySelector('[data-space-box="Terreo"]') as HTMLElement;
  const named = container.querySelector('[data-space-box="Terreo:Biblioteca"]') as HTMLElement;
  expect(primary.textContent).toContain('Sala 1');
  expect(primary.textContent).not.toContain('Sala 2');
  expect(primary.textContent).toContain('Bancada');
  expect(named.textContent).toContain('Sala 2');
  expect(named.textContent).not.toContain('Bancada');
  expect(Number.parseInt(named.style.width)).toBeGreaterThan(900);
  expect(Number.parseInt(named.style.minHeight)).toBeGreaterThan(550);
  fireEvent.click(screen.getByRole('button', { name: /Editar planta/ }));
  await waitFor(() => expect(primary.querySelector('[data-resize-space]')).not.toBeNull());
  expect(named.querySelector('[data-resize-space]')).not.toBeNull();
  expect(named.querySelector('button[title="Clique para renomear este espaço"]')).toBeNull();
});
