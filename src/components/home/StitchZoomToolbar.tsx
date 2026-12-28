import React, { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import type { CanvasTool } from '@/types/zelote-home';

interface StitchZoomToolbarProps {
  zoom: number;
  tool: CanvasTool;
  fullscreen?: boolean;
  onToolChange: (tool: CanvasTool) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onReset: () => void;
  simpleOnMobile?: boolean;
  onSetZoom?: (zoom: number) => void;
  onToggleFullscreen?: () => void;
  presets?: { v: number; label: string }[];
  minZoom?: number;
  maxZoom?: number;
}

const DEFAULT_PRESETS = [
  { v: 0.75, label: '75%' },
  { v: 1, label: '100% (Padrão)' },
  { v: 1.25, label: '125%' },
  { v: 1.5, label: '150%' },
];

const ICON_BTN =
  'inline-flex items-center justify-center w-11 h-11 sm:w-7 sm:h-7 rounded-xl transition-all duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/40 disabled:opacity-35 disabled:pointer-events-none';

export const StitchZoomToolbar: React.FC<StitchZoomToolbarProps> = ({
  zoom,
  tool,
  fullscreen = false,
  onToolChange,
  onZoomIn,
  onZoomOut,
  onReset,
  simpleOnMobile,
  onSetZoom,
  onToggleFullscreen,
  presets = DEFAULT_PRESETS,
  minZoom = 0.7,
  maxZoom = 1.6,
}) => {
  const [zoomMenuOpen, setZoomMenuOpen] = useState(false);
  const zoomMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (zoomMenuRef.current && !zoomMenuRef.current.contains(e.target as Node)) {
        setZoomMenuOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomMenuOpen(false);
    };
    document.addEventListener('click', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('click', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const atMin = zoom <= minZoom + 0.0001;
  const atMax = zoom >= maxZoom - 0.0001;
  const activeToolClass =
    'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary shadow-sm';
  const inactiveToolClass =
    'text-slate-600 dark:text-dark-on-surface-variant hover:text-slate-900 dark:hover:text-dark-on-surface hover:bg-white/70 dark:hover:bg-dark-surface-container-high/60';
  const ghostBtnClass =
    'text-slate-600 dark:text-dark-on-surface-variant hover:bg-slate-100 dark:hover:bg-dark-surface-container hover:text-slate-900 dark:hover:text-dark-on-surface';

  return (
    <div
      role="toolbar"
      aria-label="Controles de visualização do mapa"
      data-no-pan="true"
      className={cn(
        "inline-flex items-center gap-1 p-1.5 rounded-full bg-white/95 dark:bg-dark-surface-container-low/95 backdrop-blur-md border border-[#C9D4E4] dark:border-dark-outline-variant/80 shadow-[0_8px_28px_-6px_rgba(15,23,42,0.18),0_2px_6px_rgba(15,23,42,0.06)] dark:shadow-[0_12px_32px_-8px_rgba(0,0,0,0.65)]",
        simpleOnMobile &&
          'max-sm:flex-col max-sm:gap-0 max-sm:p-0.5 max-sm:[&_button]:!h-8 max-sm:[&_button]:!w-8 max-sm:[&_button]:!min-w-0 max-sm:[&>span]:!w-4 max-sm:[&>span]:!h-px max-sm:[&>span]:!m-0 max-sm:[&>span:first-of-type]:hidden'
      )}
    >
      {/* Ferramentas: selecionar / mover */}
      <div className={cn(simpleOnMobile && 'max-sm:hidden', "inline-flex items-center gap-0.5 p-0.5 rounded-full bg-[#EEF3F9] dark:bg-dark-surface-container border border-[#D5DEEB]/70 dark:border-dark-outline-variant/50")}>
        <button
          type="button"
          aria-pressed={tool === 'select'}
          aria-label="Modo seleção"
          title="Selecionar e arrastar blocos"
          onClick={() => onToolChange('select')}
          className={cn(ICON_BTN, tool === 'select' ? activeToolClass : inactiveToolClass)}
        >
          <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
            arrow_selector_tool
          </span>
        </button>

        <button
          type="button"
          aria-pressed={tool === 'pan'}
          aria-label="Modo mover canvas"
          title="Mover canvas (Pan)"
          onClick={() => onToolChange('pan')}
          className={cn(ICON_BTN, tool === 'pan' ? activeToolClass : inactiveToolClass)}
        >
          <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
            pan_tool
          </span>
        </button>
      </div>

      <span
        className="w-px h-3.5 mx-0.5 rounded-full bg-light-outline-variant/70 dark:bg-dark-outline-variant/70"
        aria-hidden="true"
      />

      {/* Zoom: − [100% ▾] + */}
      <button
        type="button"
        aria-label="Diminuir zoom"
        title="Diminuir zoom"
        disabled={atMin}
        onClick={onZoomOut}
        className={cn(ICON_BTN, ghostBtnClass)}
      >
        <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
          remove
        </span>
      </button>

      <div ref={zoomMenuRef} className={cn('relative', simpleOnMobile && 'max-sm:hidden')}>
        <button
          type="button"
          aria-haspopup="true"
          aria-expanded={zoomMenuOpen}
          aria-label={`Opções de zoom (${Math.round(zoom * 100)}%)`}
          title="Escolher nível de zoom"
          onClick={(e) => {
            e.stopPropagation();
            setZoomMenuOpen((v) => !v);
          }}
          className="inline-flex items-center justify-center gap-0.5 h-8 sm:h-7 min-w-[54px] sm:min-w-[56px] px-1.5 rounded-lg font-mono text-[11.5px] font-medium tabular-nums text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary/40"
        >
          <span>{Math.round(zoom * 100)}%</span>
          <span
            className={cn(
              'material-symbols-outlined text-[14px] opacity-55 transition-transform',
              zoomMenuOpen && 'rotate-180'
            )}
            aria-hidden="true"
          >
            expand_more
          </span>
        </button>

        {zoomMenuOpen && (
          <div className="absolute bottom-full right-0 mb-2.5 w-44 p-1.5 rounded-2xl bg-white dark:bg-dark-surface-container-low border border-[#C9D4E4] dark:border-dark-outline-variant/80 shadow-xl z-30">
            {presets.map((opt) => {
              const isCurrent = Math.abs(zoom - opt.v) < 0.001;
              return (
                <button
                  key={opt.v}
                  type="button"
                  onClick={() => {
                    const clamped = Math.min(maxZoom, Math.max(minZoom, opt.v));
                    onSetZoom?.(clamped);
                    setZoomMenuOpen(false);
                  }}
                  className={cn(
                    'w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left font-mono text-[11.5px] transition-colors',
                    isCurrent
                      ? 'bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary font-medium'
                      : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                  )}
                >
                  <span>{opt.label}</span>
                  {isCurrent && (
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      check
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <button
        type="button"
        aria-label="Aumentar zoom"
        title="Aumentar zoom"
        disabled={atMax}
        onClick={onZoomIn}
        className={cn(ICON_BTN, ghostBtnClass, simpleOnMobile && 'max-sm:-order-1')}
      >
        <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
          add
        </span>
      </button>

      <span
        className="w-px h-3.5 mx-0.5 rounded-full bg-light-outline-variant/70 dark:bg-dark-outline-variant/70"
        aria-hidden="true"
      />

      <button
        type="button"
        aria-label="Centralizar"
        title="Ajustar e centralizar"
        onClick={onReset}
        className={cn(ICON_BTN, ghostBtnClass)}
      >
        <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
          fit_screen
        </span>
      </button>

      {onToggleFullscreen && (
        <button
          type="button"
          aria-pressed={fullscreen}
          aria-label={fullscreen ? 'Sair da tela cheia' : 'Expandir em tela cheia'}
          title={fullscreen ? 'Sair da tela cheia' : 'Expandir em tela cheia'}
          onClick={onToggleFullscreen}
          className={cn(
            ICON_BTN,
            fullscreen
              ? 'bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary'
              : ghostBtnClass
          )}
        >
          <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
            {fullscreen ? 'fullscreen_exit' : 'fullscreen'}
          </span>
        </button>
      )}
    </div>
  );
};
