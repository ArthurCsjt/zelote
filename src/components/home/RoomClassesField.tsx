import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';

interface Props {
  value: string;
  canEdit: boolean;
  onSave: (classes: string) => Promise<void>;
}

/** Turmas da sala: as mesmas de Configurações > Locais e turmas. */
export const RoomClassesField: React.FC<Props> = ({ value, canEdit, onSave }) => {
  const [text, setText] = useState(value);
  const [busy, setBusy] = useState(false);
  useEffect(() => setText(value), [value]);

  if (!canEdit) return value ? <p className="text-[13px]">Turmas: <b>{value}</b></p> : null;

  const save = async () => {
    setBusy(true);
    try {
      await onSave(text);
      toast.success('Turmas salvas');
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível salvar as turmas.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <label className="block space-y-1">
      <span className="text-[12px] font-semibold opacity-70">Turmas desta sala</span>
      <span className="flex gap-2">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="5EFMB / 9EFTA"
          className="flex-1 min-w-0 h-10 rounded-lg border border-slate-200 dark:border-dark-outline-variant bg-transparent px-3 text-base sm:text-sm" />
        <button type="button" onClick={save} disabled={busy || text.trim() === value}
          className="h-10 px-3 rounded-lg border border-slate-200 dark:border-dark-outline-variant text-[13px] font-semibold disabled:opacity-40">
          Salvar
        </button>
      </span>
    </label>
  );
};
