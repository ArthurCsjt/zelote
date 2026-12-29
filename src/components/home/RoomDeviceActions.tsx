import React, { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { returnChromebookById } from '@/services/loanService';
import { cn } from '@/lib/utils';
import type { BuildingRoom, RoomFixedEquipment } from '@/types/zelote-home';

interface Props {
  equipment: RoomFixedEquipment;
  roomId: string;
  rooms: BuildingRoom[];
  onChanged: () => void;
}

const BTN = 'h-10 px-3 rounded-lg border border-slate-200 dark:border-dark-outline-variant text-[12px] font-semibold disabled:opacity-50';

/** Devolver, mover e manutenção de um Chromebook da sala (só administradores). */
export const RoomDeviceActions: React.FC<Props> = ({ equipment, roomId, rooms, onChanged }) => {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const code = equipment.chromebookId;
  const onLoan = ['use', 'warn', 'crit'].includes(equipment.status);

  const run = async (action: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await action();
      toast.success(done);
      onChanged();
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível concluir.');
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  const update = async (values: Record<string, unknown>) => {
    const { data, error } = await (supabase.from as any)('chromebooks')
      .update(values)
      .eq('id', equipment.id)
      .select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('Sem permissão para alterar este Chromebook.');
  };

  const giveBack = () =>
    run(async () => {
      if (!user) throw new Error('Entre novamente para devolver.');
      const data = {
        name: user.email?.split('@')[0] || 'Administrador',
        email: user.email || '',
        type: 'individual',
        userType: 'funcionario',
        notes: 'Devolução registrada pela janela da sala.',
      };
      const ok = await returnChromebookById(code, data as any, user.id);
      if (!ok) throw new Error('A devolução não foi registrada.');
    }, `${code} devolvido`);

  const move = (targetId: string) => {
    const target = rooms.find((r) => r.id === targetId);
    if (target) void run(() => update({ room_id: target.id, location: target.name }), `${code} movido para ${target.name}`);
  };

  return (
    <div className="flex flex-wrap gap-2">
      <a href={`/equipamento/${encodeURIComponent(code)}`} className={cn(BTN, 'inline-flex items-center')}>Prontuário</a>
      {onLoan &&
        (confirming ? (
          <>
            <button type="button" disabled={busy} onClick={giveBack} className={cn(BTN, 'border-blue-600 bg-blue-600 text-white')}>
              {busy ? 'Devolvendo…' : 'Confirmar devolução'}
            </button>
            <button type="button" disabled={busy} onClick={() => setConfirming(false)} className={BTN}>
              Cancelar
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className={BTN}>
            Devolver
          </button>
        ))}
      {!confirming && (
        <>
          <select
            aria-label={`Mover ${code} para outra sala`}
            value=""
            disabled={busy}
            onChange={(e) => move(e.target.value)}
            className={cn(BTN, 'bg-transparent dark:bg-dark-surface-container max-w-[150px]')}
          >
            <option value="">Mover para…</option>
            {rooms.filter((r) => r.id !== roomId).map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
          {!onLoan && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(
                  () => update({ status: equipment.status === 'maint' ? 'fixo' : 'manutencao' }),
                  equipment.status === 'maint' ? `${code} liberado` : `${code} em manutenção`
                )
              }
              className={BTN}
            >
              {equipment.status === 'maint' ? 'Liberar' : 'Manutenção'}
            </button>
          )}
        </>
      )}
    </div>
  );
};
