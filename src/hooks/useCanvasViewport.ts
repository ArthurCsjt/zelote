import { useState, useCallback, useRef } from 'react';
import type { CanvasTool } from '@/types/zelote-home';

interface UseCanvasViewportOptions {
  minZoom?: number;
  maxZoom?: number;
  step?: number;
  initialZoom?: number;
}

export function useCanvasViewport(options: UseCanvasViewportOptions = {}) {
  const {
    minZoom = 0.6,
    maxZoom = 1.6,
    step = 0.2,
    initialZoom = 1,
  } = options;

  const [zoom, setZoom] = useState(initialZoom);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [tool, setTool] = useState<CanvasTool>('select');
  const [isPanning, setIsPanning] = useState(false);

  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const zoomIn = useCallback(() => {
    setZoom((z) => Math.min(maxZoom, Number((z + step).toFixed(2))));
  }, [maxZoom, step]);

  const zoomOut = useCallback(() => {
    setZoom((z) => Math.max(minZoom, Number((z - step).toFixed(2))));
  }, [minZoom, step]);

  const resetView = useCallback(() => {
    setZoom(initialZoom);
    setPan({ x: 0, y: 0 });
  }, [initialZoom]);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement;
      const isInteractive = Boolean(target.closest('button, a, input, [data-no-pan="true"]'));
      if (tool !== 'pan' && isInteractive) return;
      if (tool !== 'pan' && e.button !== 1) return;

      e.currentTarget.setPointerCapture(e.pointerId);
      setIsPanning(true);
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
    },
    [pan.x, pan.y, tool]
  );

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: dragStartRef.current.panX + dx,
      y: dragStartRef.current.panY + dy,
    });
  }, []);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore if not captured
    }
    dragStartRef.current = null;
    setIsPanning(false);
  }, []);

  return {
    zoom,
    pan,
    tool,
    setTool,
    isPanning,
    isSemanticDetail: zoom >= 1.2,
    zoomIn,
    zoomOut,
    resetView,
    canvasHandlers: {
      onPointerDown: handlePointerDown,
      onPointerMove: handlePointerMove,
      onPointerUp: handlePointerUp,
      onPointerCancel: handlePointerUp,
    },
  };
}
