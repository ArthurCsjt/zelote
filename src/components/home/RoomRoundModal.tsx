import React, { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { QRCodeReader } from '@/components/QRCodeReader';
import { findEquipment, moveToRoom } from '@/services/equipmentService';
import { cn } from '@/lib/utils';
import type { BuildingRoom } from '@/types/zelote-home';

interface Props {
  room: BuildingRoom;
  rooms: BuildingRoom[];
  onClose: () => void;
  onChanged: () => void;
}

/** Aparelho lido que não era esperado nesta sala. */
interface Extra { id: string; code: string; fromRoom: string | null; moved: boolean }

const csvCell = (v: string) => `"${(/^[=+\-@]/.test(v) ? "'" : '') + v.replace(/"/g, '""')}"`;

/** Ronda de Inventário: confere por QR os Chromebooks de uma sala. */
export const RoomRoundModal: React.FC<Props> = ({ room, rooms, onClose, onChanged }) => {
  // A lista esperada é a do início da ronda
  const [expected] = useState(() => room.equipments);
  const [reading, setReading] = useState(false);
  const [found, setFound] = useState<string[]>([]);
  const [extras, setExtras] = useState<Extra[]>([]);
  const [issues, setIssues] = useState<Record<string, string>>({});
  const foundRef = useRef(found);
  foundRef.current = found;

  const handleScan = async (_data: string, code: string) => {
    if (expected.some((e) => e.chromebookId.toUpperCase() === code)) {
      setFound((prev) => (prev.includes(code) ? prev : [...prev, code]));
      return { ok: true };
    }
    try {
      const item = await findEquipment(code);
      if (!item) return { ok: false, message: `${code} não está no inventário.` };
      const fromRoom = rooms.find((r) => r.id === item.room_id)?.name ?? null;
      setExtras((prev) => (prev.some((x) => x.code === code) ? prev : [...prev, { id: item.id, code, fromRoom, moved: item.room_id === room.id }]));
      return { ok: true };
    } catch {
      return { ok: false, message: 'Não foi possível consultar. Leia de novo.' };
    }
  };

  const undo = (code: string) => {
    setFound((prev) => prev.filter((c) => c !== code));
    setExtras((prev) => prev.filter((x) => x.code !== code));
  };

  const bring = async (extra: Extra) => {
    try {
      await moveToRoom(extra.id, room.id, room.name);
      setExtras((prev) => prev.map((x) => (x.code === extra.code ? { ...x, moved: true } : x)));
      toast.success(`${extra.code} agora está em ${room.name}`);
      onChanged();
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível mover.');
    }
  };

  const rows = [
    ...expected.map((e) => {
      const ok = found.includes(e.chromebookId.toUpperCase());
      const onLoan = ['use', 'warn', 'crit'].includes(e.status);
      return { code: e.chromebookId, ok, result: ok ? 'Encontrado' : onLoan ? `Emprestado${e.borrowerName ? ` (${e.borrowerName})` : ''}` : 'Não encontrado' };
    }),
    ...extras.map((x) => ({ code: x.code, ok: false, result: x.moved ? 'Trazido para esta sala' : x.fromRoom ? `É da sala ${x.fromRoom}` : 'Não cadastrado nesta sala' })),
  ];
  const started = found.length + extras.length > 0;
  const missing = rows.filter((r) => r.result === 'Não encontrado').length;

  const exportReport = () => {
    const lines = [['Sala', 'Data', 'Chromebook', 'Resultado', 'Irregularidade']].concat(
      rows.map((r) => [room.name, new Date().toLocaleString('pt-BR'), r.code, r.result, issues[r.code] || ''])
    );
    const blob = new Blob(['\uFEFF' + lines.map((l) => l.map(csvCell).join(';')).join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ronda-${room.name.replace(/[^\p{L}\p{N}]+/gu, '-')}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const close = () => {
    if (started && !window.confirm('Fechar a ronda? O relatório não exportado será perdido.')) return;
    onClose();
  };

  return (
    <>
      <Dialog open={!reading} onOpenChange={(open) => !open && !reading && close()}>
        <DialogContent className="max-w-md max-h-[92dvh] overflow-y-auto gap-3 p-4 rounded-2xl border shadow-xl">
          <div>
            <DialogTitle className="text-base pr-8">Ronda · {room.name}</DialogTitle>
            <DialogDescription className="mt-1 text-xs">
              {found.length} de {expected.length} encontrados{started ? ` · ${missing} não encontrados · ${extras.length} a mais` : ''}
            </DialogDescription>
          </div>
          <div className="h-1.5 rounded-full bg-light-surface-container dark:bg-dark-surface-container-high overflow-hidden">
            <div className="h-full bg-emerald-500 transition-all" style={{ width: `${expected.length ? (found.length / expected.length) * 100 : 0}%` }} />
          </div>

          <ul className="space-y-1.5">
            {rows.map((r) => {
              const extra = extras.find((x) => x.code === r.code);
              return (
                <li key={r.code} className="rounded-xl border border-light-outline-variant/70 dark:border-dark-outline-variant px-3 py-2 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[12.5px] font-semibold">{r.code}</span>
                    <span className={cn('text-[11.5px] font-semibold text-right', r.ok || extra?.moved ? 'text-emerald-600 dark:text-emerald-400' : started ? 'text-amber-600 dark:text-amber-400' : 'opacity-60')}>
                      {started ? r.result : 'A conferir'}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      value={issues[r.code] || ''}
                      onChange={(e) => setIssues((prev) => ({ ...prev, [r.code]: e.target.value }))}
                      placeholder="Irregularidade (opcional)"
                      aria-label={`Irregularidade em ${r.code}`}
                      className="flex-1 min-w-0 h-9 rounded-lg border border-light-outline-variant/60 dark:border-dark-outline-variant bg-transparent px-2.5 text-base sm:text-[12px]"
                    />
                    {extra && !extra.moved && (
                      <button type="button" onClick={() => void bring(extra)} className="h-9 px-2.5 rounded-lg border text-[12px] font-semibold shrink-0">
                        Trazer para cá
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
            {!rows.length && <li className="py-4 text-center text-sm opacity-70">Nenhum Chromebook cadastrado nesta sala.</li>}
          </ul>

          <button type="button" onClick={() => setReading(true)} className="h-12 rounded-xl bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-sm font-semibold">
            {started ? 'Continuar lendo' : 'Ler QR Codes'}
          </button>
          <button type="button" onClick={exportReport} disabled={!started} className="h-10 text-xs font-semibold disabled:opacity-40">
            Finalizar e baixar relatório (CSV)
          </button>
        </DialogContent>
      </Dialog>

      <QRCodeReader
        open={reading}
        onOpenChange={setReading}
        onScan={handleScan}
        onUndo={undo}
        existingCodes={[...found, ...extras.map((x) => x.code)]}
        title={`Ronda · ${room.name}`}
      />
    </>
  );
};
