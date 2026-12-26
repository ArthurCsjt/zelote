import React, { useState } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { assignChromebookToSlot } from '@/services/cartService';
import { toastUndo } from './undoMove';

/** Cartão lateral igual ao dos carrinhos, com o nome editável no próprio lugar. */
export const SPACE_CARD =
  'w-full sm:max-w-[168px] rounded-xl border border-light-outline-variant/75 dark:border-dark-outline-variant/60 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/90 p-2.5 shadow-sm';

/** Registro que guarda só o nome do bloco "Fora dos carrinhos". */
export const TRAY_CODE = 'SOLTOS';

const table = () => (supabase.from as any)('carts');
const newSpace = (name: string, code: string) =>
  table().insert({ name, code, shelves: 1, per_shelf: 40, kind: 'space', is_active: true });

export const SpaceName: React.FC<{ id?: string; name: string; editable: boolean; onSaved: () => unknown }> = ({ id, name, editable, onSaved }) => {
  const save = async (input: HTMLInputElement) => {
    const next = input.value.trim();
    if (!next || next === name) { input.value = name; return; }
    const { error } = id ? await table().update({ name: next }).eq('id', id) : await newSpace(next, TRAY_CODE);
    if (error) { toast.error('Não foi possível salvar o nome.'); input.value = name; return; }
    await onSaved();
  };
  return (
    <input
      key={name}
      defaultValue={name}
      readOnly={!editable}
      maxLength={40}
      aria-label="Nome do espaço"
      onBlur={(e) => void save(e.target)}
      onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      className="w-full min-h-9 bg-transparent rounded-md px-1 font-headline text-base sm:text-[14.5px] font-bold focus:outline-none focus:ring-2 focus:ring-light-primary/30"
    />
  );
};

interface Space { id: string; name: string; slots: Array<{ id: string; chromebook_id: string } | null> }

interface Props {
  spaces: Space[];
  editable: boolean;
  selected?: { id: string; chromebook_id: string };
  onPick: (spaceId: string, slotIndex: number) => void;
  onDone: () => unknown;
  originOf: (chromebookId: string) => Parameters<typeof toastUndo>[2];
}

export const LooseSpaces: React.FC<Props> = ({ spaces, editable, selected, onPick, onDone, originOf }) => {
  const move = async (chromebookId: string, space: Space) => {
    const free = space.slots.findIndex((s) => !s);
    if (!chromebookId || space.slots.some((s) => s?.id === chromebookId)) return;
    if (free < 0) return void toast.error('Este espaço está cheio.');
    const origin = originOf(chromebookId);
    try {
      await assignChromebookToSlot(chromebookId, space.id, free);
      toastUndo('Equipamento movido', chromebookId, origin, onDone);
      await onDone();
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível mover.');
    }
  };

  return (
    <>
      {spaces.map((space) => {
        const count = space.slots.filter(Boolean).length;
        return (
          <div key={space.id} className="grid grid-cols-1 sm:grid-cols-[172px_1fr] gap-3 items-center">
            <div className={SPACE_CARD}>
              <SpaceName id={space.id} name={space.name} editable={editable} onSaved={onDone} />
              <p className="px-1 text-xs opacity-70">{count} equipamentos</p>
              {editable && count === 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    const { error } = await table().update({ is_active: false }).eq('id', space.id);
                    if (error) toast.error('Não foi possível remover.');
                    else await onDone();
                  }}
                  className="min-h-9 px-1 text-xs underline"
                >
                  Remover espaço
                </button>
              )}
            </div>
            <div
              onDragOver={(e) => editable && e.preventDefault()}
              onDrop={(e) => { e.preventDefault(); void move(e.dataTransfer.getData('text/plain'), space); }}
              className="rounded-xl border border-light-outline-variant/75 dark:border-dark-outline-variant/60 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-low/90 p-3 shadow-sm flex flex-wrap gap-2 min-h-16 items-center"
            >
              {space.slots.map((cb, i) => cb && (
                <button
                  key={cb.id}
                  type="button"
                  draggable={editable}
                  onDragStart={(e) => e.dataTransfer.setData('text/plain', cb.id)}
                  onClick={() => onPick(space.id, i)}
                  aria-pressed={selected?.id === cb.id}
                  className="min-h-11 sm:min-h-9 px-2.5 rounded-lg border border-light-outline-variant font-mono text-xs aria-pressed:ring-2 aria-pressed:ring-light-primary"
                >
                  {cb.chromebook_id}
                </button>
              ))}
              {editable && selected && !space.slots.some((s) => s?.id === selected.id) ? (
                <button type="button" onClick={() => void move(selected.id, space)} className="min-h-11 sm:min-h-9 px-3 rounded-lg border border-dashed border-light-primary text-light-primary text-sm">
                  Mover {selected.chromebook_id} para cá
                </button>
              ) : count === 0 && (
                <span className="text-sm opacity-70">Toque em um equipamento e depois em “Mover para cá”, ou arraste.</span>
              )}
            </div>
          </div>
        );
      })}
      {editable && (
        <button
          type="button"
          onClick={async () => {
            const { error } = await newSpace(`Novo espaço ${spaces.length + 1}`, `ESP-${Date.now().toString(36).toUpperCase()}`);
            if (error) toast.error('Não foi possível criar o espaço.');
            else await onDone();
          }}
          className="self-start min-h-11 px-4 rounded-xl border border-dashed border-light-outline-variant dark:border-dark-outline-variant text-sm font-semibold"
        >
          + Adicionar espaço
        </button>
      )}
    </>
  );
};
