import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { LiquidGlassSidebar, type LiquidGlassSidebarItem } from '@/components/ui/liquid-glass-sidebar';
import {
  HOME_ANCHORS,
  HOME_MODULE_ROUTES,
  HOME_MODULES,
  HOME_RAIL_MODULES,
  type HomeModuleTarget,
} from './homeNavigation';
import { useRailOpen } from '@/lib/railState';

export type { HomeModuleTarget } from './homeNavigation';

interface FloatingPillRailProps {
  onNavigate?: (view: HomeModuleTarget) => void;
}

interface RailModuleItem {
  key: HomeModuleTarget;
  label: string;
  ariaLabel?: string;
  icon: string;
  paths: string[];
  target: HomeModuleTarget;
}

const RAIL_MODULE_ITEMS: RailModuleItem[] = HOME_RAIL_MODULES.map((target) => {
  const module = HOME_MODULES[target];
  return {
    key: target,
    label: module.label,
    ariaLabel: module.ariaLabel ?? module.label,
    icon: module.icon,
    paths: module.paths,
    target,
  };
});

type RailEntry =
  | { kind: 'anchor'; id: string; label: string; icon: string }
  | ({ kind: 'module' } & RailModuleItem);

const RAIL_ENTRIES: RailEntry[] = [
  ...HOME_ANCHORS.map((item) => ({ kind: 'anchor' as const, ...item })),
  ...RAIL_MODULE_ITEMS.map((item) => ({ kind: 'module' as const, ...item })),
];

/** Ícones preenchidos (Material Symbols FILL 1) no mesmo padrão visual da barra Liquid Glass do Agendamento */
const RailGlyph: React.FC<{ name: string }> = React.memo(({ name }) => (
  <span
    className="material-symbols-outlined leading-none"
    style={{
      fontSize: '22px',
      lineHeight: 1,
      fontVariationSettings: "'FILL' 1, 'wght' 500, 'GRAD' 0, 'opsz' 24",
    }}
    aria-hidden="true"
  >
    {name}
  </span>
));
RailGlyph.displayName = 'RailGlyph';

export const FloatingPillRail: React.FC<FloatingPillRailProps> = ({ onNavigate }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeSection, setActiveSection] = useState<string>('hero-banner');

  const currentView = new URLSearchParams(location.search).get('view');
  const isHome = location.pathname === '/' && !currentView;

  const activeModule = useMemo(() => {
    if (isHome) return null;
    const found = RAIL_ENTRIES.find(
      (entry): entry is Extract<RailEntry, { kind: 'module' }> =>
        entry.kind === 'module' && entry.paths.includes(location.pathname)
    );
    return found?.key ?? null;
  }, [isHome, location.pathname]);

  const activeId = isHome ? activeSection : activeModule;

  useEffect(() => {
    const syncScroll = () => {
      if (!isHome) return;
      const mapEl = document.getElementById('building-map');
      const y = window.scrollY || 0;
      if (mapEl && y + 180 >= mapEl.offsetTop) {
        setActiveSection('building-map');
      } else {
        setActiveSection('hero-banner');
      }
    };
    window.addEventListener('scroll', syncScroll, { passive: true });
    syncScroll();
    return () => window.removeEventListener('scroll', syncScroll);
  }, [isHome]);

  const items = useMemo<LiquidGlassSidebarItem[]>(
    () =>
      RAIL_ENTRIES.map((entry) => {
        const id = entry.kind === 'anchor' ? entry.id : entry.key;
        return {
          id,
          label: entry.label,
          ariaLabel: entry.kind === 'module' ? entry.ariaLabel || entry.label : entry.label,
          icon: <RailGlyph name={entry.icon} />,
        };
      }),
    []
  );

  const handleRailChange = useCallback(
    (id: string) => {
      try {
        if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
          navigator.vibrate(8);
        }
      } catch {
        // Ignore unsupported browsers
      }

      const entry = RAIL_ENTRIES.find((e) => (e.kind === 'anchor' ? e.id : e.key) === id);
      if (!entry) return;

      if (entry.kind === 'anchor') {
        if (!isHome) {
          navigate(entry.id === 'hero-banner' ? '/' : `/#${entry.id}`);
          return;
        }
        setActiveSection(entry.id);
        if (entry.id === 'hero-banner') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          const el = document.getElementById(entry.id);
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        return;
      }

      if (onNavigate) {
        onNavigate(entry.target);
        return;
      }
      navigate(HOME_MODULE_ROUTES[entry.target]);
    },
    [isHome, navigate, onNavigate]
  );

  const railOpen = useRailOpen();

  return (
    <div
      id="floating-pill-rail"
      className="lg-sidebar-portal fixed left-2 top-[68px] z-40 hidden lg:block"
    >
      {railOpen ? (
        <nav
          aria-label="Navegação rápida"
          className="w-52 max-h-[calc(100dvh-84px)] overflow-y-auto no-scrollbar p-1.5 rounded-3xl border border-light-outline-variant/60 dark:border-dark-outline-variant bg-light-surface-container-lowest/85 dark:bg-dark-surface-container/85 backdrop-blur-xl shadow-lg animate-in fade-in slide-in-from-left-2 duration-200"
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-current={item.id === activeId ? 'page' : undefined}
              onClick={() => handleRailChange(item.id)}
              className={`w-full h-11 px-3 flex items-center gap-3 rounded-2xl text-left text-[13px] font-medium transition-colors ${
                item.id === activeId
                  ? 'bg-light-primary/10 dark:bg-dark-primary/20 text-light-primary dark:text-dark-primary font-semibold'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
              }`}
            >
              <span className="w-6 flex justify-center shrink-0">{item.icon}</span>
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </nav>
      ) : (
        <LiquidGlassSidebar
          items={items}
          value={activeId ?? ''}
          onChange={handleRailChange}
          ariaLabel="Navegação rápida"
        />
      )}
    </div>
  );
};
