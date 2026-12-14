export type FleetSlotStatus = 'free' | 'loose' | 'use' | 'warn' | 'crit' | 'maint' | 'vago';

export type FleetFilter = 'all' | FleetSlotStatus;

export type CanvasTool = 'select' | 'pan';

export type ActivityFilter = 'all' | 'retirada' | 'devolucao';

export type FloorTab = 'all' | 'Terreo' | '1Andar' | '2Andar' | 'Subsolo';

export interface ActivityFeedItem {
  id: string;
  kind: 'retirada' | 'devolucao';
  chromebookId: string;
  borrowerName: string;
  borrowerRole?: string;
  timestamp: string;
  relativeTime: string;
  isLate?: boolean;
}

export interface RoomFixedEquipment {
  id: string;
  chromebookId: string;
  status: 'free' | 'use' | 'warn' | 'crit' | 'maint';
  borrowerName?: string;
}

export interface BuildingRoom {
  id: string;
  name: string;
  floor: Exclude<FloorTab, 'all'>;
  equipments: RoomFixedEquipment[];
}
