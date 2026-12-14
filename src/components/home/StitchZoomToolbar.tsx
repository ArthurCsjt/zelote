import React from 'react';
import { cn } from '@/lib/utils';
import type { CanvasTool } from '@/types/zelote-home';

interface StitchZoomToolbarProps {
  zoom: number;
  tool: CanvasTool;
  onToolChange: (tool: CanvasTool) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
}

export const StitchZoomToolbar: React.FC<StitchZoomToolbarProps> = ({
  zoom,
  tool,
  onToolChange,
  onZoomIn,
  onZoomOut,
  onReset,
}) => {
  return (
    <div
      data-no-pan="true"
      className="inline-flex items-center gap-1 rounded-lg border border-[#C2C6D0] dark:border-[#3A3A42] bg-white/95 dark:bg-[#1E2023]/95 backdrop-blur-sm p-1 shadow-sm"
    >
      <button
        type="button"
        onClick={() => onToolChange('select')}
        title="Selecionar"
        className={cn(
          'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
          tool === 'select'
            ? 'bg-[#1B3ECF] text-white'
            : 'text-[#42474F] dark:text-[#C2C6D0] hover:bg-[#EEEDF2] dark:hover:bg-[#282A2D]'
        )}
      >
        <span className="material-symbols-outlined text-[16px]">arrow_selector_tool</span>
      </button>
      <button
        type="button"
        onClick={() => onToolChange('pan')}
        title="Mover canvas"
        className={cn(
          'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
          tool === 'pan'
            ? 'bg-[#1B3ECF] text-white'
            : 'text-[#42474F] dark:text-[#C2C6D0] hover:bg-[#EEEDF2] dark:hover:bg-[#282A2D]'
        )}
      >
        <span className="material-symbols-outlined text-[16px]">pan_tool</span>
      </button>

      <div className="mx-0.5 h-4 w-px bg-[#C2C6D0] dark:bg-[#3A3A42]" />

      <button
        type="button"
        onClick={onZoomOut}
        title="Diminuir zoom"
        className="flex h-7 w-7 items-center justify-center rounded-md text-[#42474F] dark:text-[#C2C6D0] hover:bg-[#EEEDF2] dark:hover:bg-[#282A2D]"
      >
        <span className="material-symbols-outlined text-[16px]">remove</span>
      </button>
      <span className="min-w-[42px] text-center font-mono text-[11px] font-semibold text-[#1A1C1F] dark:text-[#E2E2E6]">
        {Math.round(zoom * 100)}%
      </span>
      <button
        type="button"
        onClick={onZoomIn}
        title="Aumentar zoom"
        className="flex h-7 w-7 items-center justify-center rounded-md text-[#42474F] dark:text-[#C2C6D0] hover:bg-[#EEEDF2] dark:hover:bg-[#282A2D]"
      >
        <span className="material-symbols-outlined text-[16px]">add</span>
      </button>
      <button
        type="button"
        onClick={onReset}
        title="Resetar visualização"
        className="flex h-7 w-7 items-center justify-center rounded-md text-[#42474F] dark:text-[#C2C6D0] hover:bg-[#EEEDF2] dark:hover:bg-[#282A2D]"
      >
        <span className="material-symbols-outlined text-[16px]">center_focus_strong</span>
      </button>
    </div>
  );
};
