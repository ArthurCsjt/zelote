export type CartSlotState =
  | 'free'
  | 'loose'
  | 'use'
  | 'warn'
  | 'crit'
  | 'maint'
  | 'vago';

export type CartKind = 'cart' | 'space';

export interface CartRecord {
  id: string;
  code: string;
  name: string;
  shelves: number;
  per_shelf: number;
  is_active: boolean;
  kind?: CartKind;
  /** Onde o carrinho fica, ex.: "Sala Google" */
  location?: string | null;
  created_at?: string;
}

export interface CartChromebookItem {
  id: string;
  chromebook_id: string;
  model?: string | null;
  status: string;
  cart_id: string | null;
  cart_slot: number | null;
  state: CartSlotState;
  borrower_name?: string | null;
  hours_out?: number | null;
}

export interface CartWithSlots extends CartRecord {
  slots: (CartChromebookItem | null)[];
}

export interface CartSlotItem {
  cartId: string;
  slotIndex: number;
  status: CartSlotState;
  chromebook?: CartChromebookItem;
}

export interface CartStateCounts {
  free: number;
  loose: number;
  use: number;
  warn: number;
  crit: number;
  maint: number;
  vago: number;
  totalCarts: number;
  totalSlots: number;
  occupiedSlots: number;
}

export interface CartsSnapshot {
  carts: CartWithSlots[];
  looseItems: CartChromebookItem[];
  spaces?: CartWithSlots[];
  counts: CartStateCounts;
}
