import React, { useState, useRef, useEffect, useCallback } from "react";
import "@/styles/liquid-glass-nav.css";

export interface LiquidGlassSidebarItem {
  id: string;
  label: string;
  ariaLabel?: string;
  icon: React.ReactNode;
  badge?: number;
}

export interface LiquidGlassSidebarProps {
  items?: LiquidGlassSidebarItem[];
  value?: string;
  onChange?: (id: string) => void;
  className?: string;
  ariaLabel?: string;
}

function rubberBandClamp(
  val: number,
  min: number,
  max: number,
  overscroll = 14
): number {
  if (val < min) {
    const excess = min - val;
    return min - overscroll * (1 - Math.exp(-excess / 42));
  }
  if (val > max) {
    const excess = val - max;
    return max + overscroll * (1 - Math.exp(-excess / 42));
  }
  return val;
}

/**
 * Versão vertical (sidebar) da LiquidGlassTabBar do Agendamento.
 * Mantém exatamente a mesma física, gota óptica, camadas e acessibilidade,
 * adaptando o eixo de movimento e a geometria para uma barra lateral.
 */
export function LiquidGlassSidebar({
  items = [],
  value: controlledValue,
  onChange,
  className = "",
  ariaLabel = "Navegação lateral",
}: LiquidGlassSidebarProps) {
  const [internalId, setInternalId] = useState(items[0]?.id ?? "");
  const activeId = controlledValue !== undefined ? controlledValue : internalId;
  const activeIndex = items.findIndex((item) => item.id === activeId);

  const barRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const baseLayerRef = useRef<HTMLDivElement>(null);
  const lensRef = useRef<HTMLDivElement>(null);
  const restFillRef = useRef<HTMLDivElement>(null);
  const glassShellRef = useRef<HTMLDivElement>(null);
  const blueLayerRef = useRef<HTMLDivElement>(null);

  const [hovered, setHovered] = useState<{ index: number; centerY: number } | null>(null);
  const hoverIndexRef = useRef<number | null>(null);

  const gestureRef = useRef({
    downY: 0,
    downTime: 0,
    didDrag: false,
    startCenterY: 0,
  });

  const physicsRef = useRef({
    y: 0,
    vy: 0,
    targetY: 0,
    lift: 0,
    vLift: 0,
    targetLift: 0,
    dragging: false,
    initialized: false,
    barWidth: 0,
    barHeight: 432,
    padding: 5,
    slotHeight: 0,
    reducedMotion: false,
  });

  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);
  const settleTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      physicsRef.current.reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
    }
  }, []);

  const setHover = useCallback((index: number | null) => {
    if (hoverIndexRef.current === index) return;
    hoverIndexRef.current = index;
    if (index === null) {
      setHovered(null);
      return;
    }
    const p = physicsRef.current;
    setHovered({
      index,
      centerY: p.padding + (index + 0.5) * p.slotHeight,
    });
  }, []);

  const getTabCenter = useCallback((index: number, slotH: number, pad: number) => {
    return pad + (index + 0.5) * slotH;
  }, []);

  const measureGeometry = useCallback(() => {
    const bar = barRef.current;
    if (!bar) return null;

    const rect = bar.getBoundingClientRect();
    const padding = 5;
    const barWidth = rect.width;
    const barHeight = rect.height || 432;
    const innerHeight = Math.max(0, barHeight - padding * 2);
    const slotHeight = innerHeight / Math.max(1, items.length);

    return { barWidth, barHeight, padding, slotHeight };
  }, [items.length]);

  const applyDOM = useCallback((centerY: number, vy: number, lift: number) => {
    const p = physicsRef.current;
    const lens = lensRef.current;
    const baseLayer = baseLayerRef.current;
    const restFill = restFillRef.current;
    const glassShell = glassShellRef.current;
    const blueLayer = blueLayerRef.current;

    if (!p.slotHeight || !p.barWidth || !lens) return;

    const W = p.barWidth;
    const H = p.barHeight;
    const clampedLift = Math.max(0, Math.min(1.18, lift));
    const visualLift = Math.max(0, Math.min(1, lift));

    /* Geometria adaptada ao eixo vertical:
       - repouso: a gota ocupa a célula do item (altura = slotHeight) e fica 8px mais estreita que a barra
       - elevada: cresce ao longo do movimento e "transborda" lateralmente a barra */
    const restW = W - 8;
    const restH = p.slotHeight;

    const liftedW = W + 12;
    const liftedH = p.slotHeight + 24;

    const speed = p.reducedMotion ? 0 : Math.abs(vy);
    const velNorm = Math.min(1, speed / 1150);
    const velStretchY = 1 + velNorm * 0.28 * visualLift;
    const velSquashX = 1 - velNorm * 0.14 * visualLift;

    const w = Math.max(
      restW,
      (restW + (liftedW - restW) * clampedLift) * velSquashX
    );
    const h = (restH + (liftedH - restH) * clampedLift) * velStretchY;

    const bx = W / 2 - w / 2;
    const by = centerY - h / 2;

    lens.style.opacity = "1";
    lens.style.width = `${w.toFixed(2)}px`;
    lens.style.height = `${h.toFixed(2)}px`;
    lens.style.transform = `translate3d(${bx.toFixed(2)}px, ${by.toFixed(2)}px, 0)`;

    if (restFill) {
      restFill.style.opacity = `${Math.max(0, 1 - visualLift * 1.9).toFixed(3)}`;
    }
    if (glassShell) {
      glassShell.style.opacity = `${Math.min(1, visualLift * 1.25).toFixed(3)}`;
    }

    if (blueLayer) {
      const mag = p.reducedMotion ? 1 : 1 + 0.16 * visualLift;
      const tx = w / 2 - (W / 2) * mag;
      const ty = h / 2 - centerY * mag;
      blueLayer.style.width = `${W.toFixed(2)}px`;
      blueLayer.style.height = `${H.toFixed(2)}px`;
      blueLayer.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(
        2
      )}px, 0) scale(${mag.toFixed(4)})`;
    }

    if (baseLayer) {
      const r = Math.max(0, Math.min(w, h) / 2 - 0.05);
      const x1 = bx + r;
      const x2 = Math.max(x1, bx + w - r);
      const y1 = by;
      const y2 = by + h;

      baseLayer.style.clipPath = `path(evenodd, "M -120 -120 H ${(
        W + 120
      ).toFixed(1)} V ${(H + 120).toFixed(1)} H -120 Z M ${x1.toFixed(
        2
      )} ${y1.toFixed(2)} H ${x2.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(
        2
      )} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} H ${x1.toFixed(
        2
      )} A ${r.toFixed(2)} ${r.toFixed(2)} 0 0 1 ${x1.toFixed(
        2
      )} ${y1.toFixed(2)} Z")`;
    }
  }, []);

  const startLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    lastTimeRef.current = performance.now();

    const step = (now: number) => {
      const prev = lastTimeRef.current ?? now;
      const dt = Math.min(0.032, Math.max(0.001, (now - prev) / 1000));
      lastTimeRef.current = now;

      const p = physicsRef.current;

      const posStiffness = p.dragging ? 540 : 280;
      const posDamping = p.dragging ? 31 : 20.5;

      const ay = (p.targetY - p.y) * posStiffness - p.vy * posDamping;
      p.vy += ay * dt;
      p.y += p.vy * dt;

      const liftStiffness = p.targetLift > p.lift ? 420 : 280;
      const liftDamping = p.targetLift > p.lift ? 23 : 22;

      const aLift =
        (p.targetLift - p.lift) * liftStiffness - p.vLift * liftDamping;
      p.vLift += aLift * dt;
      p.lift += p.vLift * dt;
      if (p.lift < 0) p.lift = 0;

      applyDOM(p.y, p.vy, p.lift);

      const settled =
        !p.dragging &&
        Math.abs(p.targetY - p.y) < 0.06 &&
        Math.abs(p.vy) < 0.35 &&
        Math.abs(p.targetLift - p.lift) < 0.002 &&
        Math.abs(p.vLift) < 0.015;

      if (settled) {
        p.y = p.targetY;
        p.vy = 0;
        p.lift = p.targetLift;
        p.vLift = 0;
        applyDOM(p.y, 0, p.lift);
        rafRef.current = null;
        return;
      }

      rafRef.current = requestAnimationFrame(step);
    };

    rafRef.current = requestAnimationFrame(step);
  }, [applyDOM]);

  useEffect(() => {
    const syncLayout = () => {
      const geo = measureGeometry();
      if (!geo || !geo.slotHeight) return;

      const p = physicsRef.current;
      p.barWidth = geo.barWidth;
      p.barHeight = geo.barHeight;
      p.padding = geo.padding;
      p.slotHeight = geo.slotHeight;

      // Nenhum item ativo (ex.: rota sem correspondência no menu): esconde a gota
      if (activeIndex < 0) {
        p.initialized = false;
        if (lensRef.current) lensRef.current.style.opacity = "0";
        return;
      }

      const centerY = getTabCenter(activeIndex, geo.slotHeight, geo.padding);

      if (!p.initialized) {
        p.y = centerY;
        p.targetY = centerY;
        p.initialized = true;
        applyDOM(centerY, 0, p.lift);
      } else if (!p.dragging) {
        p.targetY = centerY;
        startLoop();
      }
    };

    syncLayout();
    const ro = new ResizeObserver(syncLayout);
    if (barRef.current) ro.observe(barRef.current);
    return () => ro.disconnect();
  }, [activeIndex, applyDOM, getTabCenter, measureGeometry, startLoop]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
    };
  }, []);

  const findNearestIndex = (y: number, slotH: number, pad: number) => {
    const rawIdx = Math.round((y - pad) / Math.max(1, slotH) - 0.5);
    return Math.max(0, Math.min(items.length - 1, rawIdx));
  };

  const commitTab = (index: number, withFlight = false) => {
    const clamped = Math.max(0, Math.min(items.length - 1, index));
    const targetItem = items[clamped];
    if (!targetItem) return;

    const p = physicsRef.current;
    p.targetY = getTabCenter(clamped, p.slotHeight, p.padding);

    if (withFlight) {
      p.targetLift = 1;
      if (settleTimerRef.current !== null) {
        window.clearTimeout(settleTimerRef.current);
      }
      settleTimerRef.current = window.setTimeout(() => {
        if (!physicsRef.current.dragging) {
          physicsRef.current.targetLift = 0;
          startLoop();
        }
      }, 210);
    }

    if (controlledValue === undefined) setInternalId(targetItem.id);
    onChange?.(targetItem.id);
    startLoop();
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const bar = barRef.current;
    if (!bar) return;
    bar.setPointerCapture(e.pointerId);

    setHover(null);

    if (settleTimerRef.current !== null) {
      window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }

    const geo = measureGeometry();
    const p = physicsRef.current;
    if (geo) {
      p.barWidth = geo.barWidth;
      p.barHeight = geo.barHeight;
      p.padding = geo.padding;
      p.slotHeight = geo.slotHeight;
    }

    const rect = bar.getBoundingClientRect();
    const localY = e.clientY - rect.top;
    const touchedIdx = findNearestIndex(localY, p.slotHeight, p.padding);
    const exactCenter = getTabCenter(touchedIdx, p.slotHeight, p.padding);

    p.dragging = true;
    p.targetLift = 1;
    p.targetY = exactCenter;

    gestureRef.current = {
      downY: e.clientY,
      downTime: performance.now(),
      didDrag: false,
      startCenterY: exactCenter,
    };

    startLoop();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const p = physicsRef.current;

    if (!p.dragging) {
      // Tooltip em pílula ao passar o mouse sobre os itens
      const bar = barRef.current;
      if (!bar || !p.slotHeight) return;
      const rect = bar.getBoundingClientRect();
      const localY = e.clientY - rect.top;
      if (localY < 0 || localY > rect.height) {
        setHover(null);
        return;
      }
      const idx = findNearestIndex(localY, p.slotHeight, p.padding);
      setHover(idx);
      return;
    }

    const deltaY = e.clientY - gestureRef.current.downY;
    if (!gestureRef.current.didDrag) {
      if (Math.abs(deltaY) <= 3) return;
      gestureRef.current.didDrag = true;
      setHover(null);
    }

    const minY = getTabCenter(0, p.slotHeight, p.padding);
    const maxY = getTabCenter(items.length - 1, p.slotHeight, p.padding);

    const nextY = gestureRef.current.startCenterY + deltaY;
    p.targetY = rubberBandClamp(nextY, minY, maxY, 14);
    startLoop();
  };

  const handlePointerUp = () => {
    const p = physicsRef.current;
    if (!p.dragging) return;
    p.dragging = false;

    const elapsed = performance.now() - gestureRef.current.downTime;
    const isQuickTap = !gestureRef.current.didDrag && elapsed < 240;

    const projectedY = gestureRef.current.didDrag
      ? p.targetY + p.vy * 0.03
      : p.targetY;
    const targetIdx = findNearestIndex(projectedY, p.slotHeight, p.padding);

    if (isQuickTap) {
      commitTab(targetIdx, true);
    } else {
      p.targetLift = 0;
      commitTab(targetIdx, false);
    }
  };

  const handlePointerLeave = () => {
    if (!physicsRef.current.dragging) setHover(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (items.length === 0) return;
    const target = e.target as HTMLElement | null;
    const focusedAttr = target?.closest<HTMLElement>("[data-liquid-nav-index]")?.dataset
      .liquidNavIndex;
    const focusedIndex = focusedAttr !== undefined ? Number(focusedAttr) : null;
    const baseIndex =
      focusedIndex !== null && Number.isFinite(focusedIndex)
        ? focusedIndex
        : activeIndex >= 0
          ? activeIndex
          : 0;

    let nextIndex: number | null = null;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") {
      nextIndex = (baseIndex + 1) % items.length;
    } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
      nextIndex = (baseIndex - 1 + items.length) % items.length;
    } else if (e.key === "Home") {
      nextIndex = 0;
    } else if (e.key === "End") {
      nextIndex = items.length - 1;
    }
    if (nextIndex === null) return;

    e.preventDefault();
    commitTab(nextIndex, true);
    buttonRefs.current[nextIndex]?.focus();
  };

  const renderBadge = (badge?: number) => {
    if (!badge || badge <= 0) return null;
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1 -right-2.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#ff3b30] px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white dark:ring-[#162035] shadow-[0_2px_6px_rgba(255,59,48,0.45)]"
      >
        {badge > 9 ? "9+" : badge}
      </span>
    );
  };

  return (
    <nav aria-label={ariaLabel} className={`relative inline-flex select-none ${className}`}>
      <div
        ref={barRef}
        onKeyDown={handleKeyDown}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onContextMenu={(e) => e.preventDefault()}
        style={{ height: "min(432px, max(320px, calc(100vh - 96px)))" }}
        className="relative flex w-[56px] cursor-grab touch-none flex-col items-center rounded-full px-[5px] py-[5px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007AFF] active:cursor-grabbing"
      >
        {/* Base de Vidro Translúcido da Sidebar */}
        <div
          aria-hidden="true"
          className="lg-tab-bar-base pointer-events-none absolute inset-0 overflow-hidden rounded-full"
        >
          {/* Reflexo especular simétrico na borda da barra */}
          <div className="lg-tab-bar-specular absolute inset-0 rounded-full opacity-55" />
        </div>

        {/* Camada 1: Ícones base (recortados pela silhueta exata da bolha) */}
        <div
          ref={baseLayerRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 flex flex-col px-[5px] py-[5px]"
        >
          <div
            className="grid h-full w-full items-center"
            style={{
              gridTemplateRows: `repeat(${items.length}, minmax(0, 1fr))`,
            }}
          >
            {items.map((item, idx) => (
              <div
                key={item.id}
                className={`flex h-full min-h-0 flex-col items-center justify-center gap-[3px] transition-[color,transform] duration-150 ${
                  hovered?.index === idx && idx !== activeIndex
                    ? "scale-110 text-zinc-950 dark:text-white"
                    : "text-zinc-800/85 dark:text-zinc-300/90"
                }`}
              >
                <span className="relative flex items-center justify-center">
                  {item.icon}
                  {renderBadge(item.badge)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Camada 3: alvos reais para teclado e leitor de tela */}
        <div
          className="absolute inset-0 z-30 grid px-[5px] py-[5px]"
          style={{
            gridTemplateRows: `repeat(${items.length}, minmax(0, 1fr))`,
          }}
        >
          {items.map((item, idx) => (
            <button
              key={item.id}
              ref={(node) => {
                buttonRefs.current[idx] = node;
              }}
              type="button"
              data-liquid-nav-index={idx}
              aria-label={item.ariaLabel || item.label}
              aria-current={idx === activeIndex ? "page" : undefined}
              onClick={() => commitTab(idx, true)}
              className="h-full w-full cursor-grab rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#007AFF] active:cursor-grabbing"
            />
          ))}
        </div>

        {/* Camada 2: Gota única Liquid Glass */}
        <div
          ref={lensRef}
          aria-hidden="true"
          style={{ opacity: 0 }}
          className="pointer-events-none absolute top-0 left-0 z-20 overflow-hidden rounded-full will-change-transform"
        >
          {/* Preenchimento discreto de repouso */}
          <div
            ref={restFillRef}
            className="lg-tab-bar-rest-fill absolute inset-0 rounded-full"
          />

          {/* Camada azul ampliada centralizada na gota */}
          <div
            ref={blueLayerRef}
            style={{ transformOrigin: "0 0" }}
            className="absolute top-0 left-0 flex flex-col items-stretch py-[5px] will-change-transform"
          >
            <div
              className="grid h-full w-full items-center"
              style={{
                gridTemplateRows: `repeat(${items.length}, minmax(0, 1fr))`,
              }}
            >
              {items.map((item) => (
                <div
                  key={item.id}
                  className="flex h-full min-h-0 flex-col items-center justify-center gap-[3px] text-[#007AFF] dark:text-[#60A5FA]"
                >
                  <span className="relative flex items-center justify-center">
                    {item.icon}
                    {renderBadge(item.badge)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Casca óptica Liquid Glass com borda 100% simétrica */}
          <div
            ref={glassShellRef}
            className="lg-tab-bar-shell absolute inset-0 rounded-full opacity-0"
          >
            {/* Anel especular perfeitamente nivelado no topo e na base */}
            <div
              className="absolute inset-0 rounded-full"
              style={{
                padding: "1.5px",
                background:
                  "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(255,255,255,0.34) 48%, rgba(255,255,255,0.92) 100%)",
                WebkitMask:
                  "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
                WebkitMaskComposite: "xor",
                maskComposite: "exclude",
              }}
            />

            {/* Dispersão cromática sutil e simétrica nas curvas (topo/base no eixo vertical) */}
            <div
              className="absolute inset-0 rounded-full opacity-60"
              style={{
                padding: "2px",
                background:
                  "linear-gradient(180deg, rgba(56,189,248,0.55) 0%, transparent 18%, transparent 82%, rgba(251,146,60,0.45) 100%)",
                WebkitMask:
                  "linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)",
                WebkitMaskComposite: "xor",
                maskComposite: "exclude",
              }}
            />
          </div>
        </div>
      </div>

      {/* Tooltip em pílula lateral (apenas hover) */}
      {hovered && items[hovered.index] && (
        <div
          role="tooltip"
          className="pointer-events-none absolute left-[calc(100%+12px)] z-50 -translate-y-1/2 whitespace-nowrap rounded-lg border border-white/10 bg-[#0F1829] px-3 py-1.5 text-[11.5px] font-semibold leading-[14px] tracking-tight text-[#F8FAFC] shadow-[0_8px_24px_rgba(15,24,41,0.28)] dark:border-black/10 dark:bg-[#F1F5F9] dark:text-[#0F1829] dark:shadow-[0_8px_24px_rgba(0,0,0,0.4)]"
          style={{ top: hovered.centerY, fontFamily: '"Manrope", sans-serif' }}
        >
          {items[hovered.index].label}
        </div>
      )}
    </nav>
  );
}

export default LiquidGlassSidebar;
