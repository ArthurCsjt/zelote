import { supabase } from '@/integrations/supabase/client';
import logger from '@/utils/logger';
import type {
  CartChromebookItem,
  CartRecord,
  CartSlotState,
  CartStateCounts,
  CartWithSlots,
  CartsSnapshot,
} from '@/types/carts';

const EMPTY_SNAPSHOT: CartsSnapshot = {
  carts: [],
  looseItems: [],
  counts: {
    free: 0,
    loose: 0,
    use: 0,
    warn: 0,
    crit: 0,
    maint: 0,
    vago: 0,
    totalCarts: 0,
    totalSlots: 0,
    occupiedSlots: 0,
  },
};

export async function fetchCartsWithSlots(): Promise<CartsSnapshot> {
  try {
    const [cartsRes, chromebooksRes, loansRes] = await Promise.all([
      (supabase.from as any)('carts')
        .select('*')
        .eq('is_active', true)
        .order('code', { ascending: true }),
      (supabase.from as any)('chromebooks')
        .select('id, chromebook_id, model, status, cart_id, cart_slot')
        .order('chromebook_id', { ascending: true }),
      (supabase.from as any)('loans')
        .select('chromebook_id, student_name, loan_date')
        .is('return_date', null),
    ]);

    const defaultCarts: CartRecord[] = [
      { id: 'virtual-ct-101', code: 'CT-101', name: 'Carrinho A', shelves: 2, per_shelf: 18, is_active: true },
      { id: 'virtual-ct-102', code: 'CT-102', name: 'Carrinho B', shelves: 2, per_shelf: 18, is_active: true },
      { id: 'virtual-ct-103', code: 'CT-103', name: 'Carrinho C', shelves: 2, per_shelf: 18, is_active: true },
    ];

    const cartsData: CartRecord[] =
      !cartsRes.error && cartsRes.data && cartsRes.data.length > 0
        ? (cartsRes.data as CartRecord[])
        : defaultCarts;
    const isVirtualMode = !!cartsRes.error || !cartsRes.data || cartsRes.data.length === 0;
    const chromebooksData = (chromebooksRes.data || []) as Array<{
      id: string;
      chromebook_id: string;
      model?: string | null;
      status: string;
      cart_id?: string | null;
      cart_slot?: number | null;
    }>;
    const activeLoans = (loansRes.data || []) as Array<{
      chromebook_id: string;
      student_name?: string | null;
      loan_date: string;
    }>;

    const loanMap = new Map<string, { borrower: string; hours: number }>();
    const nowMs = Date.now();
    for (const loan of activeLoans) {
      const hours = Math.max(0, Math.floor((nowMs - new Date(loan.loan_date).getTime()) / 3600000));
      loanMap.set(loan.chromebook_id, {
        borrower: loan.student_name || 'Em uso',
        hours,
      });
    }

    const counts: CartStateCounts = {
      free: 0,
      loose: 0,
      use: 0,
      warn: 0,
      crit: 0,
      maint: 0,
      vago: 0,
      totalCarts: cartsData.length,
      totalSlots: 0,
      occupiedSlots: 0,
    };

    const cartsMap = new Map<string, CartWithSlots>();
    for (const c of cartsData) {
      const total = c.shelves * c.per_shelf;
      counts.totalSlots += total;
      cartsMap.set(c.id, {
        ...c,
        slots: new Array(total).fill(null),
      });
    }

    const looseItems: CartChromebookItem[] = [];
    const cartsArray = Array.from(cartsMap.values());
    let nextAutoCartIdx = 0;
    let nextAutoSlotIdx = 0;

    for (const cb of chromebooksData) {
      const activeLoan = loanMap.get(cb.id);
      let state: CartSlotState = 'loose';

      if (cb.status === 'manutencao') {
        state = 'maint';
      } else if (cb.status === 'emprestado' || activeLoan) {
        const hrs = activeLoan?.hours ?? 0;
        state = hrs > 48 ? 'crit' : hrs >= 24 ? 'warn' : 'use';
      } else if (cb.cart_id || isVirtualMode) {
        state = 'free';
      } else {
        state = 'loose';
      }

      const item: CartChromebookItem = {
        id: cb.id,
        chromebook_id: cb.chromebook_id,
        model: cb.model,
        status: cb.status,
        cart_id: cb.cart_id ?? null,
        cart_slot: cb.cart_slot ?? null,
        state,
        borrower_name: activeLoan?.borrower ?? null,
        hours_out: activeLoan?.hours ?? null,
      };

      const targetCart = cb.cart_id ? cartsMap.get(cb.cart_id) : undefined;
      if (
        targetCart &&
        cb.cart_slot !== null &&
        cb.cart_slot !== undefined &&
        cb.cart_slot >= 0 &&
        cb.cart_slot < targetCart.slots.length &&
        !targetCart.slots[cb.cart_slot]
      ) {
        targetCart.slots[cb.cart_slot] = item;
        counts.occupiedSlots++;
        counts[state]++;
      } else if (isVirtualMode && nextAutoCartIdx < cartsArray.length) {
        const autoCart = cartsArray[nextAutoCartIdx];
        item.cart_id = autoCart.id;
        item.cart_slot = nextAutoSlotIdx;
        autoCart.slots[nextAutoSlotIdx] = item;
        counts.occupiedSlots++;
        counts[state]++;
        nextAutoSlotIdx++;
        if (nextAutoSlotIdx >= autoCart.slots.length) {
          nextAutoCartIdx++;
          nextAutoSlotIdx = 0;
        }
      } else {
        if (state === 'free') item.state = 'loose';
        looseItems.push(item);
        if (item.state === 'maint') counts.maint++;
        else counts.loose++;
      }
    }

    counts.vago = Math.max(0, counts.totalSlots - counts.occupiedSlots);

    return {
      carts: Array.from(cartsMap.values()),
      looseItems,
      counts,
    };
  } catch (err) {
    logger.error('Erro ao buscar mapa de carrinhos:', err);
    return EMPTY_SNAPSHOT;
  }
}

export async function assignChromebookToSlot(
  chromebookId: string,
  targetCartId: string,
  targetSlot: number
): Promise<void> {
  const { data: current, error: fetchErr } = await (supabase.from as any)('chromebooks')
    .select('id, status, cart_id, cart_slot')
    .eq('id', chromebookId)
    .single();

  if (fetchErr || !current) {
    throw new Error('Equipamento não encontrado.');
  }
  if (current.status === 'emprestado' || current.status === 'manutencao') {
    throw new Error('Equipamentos emprestados ou em manutenção não podem ser movidos.');
  }

  const { data: occupant } = await (supabase.from as any)('chromebooks')
    .select('id')
    .eq('cart_id', targetCartId)
    .eq('cart_slot', targetSlot)
    .maybeSingle();

  if (occupant && occupant.id !== chromebookId) {
    throw new Error('Este nicho já está ocupado por outro equipamento.');
  }

  const { error: updateErr } = await (supabase.from as any)('chromebooks')
    .update({ cart_id: targetCartId, cart_slot: targetSlot })
    .eq('id', chromebookId);

  if (updateErr) throw updateErr;

  const { data: authData } = await supabase.auth.getUser();
  await (supabase.from as any)('cart_movements').insert({
    chromebook_id: chromebookId,
    from_cart_id: current.cart_id ?? null,
    from_slot: current.cart_slot ?? null,
    to_cart_id: targetCartId,
    to_slot: targetSlot,
    moved_by: authData?.user?.id ?? null,
  });
}

export async function removeChromebookToTray(chromebookId: string): Promise<void> {
  const { data: current, error: fetchErr } = await (supabase.from as any)('chromebooks')
    .select('id, status, cart_id, cart_slot')
    .eq('id', chromebookId)
    .single();

  if (fetchErr || !current) {
    throw new Error('Equipamento não encontrado.');
  }
  if (current.status === 'emprestado' || current.status === 'manutencao') {
    throw new Error('Equipamentos emprestados ou em manutenção não podem ser movidos.');
  }

  const { error: updateErr } = await (supabase.from as any)('chromebooks')
    .update({ cart_id: null, cart_slot: null })
    .eq('id', chromebookId);

  if (updateErr) throw updateErr;

  const { data: authData } = await supabase.auth.getUser();
  await (supabase.from as any)('cart_movements').insert({
    chromebook_id: chromebookId,
    from_cart_id: current.cart_id ?? null,
    from_slot: current.cart_slot ?? null,
    to_cart_id: null,
    to_slot: null,
    moved_by: authData?.user?.id ?? null,
  });
}
