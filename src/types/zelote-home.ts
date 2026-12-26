export type FleetSlotStatus = 'free' | 'loose' | 'use' | 'warn' | 'crit' | 'maint' | 'vago';

export type FleetFilter = 'all' | FleetSlotStatus;

export type CanvasTool = 'select' | 'pan';

export type ActivityFilter = 'all' | 'retirada' | 'devolucao' | 'dia';

export type FloorId = 'Terreo' | '1Andar' | '2Andar' | 'Subsolo';

export type FloorTab = 'all' | FloorId;

export interface RoomGeometry {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SpaceGeometry {
  w: number;
  h: number;
}

export interface BuildingPlan {
  shapes: FloorShape[];
  roomGeo: Record<string, RoomGeometry>;
  spaceGeo: Partial<Record<FloorId, SpaceGeometry>>;
  /** Ordem dos espaços em cada andar; '' representa o espaço principal. */
  areaOrder?: Partial<Record<FloorId, string[]>>;
}

export interface ActivityFeedItem {
  id: string;
  kind: 'retirada' | 'devolucao';
  chromebookId: string;
  borrowerName: string;
  borrowerRole?: string;
  /** Data/hora real do evento (ISO), usada para agrupamento e ordenação. */
  isoDate: string;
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
  area?: string | null;
  equipments: RoomFixedEquipment[];
}

export type FloorShapeKind = 'rect' | 'zone' | 'accent';

export interface FloorShape {
  id: string;
  floor: Exclude<FloorTab, 'all'>;
  label: string;
  kind: FloorShapeKind;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SchoolBrand {
  name: string;
  sub: string;
  logoUrl: string;
}
