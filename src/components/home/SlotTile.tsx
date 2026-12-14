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
  onClick?: () => void;
  onDragStart?: (e: React.DragEvent<HTMLButtonElement>) => void;
  onDragOver?: (e: React.DragEvent<HTMLButtonElement>) => void;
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

export const SlotTile: React.FC<SlotTileProps> = ({
  label,
  subLabel,
  status,
  title,
  selected,
  draggable,
  onClick,
  onDragStart,
  onDragOver,
  onDrop,
}) => {
  return (
    <button
      type="button"
      title={title}
      draggable={draggable}
      onClick={onClick}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={cn(
        'slot-tile font-mono text-[10.5px]',
        STATUS_CLASS[status],
        selected && 'sel-src'
      )}
    >
      <span>{status === 'vago' ? '' : label}</span>
      {subLabel && status !== 'vago' && (
        <span className="slot-sub truncate max-w-full px-0.5">{subLabel}</span>
      )}
    </button>
  );
};
