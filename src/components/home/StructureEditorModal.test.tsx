import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { StructureEditorModal } from './StructureEditorModal';
vi.mock('sonner', () => ({ toast: { error: vi.fn(), info: vi.fn() } }));
const rooms = [
  { id: 'r1', name: 'Sala 1', floor: 'Terreo' as const, area: null, equipments: [] },
  { id: 'r2', name: 'Sala 2', floor: 'Terreo' as const, area: 'Biblioteca', equipments: [] },
];
beforeEach(() => {
  vi.clearAllMocks(); localStorage.clear();
  vi.mocked(supabase.from).mockImplementation((() => {
    const q: any = { select: () => q, order: () => Promise.resolve({ data: [], error: null }) }; return q;
  }) as any);
});
async function setup() {
  const save = vi.fn(async () => {});
  await act(async () => { render(<StructureEditorModal open rooms={rooms} onSave={save} onClose={() => {}} />); });
  return save;
}
function pickArea() { fireEvent.click(within(screen.getByRole('navigation', { name: 'Espaços do andar' })).getByRole('button', { name: 'Biblioteca 1' })); }
function createArea(name: string) {
  fireEvent.click(screen.getByRole('button', { name: '+ Novo espaço' }));
  fireEvent.change(screen.getByRole('textbox', { name: 'Nome do espaço' }), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: 'Criar' }));
}
it('filtra a lista por espaço e usa o nome principal salvo', async () => {
  localStorage.setItem('zelote_space_names', JSON.stringify({ Terreo: 'Recepção' }));
  await setup();
  expect(screen.getByRole('button', { name: 'Recepção 1' })).toBeInTheDocument();
  expect(screen.getByDisplayValue('Sala 1')).toBeInTheDocument();
  expect(screen.queryByDisplayValue('Sala 2')).not.toBeInTheDocument();
  pickArea(); expect(screen.getByDisplayValue('Sala 2')).toBeInTheDocument();
  expect(screen.queryByDisplayValue('Sala 1')).not.toBeInTheDocument();
});
it('cria uma sala no espaço selecionado', async () => {
  const save = await setup(); pickArea();
  fireEvent.click(screen.getByRole('button', { name: 'Nova sala' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' })); });
  expect(save).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ name: 'Sala 3', area: 'Biblioteca' })]));
});
it('cria salas em lote no espaço selecionado', async () => {
  const save = await setup(); pickArea();
  fireEvent.click(screen.getByRole('button', { name: 'Criar em lote' }));
  fireEvent.change(screen.getByLabelText('Salas em lote'), { target: { value: '201-202' } });
  fireEvent.click(screen.getByRole('button', { name: 'Criar salas' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' })); });
  expect(save).toHaveBeenCalledWith(expect.arrayContaining([
    expect.objectContaining({ name: 'Sala 201', area: 'Biblioteca' }), expect.objectContaining({ name: 'Sala 202', area: 'Biblioteca' }),
  ]));
});
it('move uma sala por select', async () => {
  const save = await setup();
  fireEvent.change(screen.getByRole('combobox', { name: 'Espaço da sala Sala 1' }), { target: { value: 'Biblioteca' } });
  expect(screen.queryByDisplayValue('Sala 1')).not.toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' })); });
  expect(save).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ id: 'r1', area: 'Biblioteca' })]));
});
it('não duplica nomes ignorando espaços e maiúsculas', async () => {
  await setup(); createArea(' biblioteca ');
  expect(toast.error).toHaveBeenCalledWith('Já existe um espaço com esse nome neste andar.');
  expect(screen.getByRole('navigation', { name: 'Espaços do andar' }).querySelectorAll('button')).toHaveLength(3);
});
it('cria a primeira sala junto com o espaço', async () => {
  const save = await setup(); createArea('Laboratório');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' })); });
  expect(save).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ area: 'Laboratório' })]));
});

it('mantém uma ala vazia no rascunho após mover sua última sala', async () => {
  const save = await setup(); pickArea();
  fireEvent.change(screen.getByRole('combobox', { name: 'Espaço da sala Sala 2' }), { target: { value: '' } });
  expect(screen.getByRole('button', { name: 'Biblioteca 0' })).toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' })); });
  expect(save).toHaveBeenCalledWith(expect.arrayContaining([expect.objectContaining({ id: 'r2', area: null })]));
});

it('muda a ordem dos espaços e envia ao salvar', async () => {
  const save = await setup();
  fireEvent.keyDown(screen.getByRole('button', { name: 'Biblioteca 1' }), { key: 'ArrowLeft' });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Salvar alterações' })); });
  expect(save).toHaveBeenCalledWith(rooms, { Terreo: ['Biblioteca', ''] });
});
