import { useState, useCallback, useRef, useEffect } from 'react';
import type { CanvasTool } from '@/types/zelote-home';

interface UseCanvasViewportOptions {
  /** Permite arrastar com o dedo começando em cima de um item */
  touchPan?: boolean;
  minZoom?: number;
  maxZoom?: number;
  step?: number;
  initialZoom?: number;
}

export function useCanvasViewport(options: UseCanvasViewportOptions = {}) {
  const {
    minZoom = 0.7,
    maxZoom = 1.6,
    step = 0.15,
    initialZoom = 1,
    touchPan = false,
  } = options;

  const [zoom, setZoom] = useState(initialZoom);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [tool, setTool] = useState<CanvasTool>('select');
  const [isPanning, setIsPanning] = useState(false);
  // Toque: só vira arraste depois de alguns pixels, para o toque simples continuar abrindo a sala
  const touchPendingRef = useRef(false);
  const draggedRef = useRef(false);

  const dragStartRef = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchRef = useRef<{ initialDist: number; initialZoom: number } | null>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.1 : -0.1;
      setZoom((z) => Math.min(maxZoom, Math.max(minZoom, Number((z + delta).toFixed(2)))));
    };
    vp.addEventListener('wheel', onWheel, { passive: false });
    return () => vp.removeEventListener('wheel', onWheel);
  }, [minZoom, maxZoom]);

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
      const touch = touchPan && e.pointerType === 'touch';
      // data-no-pan="mouse" bloqueia só o mouse: com o dedo dá para arrastar começando ali
      const isInteractive = Boolean(
        target.closest(`button, a, input, [data-no-pan="true"]${touch ? '' : ', [data-no-pan="mouse"]'}`)
      );
      draggedRef.current = false;
      if (isInteractive) return;

      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // Dois dedos: pinça para zoom (mobile)
      if (pointersRef.current.size === 2) {
        for (const id of pointersRef.current.keys()) {
          try {
            e.currentTarget.setPointerCapture(id);
          } catch {
            // ignore if pointer capture is not available
          }
        }
        const [p1, p2] = Array.from(pointersRef.current.values());
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        pinchRef.current = { initialDist: dist, initialZoom: zoom };
        draggedRef.current = true;
        dragStartRef.current = null;
        setIsPanning(false);
        return;
      }
      if (pointersRef.current.size > 2) return;

      if (tool !== 'pan' && e.button !== 1 && !touch) return;

      touchPendingRef.current = touch;
      if (!touch) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore if pointer capture is not available
        }
        setIsPanning(true);
      }
      dragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
    },
    [pan.x, pan.y, tool, zoom]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (pointersRef.current.has(e.pointerId)) {
        pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      if (pinchRef.current && pointersRef.current.size >= 2) {
        const [p1, p2] = Array.from(pointersRef.current.values());
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
        const { initialDist, initialZoom } = pinchRef.current;
        if (initialDist > 0) {
          const next = (initialZoom * dist) / initialDist;
          setZoom(
            Math.min(maxZoom, Math.max(minZoom, Number(next.toFixed(2))))
          );
        }
        return;
      }

      if (!dragStartRef.current) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      if (touchPendingRef.current) {
        if (Math.hypot(dx, dy) < 8) return;
        touchPendingRef.current = false;
        draggedRef.current = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore if pointer capture is not available
        }
        setIsPanning(true);
      }
      setPan({
        x: dragStartRef.current.panX + dx,
        y: dragStartRef.current.panY + dy,
      });
    },
    [maxZoom, minZoom]
  );

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId);

    if (pinchRef.current) {
      if (pointersRef.current.size < 2) {
        pinchRef.current = null;
      }
      if (pointersRef.current.size === 0) {
        dragStartRef.current = null;
        setIsPanning(false);
      }
      return;
    }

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
    setPan,
    viewportRef,
    zoom,
    minZoom,
    maxZoom,
    setZoom,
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
      // Depois de arrastar ou usar a pinça, o clique não deve abrir a sala
      onClickCapture: (e: React.MouseEvent) => {
        if (!draggedRef.current) return;
        draggedRef.current = false;
        e.stopPropagation();
        e.preventDefault();
      },
    },
  };
}
