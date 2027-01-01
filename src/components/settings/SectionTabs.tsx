import React, { useState } from 'react';
import { cn } from '@/lib/utils';

export interface SectionTab { id: string; label: string; content?: React.ReactNode }

/** Barra de abas com sublinhado, usada nas Configurações. */
export const TabBar = ({ tabs, value, onChange }: { tabs: SectionTab[]; value: string; onChange: (id: string) => void }) => (
  <div role="tablist" className="flex gap-1 overflow-x-auto no-scrollbar border-b border-light-outline-variant/60 dark:border-dark-outline-variant">
    {tabs.map((t) => (
      <button
        key={t.id}
        type="button"
        role="tab"
        aria-selected={value === t.id}
        onClick={() => onChange(t.id)}
        className={cn(
          'zs-aba h-11 px-4 shrink-0 -mb-px border-b-2 text-sm transition-colors',
          value === t.id
            ? 'border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary font-semibold'
            : 'border-transparent opacity-65 hover:opacity-100'
        )}
      >
        {t.label}
      </button>
    ))}
  </div>
);

/** Os conteúdos ficam montados (só escondidos) para não perder o que foi digitado. */
export const SectionTabs = ({ tabs }: { tabs: SectionTab[] }) => {
  const [value, setValue] = useState(tabs[0].id);
  return (
    <div className="space-y-4">
      <TabBar tabs={tabs} value={value} onChange={setValue} />
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" hidden={value !== t.id}>
          {t.content}
        </div>
      ))}
    </div>
  );
};
