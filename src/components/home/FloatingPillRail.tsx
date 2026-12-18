import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { LiquidGlassSidebar, type LiquidGlassSidebarItem } from '@/components/ui/liquid-glass-sidebar';

export type HomeModuleTarget =
  | 'loan'
  | 'return'
  | 'scheduling'
  | 'inventory'
  | 'registration'
  | 'audit'
  | 'dashboard';

interface FloatingPillRailProps {
  onNavigate?: (view: HomeModuleTarget) => void;
}

const ANCHOR_ITEMS = [
  { id: 'hero-banner', label: 'Início', icon: 'home' },
  { id: 'building-map', label: 'Chromes fixos', icon: 'map' },
];

interface RailModuleItem {
  key: string;
  label: string;
  ariaLabel?: string;
  icon: string;
  paths: string[];
  target?: HomeModuleTarget;
  route?: string;
}

const MODULE_GROUPS: RailModuleItem[][] = [
  [
    { key: 'loan', label: 'Empréstimo', icon: 'qr_code_scanner', paths: ['/emprestimos'], target: 'loan' },
    {
      key: 'return',
      label: 'Devolução',
      icon: 'assignment_return',
      paths: ['/devolucao', '/devolucoes'],
      target: 'return',
    },
    {
      key: 'scheduling',
      label: 'Agendamento',
      icon: 'calendar_month',
      paths: ['/agendamento'],
      target: 'scheduling',
    },
    {
      key: 'inventory',
      label: 'Inventário',
      icon: 'laptop_chromebook',
      paths: ['/inventario'],
      target: 'inventory',
    },
    {
      key: 'historico',
      label: 'Histórico',
      ariaLabel: 'Histórico e auditoria',
      icon: 'history',
      paths: ['/historico'],
      route: '/historico',
    },
  ],
  [
    {
      key: 'registration',
      label: 'Cadastros',
      icon: 'group',
      paths: ['/cadastros'],
      target: 'registration',
    },
    {
      key: 'audit',
      label: 'Contagem',
      icon: 'fact_check',
      paths: ['/contagem', '/auditoria'],
      target: 'audit',
    },
    {
      key: 'dashboard',
      label: 'Dashboard',
      icon: 'bar_chart',
      paths: ['/dashboard'],
      target: 'dashboard',
    },
  ],
];

type RailEntry =
  | { kind: 'anchor'; id: string; label: string; icon: string }
  | ({ kind: 'module' } & RailModuleItem);

const RAIL_ENTRIES: RailEntry[] = [
  ...ANCHOR_ITEMS.map((item) => ({ kind: 'anchor' as const, ...item })),
  ...MODULE_GROUPS.flat().map((item) => ({ kind: 'module' as const, ...item })),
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
          window.location.assign(entry.id === 'hero-banner' ? '/' : `/#${entry.id}`);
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

      if (entry.route) {
        navigate(entry.route);
        return;
      }
      if (!entry.target) return;

      if (onNavigate) {
        onNavigate(entry.target);
        return;
      }
      const routeMap: Record<HomeModuleTarget, string> = {
        loan: '/emprestimos',
        return: '/devolucao',
        scheduling: '/agendamento',
        inventory: '/inventario',
        registration: '/cadastros',
        audit: '/contagem',
        dashboard: '/dashboard',
      };
      navigate(routeMap[entry.target]);
    },
    [isHome, navigate, onNavigate]
  );

  return (
    <nav
      id="floating-pill-rail"
      aria-label="Navegação rápida"
      className="lg-sidebar-portal fixed left-2 top-[68px] z-40 hidden lg:block"
    >
      <LiquidGlassSidebar
        items={items}
        value={activeId ?? ''}
        onChange={handleRailChange}
        ariaLabel="Navegação rápida"
      />
    </nav>
  );
};
