import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

export type HomeModuleTarget =
  | 'loan'
  | 'return'
  | 'scheduling'
  | 'inventory'
  | 'registration'
  | 'audit'
  | 'dashboard';

interface FloatingPillRailProps {
  onNavigate: (view: HomeModuleTarget) => void;
}

const SECTION_ITEMS = [
  { id: 'hero-banner', label: 'Início', icon: 'home' },
  { id: 'fleet', label: 'Carrinhos', icon: 'charging_station' },
  { id: 'recent-activity', label: 'Atividade', icon: 'history' },
  { id: 'building-map', label: 'Salas', icon: 'apartment' },
];

const MODULE_ITEMS: { target: HomeModuleTarget; label: string; icon: string }[] = [
  { target: 'loan', label: 'Empréstimo', icon: 'qr_code_scanner' },
  { target: 'return', label: 'Devolução', icon: 'assignment_return' },
  { target: 'scheduling', label: 'Agendamento', icon: 'calendar_month' },
  { target: 'inventory', label: 'Inventário', icon: 'laptop_chromebook' },
  { target: 'registration', label: 'Cadastros', icon: 'group_add' },
  { target: 'audit', label: 'Contagem', icon: 'fact_check' },
  { target: 'dashboard', label: 'Dashboard', icon: 'analytics' },
];

export const FloatingPillRail: React.FC<FloatingPillRailProps> = ({ onNavigate }) => {
  const [activeSection, setActiveSection] = useState<string>('hero-banner');

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: '-20% 0px -60% 0px', threshold: 0.05 }
    );

    SECTION_ITEMS.forEach((item) => {
      const el = document.getElementById(item.id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <aside
      aria-label="Navegação rápida do balcão"
      className="hidden lg:flex fixed left-4 top-24 z-30 flex-col items-center gap-2 rounded-full border border-[#C2C6D0] dark:border-[#3A3A42] bg-white/85 dark:bg-[#1A1C1F]/85 backdrop-blur-md p-1.5 shadow-lg"
    >
      {SECTION_ITEMS.map((item) => {
        const isActive = activeSection === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => scrollToSection(item.id)}
            title={item.label}
            className={cn(
              'group relative flex h-10 w-10 items-center justify-center rounded-full transition-all',
              isActive
                ? 'bg-[#1B3ECF] text-white shadow-sm'
                : 'text-[#42474F] dark:text-[#C2C6D0] hover:bg-[#EEEDF2] dark:hover:bg-[#282A2D]'
            )}
          >
            <span className="material-symbols-outlined text-[20px]">{item.icon}</span>
            <span className="pointer-events-none absolute left-12 whitespace-nowrap rounded-md bg-[#1A1C1F] px-2.5 py-1 text-xs font-semibold text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
              {item.label}
            </span>
          </button>
        );
      })}

      <div className="my-1 h-px w-6 bg-[#C2C6D0] dark:bg-[#3A3A42]" />

      {MODULE_ITEMS.map((mod) => (
        <button
          key={mod.target}
          type="button"
          onClick={() => onNavigate(mod.target)}
          title={mod.label}
          className="group relative flex h-9 w-9 items-center justify-center rounded-full text-[#42474F] dark:text-[#C2C6D0] hover:bg-[#EEEDF2] dark:hover:bg-[#282A2D] hover:text-[#1B3ECF] dark:hover:text-[#A1C9FE] transition-colors"
        >
          <span className="material-symbols-outlined text-[19px]">{mod.icon}</span>
          <span className="pointer-events-none absolute left-12 whitespace-nowrap rounded-md bg-[#1A1C1F] px-2.5 py-1 text-xs font-semibold text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
            {mod.label}
          </span>
        </button>
      ))}
    </aside>
  );
};
