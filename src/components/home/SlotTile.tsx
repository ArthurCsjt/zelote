import React from 'react';
import { cn } from '@/lib/utils';
import type { FleetSlotStatus } from '@/types/zelote-home';

interface SlotTileProps {
  label: string;
  subLabel?: string;
  status: FleetSlotStatus;
  title?: string;
  selected?: boolean;
  draggable?: boolean;
  className?: string;
  onClick?: () => void;
  onMouseEnter?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onMouseLeave?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  onDragStart?: (e: React.DragEvent<HTMLButtonElement>) => void;
  onDragEnd?: (e: React.DragEvent<HTMLButtonElement>) => void;
  onDragOver?: (e: React.DragEvent<HTMLButtonElement>) => void;
  onDragLeave?: (e: React.DragEvent<HTMLButtonElement>) => void;
  onDrop?: (e: React.DragEvent<HTMLButtonElement>) => void;
}

const STATUS_CLASS: Record<FleetSlotStatus, string> = {
  free: 'st-free',
  loose: 'st-loose',
  use: 'st-use',
  warn: 'st-warn',
  crit: 'st-crit',
  maint: 'st-maint',
  vago: 'st-vago',
};

const STATUS_LABEL: Record<FleetSlotStatus, string> = {
  free: 'disponível no carrinho',
  loose: 'disponível fora do carrinho',
  use: 'empréstimo ativo',
  warn: 'em atraso há mais de 24 horas',
  crit: 'em atraso há mais de 48 horas',
  maint: 'em manutenção',
  vago: 'espaço vago',
};

export const SlotTile: React.FC<SlotTileProps> = ({
  label,
  subLabel,
  status,
  title,
  selected,
  draggable,
  className,
  onClick,
  onMouseEnter,
  onMouseLeave,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDragLeave,
  onDrop,
}) => {
  const ariaLabel =
    status === 'vago'
      ? 'Espaço vago'
      : `Chromebook ${label}${subLabel ? `, ${subLabel}` : ''} — ${STATUS_LABEL[status]}`;

  return (
    <button
      type="button"
      title={title}
      aria-label={ariaLabel}
      draggable={draggable}
      data-no-pan={draggable ? 'true' : undefined}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={cn(
        'slot-tile font-mono text-[10.5px]',
        draggable && 'cursor-grab active:cursor-grabbing',
        STATUS_CLASS[status],
        selected && 'sel-src',
        className
      )}
    >
      <span>{status === 'vago' ? '' : label}</span>
      {subLabel && status !== 'vago' && (
        <span className="slot-sub truncate max-w-full px-0.5">{subLabel}</span>
      )}
    </button>
  );
};
