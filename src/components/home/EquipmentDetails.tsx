import React, { useEffect, useState } from 'react';
import { findEquipment, findRoomName, type EquipmentRecord } from '@/services/equipmentService';

interface Props {
  code: string;
  /** Carrinho e posição, quando o aparelho está num carrinho. */
  cartLabel: string | null;
}

/** Complemento da consulta por QR: patrimônio, sala, manutenção e divergência de local. */
export const EquipmentDetails: React.FC<Props> = ({ code, cartLabel }) => {
  const [state, setState] = useState<{ loading: boolean; item: EquipmentRecord | null; room: string | null; error: boolean }>({
    loading: true, item: null, room: null, error: false,
  });

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, item: null, room: null, error: false });
    (async () => {
      try {
        const item = await findEquipment(code);
        const room = item?.room_id ? await findRoomName(item.room_id) : null;
        if (!cancelled) setState({ loading: false, item, room, error: false });
      } catch {
        if (!cancelled) setState({ loading: false, item: null, room: null, error: true });
      }
    })();
    return () => { cancelled = true; };
  }, [code]);

  const { loading, item, room, error } = state;
  if (loading) return <p role="status" className="text-[11.5px] opacity-70">Consultando o cadastro…</p>;
  if (error) return <p className="text-[11.5px] text-amber-600">Não foi possível consultar o cadastro.</p>;
  if (!item) return <p className="text-[11.5px] opacity-70">{code} não está no inventário.</p>;

  const onLoan = item.status === 'emprestado';
  const rows: [string, string | null][] = [
    ['Patrimônio', item.patrimony_number],
    ['Modelo', item.model],
    ['Sala', room],
    ['Carrinho', cartLabel],
  ];
  const warning =
    item.status === 'manutencao' ? 'Em manutenção.'
    : item.status === 'fora_uso' ? 'Marcado como fora de uso.'
    : room && cartLabel ? `Divergência: cadastrado na sala ${room}, mas está num carrinho.`
    : room && onLoan ? `Fora da sala ${room}: está emprestado.`
    : !room && !cartLabel && !onLoan ? 'Fora de carrinho e sem sala cadastrada.'
    : null;

  return (
    <div className="space-y-1.5 text-[11.5px]">
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
        {rows.filter(([, v]) => v).map(([k, v]) => (
          <React.Fragment key={k}>
            <dt className="opacity-60">{k}</dt>
            <dd className="font-semibold break-words">{v}</dd>
          </React.Fragment>
        ))}
      </dl>
      <a href={`/equipamento/${encodeURIComponent(item.chromebook_id)}`} className="flex h-11 items-center justify-center rounded-lg border border-light-outline-variant dark:border-dark-outline-variant font-semibold">
        Abrir prontuário completo
      </a>
      {warning && <p role="status" className="rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-300 px-2.5 py-1.5">{warning}</p>}
    </div>
  );
};
