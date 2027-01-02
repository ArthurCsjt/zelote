import React from 'react';
import { ChromebookInventory } from './ChromebookInventory';
import { UserInventory } from './UserInventory';
import { SectionTabs } from '@/components/settings/SectionTabs';
import '@/styles/zelote-settings.css';

interface InventoryHubProps {
  onBack?: () => void;
  onGenerateQrCode: (chromebookId: string) => void;
}

export function InventoryHub({ onBack, onGenerateQrCode }: InventoryHubProps) {
  return (
    <div className="zs-shell w-full mx-auto pb-24 sm:pb-8 py-2">
      <header className="mb-3 px-1">
        <h1 className="text-2xl font-bold">Inventário</h1>
        <p className="text-sm opacity-60">Equipamentos e pessoas cadastradas</p>
      </header>
      <div className="zs-corpo">
        <SectionTabs
          tabs={[
            { id: 'equipamentos', label: 'Equipamentos', content: <ChromebookInventory onBack={onBack} onGenerateQrCode={onGenerateQrCode} /> },
            { id: 'pessoas', label: 'Pessoas', content: <UserInventory /> },
          ]}
        />
      </div>
    </div>
  );
}
