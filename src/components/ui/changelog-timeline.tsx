"use client";

import * as React from "react";
import { ChevronDown, Pin, X } from "lucide-react";

export type ChangelogCategory = "new" | "improved" | "fixed";

export interface ChangelogEntry {
  id: string;
  /** ISO date, e.g. "2026-10-04". */
  date: string;
  category: ChangelogCategory;
  title: string;
  summary?: string;
  href?: string;
}

export interface ChangelogStatus {
  commit?: string;
  /** Branch or tag, shown as ref@commit. */
  ref?: string;
  deployedAt?: string | Date;
  note?: React.ReactNode;
}

type DivProps = React.ComponentPropsWithRef<"div">;
type ContainerProps = { [Key in keyof DivProps as Key extends "title" ? never : Key]: DivProps[Key] };

export type ChangelogTimelineProps = ContainerProps & {
  entries: ChangelogEntry[];
  title?: React.ReactNode;
  status?: ChangelogStatus;
  /** Rows before the list scrolls; half of the next headline remains visible. */
  visibleEntries?: number;
  historyHref?: string;
  historyLabel?: string;
  /** Ação no rodapé (ex.: "Ver tudo"). Tem prioridade sobre historyHref. */
  onHistoryClick?: () => void;
  /** Controles opcionais exibidos dentro do card, abaixo do cabeçalho. */
  filters?: React.ReactNode;
  headerExtra?: React.ReactNode;
  onClose?: () => void;
  expandOnHover?: boolean;
  expanded?: string | null;
  defaultExpanded?: string | null;
  onExpandedChange?: (id: string | null) => void;
  /** A pinned row holds the single expansion until unpinned. */
  pinned?: string | null;
  defaultPinned?: string | null;
  onPinnedChange?: (id: string | null) => void;
};

const CATEGORY = {
  new: { label: "devolvido", mark: "+", chip: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400", color: "#146C3B" },
  improved: { label: "retirado", mark: "~", chip: "border-blue-500/30 bg-blue-500/10 text-blue-600 dark:text-blue-400", color: "#1B3ECF" },
  fixed: { label: "avaria", mark: "!", chip: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400", color: "#BA1A1A" },
} as const;

const MONTH_LABEL = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

function relativeTime(value: string | Date, now: number) {
  const then = typeof value === "string" ? Date.parse(value) : value.getTime();
  if (Number.isNaN(then)) return null;
  const minutes = Math.max(0, Math.round((now - then) / 60000));
  if (minutes < 60) return `${minutes}m atrás`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours}h atrás` : `${Math.round(hours / 24)}d atrás`;
}

function useNow(enabled: boolean) {
  const [now, setNow] = React.useState(0);
  React.useEffect(() => {
    if (!enabled) return;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 60_000);
    return () => window.clearInterval(timer);
  }, [enabled]);
  return now;
}

export function ChangelogTimeline({
  entries,
  title = "Atividade recente",
  status,
  visibleEntries = 5,
  historyHref,
  historyLabel = "Histórico completo",
  onHistoryClick,
  filters,
  headerExtra,
  onClose,
  expandOnHover = true,
  expanded,
  defaultExpanded = null,
  onExpandedChange,
  pinned,
  defaultPinned = null,
  onPinnedChange,
  ref,
  className,
  ...rest
}: ChangelogTimelineProps) {
  const [localExpanded, setLocalExpanded] = React.useState(defaultExpanded ?? defaultPinned);
  const [localPinned, setLocalPinned] = React.useState(defaultPinned);
  const [layout, setLayout] = React.useState({ top: 0, height: 0, start: 0, length: 0, maxHeight: undefined as number | undefined });
  const stageRef = React.useRef(null as HTMLDivElement | null);
  const listRef = React.useRef(null as HTMLOListElement | null);
  const hoverFrame = React.useRef(0);
  const leaveTimer = React.useRef(0);
  const pendingHover = React.useRef(null as string | null);
  const titleId = React.useId();
  const idPrefix = React.useId();
  const now = useNow(Boolean(status?.deployedAt));
  const sorted = React.useMemo(() => entries.slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)), [entries]);
  const requestedExpanded = expanded === undefined ? localExpanded : expanded;
  const activeId = sorted.some((entry) => entry.id === requestedExpanded) ? requestedExpanded : null;
  const requestedPin = pinned === undefined ? localPinned : pinned;
  const pinnedId = requestedPin === activeId ? activeId : null;
  const activeEntry = sorted.find((entry) => entry.id === activeId);
  const deployed = status?.deployedAt && now ? relativeTime(status.deployedAt, now) : null;
  const count = Number.isFinite(visibleEntries) ? Math.max(1, Math.floor(visibleEntries)) : 5;

  const updateExpanded = (id: string | null) => {
    if (id === activeId) return;
    if (expanded === undefined) setLocalExpanded(id);
    onExpandedChange?.(id);
  };
  const updatePinned = (id: string | null) => {
    if (pinned === undefined) setLocalPinned(id);
    onPinnedChange?.(id);
  };
  const actions = React.useRef({ updateExpanded, pinnedId, expandOnHover });
  React.useLayoutEffect(() => {
    actions.current = { updateExpanded, pinnedId, expandOnHover };
  });

  const cancelPending = () => {
    window.clearTimeout(leaveTimer.current);
    window.cancelAnimationFrame(hoverFrame.current);
    hoverFrame.current = 0;
  };
  const preview = (id: string) => {
    window.clearTimeout(leaveTimer.current);
    if (!expandOnHover || pinnedId) return;
    pendingHover.current = id;
    if (hoverFrame.current) return;
    hoverFrame.current = window.requestAnimationFrame(() => {
      hoverFrame.current = 0;
      if (actions.current.expandOnHover && !actions.current.pinnedId) actions.current.updateExpanded(pendingHover.current);
    });
  };
  const leave = () => {
    window.cancelAnimationFrame(hoverFrame.current);
    hoverFrame.current = 0;
    window.clearTimeout(leaveTimer.current);
    leaveTimer.current = window.setTimeout(() => {
      const focused = listRef.current?.querySelector(":focus-visible");
      if (!actions.current.pinnedId && !focused) actions.current.updateExpanded(null);
    }, window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 120);
  };
  const togglePin = (id: string) => {
    cancelPending();
    const next = pinnedId === id ? null : id;
    updatePinned(next);
    updateExpanded(next);
  };

  React.useEffect(
    () => () => {
      window.clearTimeout(leaveTimer.current);
      window.cancelAnimationFrame(hoverFrame.current);
    },
    []
  );

  React.useLayoutEffect(() => {
    const stage = stageRef.current;
    const list = listRef.current;
    if (!stage || !list) return;
    let frame = 0;
    let live = true;
    const rows = Array.from(list.querySelectorAll("[data-entry]")) as HTMLLIElement[];
    const measure = () => {
      frame = 0;
      if (!live) return;
      const origin = stage.getBoundingClientRect().top;
      const firstNode = rows[0]?.querySelector("[data-node]")?.getBoundingClientRect();
      const lastNode = rows.at(-1)?.querySelector("[data-node]")?.getBoundingClientRect();
      const activeIndex = rows.findIndex((item) => item.dataset.entryId === activeId);
      const activeRow = rows[activeIndex];
      const row = activeRow?.getBoundingClientRect();
      const bodyHeight = activeRow?.querySelector("[data-entry-body]")?.getBoundingClientRect().height ?? 0;
      const fullHeight = activeRow?.querySelector("[data-entry-copy]")?.getBoundingClientRect().height ?? 0;
      const precedingHeight = rows
        .slice(0, Math.max(0, activeIndex))
        .reduce((height, item) => height + (item.querySelector("[data-entry-body]")?.getBoundingClientRect().height ?? 0), 0);
      const peek = rows[count];
      const peekBox = peek?.getBoundingClientRect();
      const peekHeader = peek?.querySelector("[data-entry-trigger]")?.getBoundingClientRect();
      const next = {
        top: row ? row.top - origin - precedingHeight : 0,
        height: row ? row.height - bodyHeight + fullHeight : 0,
        start: firstNode ? firstNode.top + firstNode.height / 2 - origin : 0,
        length: firstNode && lastNode ? lastNode.top + lastNode.height / 2 - firstNode.top - firstNode.height / 2 : 0,
        maxHeight: peekBox && peekHeader ? peekBox.top - origin + peekHeader.height / 2 : undefined,
      };
      setLayout((previous) =>
        Object.keys(next).every((key) => previous[key as keyof typeof next] === next[key as keyof typeof next])
          ? previous
          : next
      );
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    measure();
    const observer = new ResizeObserver(schedule);
    observer.observe(stage);
    rows.forEach((row) => observer.observe(row));
    document.fonts?.ready.then(schedule).catch(() => undefined);
    return () => {
      live = false;
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [activeId, entries, count]);

  let lastMonth = "";
  return (
    <div
      {...rest}
      ref={ref}
      role="region"
      aria-labelledby={titleId}
      data-slot="changelog-timeline"
      data-expanded={activeId ?? ""}
      data-pinned={pinnedId ?? ""}
      data-autoplay="false"
      className={cx(
        "flex w-full flex-col xl:min-h-0 xl:flex-1 xl:overflow-hidden rounded-2xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface shadow-sm",
        className
      )}
    >
      <style>{`
        @keyframes changelog-node-breathe { 0%,100% { transform:scale(1); opacity:.55 } 50% { transform:scale(1.35); opacity:1 } }
        @keyframes changelog-node-ripple { 0% { transform:scale(.8); opacity:.8 } 100% { transform:scale(3.2); opacity:0 } }
        [data-slot="changelog-timeline"] [data-idle-pulse="true"],
        [data-slot="changelog-timeline"] [data-live-pulse] { animation:changelog-node-breathe 2.4s ease-in-out infinite; }
        [data-slot="changelog-timeline"] [data-node-ripple] { animation:changelog-node-ripple 500ms ease-out both; }
        [data-slot="changelog-timeline"] [data-entry-body] { display:grid; grid-template-rows:0fr; transition:grid-template-rows 240ms ease-out; }
        [data-slot="changelog-timeline"] [data-entry-body][data-open="true"] { grid-template-rows:1fr; }
        [data-slot="changelog-timeline"] [data-rail-highlight] { transition:transform 300ms ease-out, background-color 300ms ease-out, opacity 160ms ease-out; }
        [data-slot="changelog-timeline"] [data-node-core] { transition:transform 240ms ease-out; }
        @media (min-width: 1280px) {
          #recent-activity:has(> [data-slot="changelog-timeline"]) { flex:1; min-height:0; overflow:hidden; }
          aside:has(> #recent-activity) { min-height:0; }
          [data-slot="changelog-timeline"] [data-list-viewport] { max-height:none !important; flex-basis:0; }
        }
        @media (prefers-reduced-motion: reduce) {
          [data-slot="changelog-timeline"] *, [data-slot="changelog-timeline"] *::before, [data-slot="changelog-timeline"] *::after { animation:none !important; transition:none !important; }
          [data-slot="changelog-timeline"] [data-node-ripple] { opacity:0; }
        }
      `}</style>

      <div className="flex shrink-0 items-center justify-between gap-3 px-4 pt-3.5 pb-2">
        <h2 id={titleId} className="font-headline text-[17px] font-bold tracking-tight whitespace-nowrap">
          {title}
        </h2>
        {headerExtra && <div className="ml-auto min-w-0">{headerExtra}</div>}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" />
          </button>
        )}
      </div>

      {status && (
        <div className="shrink-0 px-4 pb-1.5">
          <div
            data-live-status
            className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
          >
            <span className="inline-flex items-center gap-1.5">
              <span data-live-pulse aria-hidden="true" className="size-1.5 rounded-full bg-success" />
              <span className="font-medium text-light-on-surface dark:text-dark-on-surface">ao vivo</span>
            </span>
            {status.commit && (
              <>
                <span aria-hidden="true">/</span>
                <span>{status.ref ? `${status.ref}@` : ""}{status.commit}</span>
              </>
            )}
            {deployed && (
              <>
                <span aria-hidden="true">·</span>
                <span>{deployed}</span>
              </>
            )}
            {status.note && (
              <>
                <span aria-hidden="true">·</span>
                <span>{status.note}</span>
              </>
            )}
          </div>
        </div>
      )}

      {filters && <div className="shrink-0 px-4 pb-2">{filters}</div>}

      <div data-list-viewport className="flex-1 min-h-0 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style={{ maxHeight: layout.maxHeight }}>
        <div ref={stageRef} data-rail-stage className="relative px-4 pb-2">
          <span
            data-rail-base
            aria-hidden="true"
            className="pointer-events-none absolute left-[25px] w-0.5 bg-light-outline-variant/60 dark:bg-dark-outline-variant/60"
            style={{ top: layout.start, height: layout.length }}
          />
          <span
            data-rail-highlight
            aria-hidden="true"
            className="pointer-events-none absolute left-[24.5px] top-0 z-[1] h-px w-[3px] origin-top rounded-full"
            style={{
              transform: `translateY(${layout.top}px) scaleY(${layout.height})`,
              backgroundColor: activeEntry ? CATEGORY[activeEntry.category].color : "#1B3ECF",
              opacity: activeId ? 1 : 0,
            }}
          />
          <ol
            ref={listRef}
            data-entry-list
            onPointerMove={(event) => {
              if (event.pointerType === "touch") return;
              const target = (event.target as Element).closest("[data-entry]") as HTMLElement | null;
              if (target?.dataset.entryId) preview(target.dataset.entryId);
              else window.clearTimeout(leaveTimer.current);
            }}
            onPointerEnter={() => window.clearTimeout(leaveTimer.current)}
            onPointerLeave={leave}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) leave();
            }}
          >
            {sorted.map((entry, index) => {
              const month = entry.date.slice(0, 7);
              const showMonth = month !== lastMonth;
              lastMonth = month;
              const date = new Date(`${entry.date.slice(0, 10)}T00:00:00Z`);
              const monthLabel = Number.isNaN(date.getTime()) ? month : MONTH_LABEL.format(date);
              const category = CATEGORY[entry.category];
              const open = activeId === entry.id;
              const isPinned = pinnedId === entry.id;
              const bodyId = `${idPrefix}-body-${index}`;
              const triggerId = `${idPrefix}-trigger-${index}`;
              return (
                <React.Fragment key={entry.id}>
                  {showMonth && (
                    <li data-month className="flex h-5 items-center pl-9 font-mono text-[9px] uppercase tracking-[0.16em] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {monthLabel}
                    </li>
                  )}
                  <li
                    data-entry
                    data-entry-id={entry.id}
                    data-category={entry.category}
                    data-open={open}
                    className={cx(
                      "relative rounded-lg transition-colors duration-200 motion-reduce:transition-none",
                      open && "bg-light-surface-container-low/80 dark:bg-dark-surface-container/80"
                    )}
                  >
                    <button
                      type="button"
                      id={triggerId}
                      data-entry-trigger={entry.id}
                      aria-expanded={open}
                      aria-pressed={isPinned}
                      aria-controls={bodyId}
                      title={entry.title}
                      onFocus={() => {
                        window.clearTimeout(leaveTimer.current);
                        if (!pinnedId) updateExpanded(entry.id);
                      }}
                      onClick={() => togglePin(entry.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          event.preventDefault();
                          cancelPending();
                          updatePinned(null);
                          updateExpanded(null);
                          return;
                        }
                        const direction = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
                        if (!direction && event.key !== "Home" && event.key !== "End") return;
                        event.preventDefault();
                        const buttons = Array.from(listRef.current?.querySelectorAll("[data-entry-trigger]") ?? []) as HTMLButtonElement[];
                        const next =
                          event.key === "Home"
                            ? 0
                            : event.key === "End"
                              ? buttons.length - 1
                              : (index + direction + buttons.length) % buttons.length;
                        buttons[next]?.focus();
                      }}
                      className="grid min-h-8 w-full grid-cols-[20px_38px_68px_minmax(0,1fr)_14px] items-center gap-2 rounded-lg pr-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                    >
                      <span
                        data-node
                        aria-hidden="true"
                        className="relative z-10 flex size-5 items-center justify-center"
                        style={{ color: open ? category.color : "var(--color-muted-foreground, #737780)" }}
                      >
                        {open && <span key={entry.id} data-node-ripple className="absolute size-3 rounded-full border border-current opacity-0" />}
                        <span
                          data-node-core
                          data-idle-pulse={index === 0 && !activeId ? "true" : undefined}
                          className="relative size-2 rounded-full bg-current ring-[3px] ring-light-surface-container-lowest dark:ring-dark-surface-container-low"
                          style={{ transform: open ? "scale(1.4)" : "scale(1)", opacity: open ? 1 : 0.45 }}
                        />
                      </span>
                      <time dateTime={entry.date} className="font-mono text-[10px] tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {entry.date.slice(5, 10).replace("-", "/")}
                      </time>
                      <span
                        className={cx(
                          "justify-self-start whitespace-nowrap rounded border px-1 py-px font-mono text-[9px] font-medium lowercase",
                          open
                            ? category.chip
                            : "border-light-outline-variant/60 dark:border-dark-outline-variant/60 bg-light-surface-container/60 dark:bg-dark-surface-container/60 text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        )}
                      >
                        {category.mark} {category.label}
                      </span>
                      <span className={cx("truncate text-[12px] leading-5", open ? "font-semibold" : "font-medium opacity-85")}>
                        {entry.title}
                      </span>
                      {isPinned ? (
                        <Pin data-pin-mark aria-label="Fixado" className="size-3" />
                      ) : (
                        <ChevronDown
                          aria-hidden="true"
                          className={cx("size-3 opacity-60 transition-transform duration-200 motion-reduce:transition-none", open && "rotate-180")}
                        />
                      )}
                    </button>
                    <div id={bodyId} role="region" aria-labelledby={triggerId} aria-hidden={!open} data-entry-body data-open={open}>
                      <div className="min-h-0 overflow-hidden">
                        <div data-entry-copy className="pb-3 pl-9 pr-5 pt-0.5">
                          {entry.summary && (
                            <p className="text-xs leading-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {entry.summary}
                            </p>
                          )}
                          {!entry.summary && (
                            <p className="text-xs leading-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              {entry.title}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </li>
                </React.Fragment>
              );
            })}
          </ol>
          {sorted.length === 0 && (
            <p className="px-4 py-8 text-center text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Nenhuma movimentação registrada.
            </p>
          )}
        </div>
      </div>

      {(historyHref || onHistoryClick) && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 px-4 py-2">
          <span className="text-left text-[10px] text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80">
            {pinnedId ? "Fixado · clique novamente para soltar" : "Passe o mouse · clique para fixar"}
          </span>
          {onHistoryClick ? (
            <button
              type="button"
              onClick={onHistoryClick}
              className="ml-auto inline-flex items-center gap-1 rounded text-[11.5px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary hover:underline underline-offset-2"
            >
              {historyLabel}
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          ) : (
            <a
              href={historyHref}
              className="ml-auto inline-flex items-center gap-1 rounded text-[11.5px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary hover:underline underline-offset-2"
            >
              {historyLabel}
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                arrow_forward
              </span>
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export default ChangelogTimeline;
