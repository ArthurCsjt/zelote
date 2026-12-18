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
  return (
    <button
      type="button"
      title={title}
      draggable={draggable}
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
