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

export interface ActiveLoanInfo {
  borrower: string;
  hours: number;
  loanDate: string;
}

export interface CartDraftInput {
  id: string;
  name: string;
  code: string;
  shelves: number;
  per_shelf: number;
  kind?: 'cart' | 'space';
  location?: string;
}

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

/**
 * Empréstimos realmente ativos, direto da view loan_history
 * (status 'ativo' ou 'atrasado'). A chave do mapa é o código do
 * equipamento (chromebook_id, ex.: "CHR005"), que é o que a view expõe.
 */
export async function fetchActiveLoanMap(): Promise<Map<string, ActiveLoanInfo>> {
  const { data, error } = await (supabase.from as any)('loan_history')
    .select('chromebook_id, student_name, loan_date, status')
    .in('status', ['ativo', 'atrasado']);

  if (error) throw error;

  const nowMs = Date.now();
  const map = new Map<string, ActiveLoanInfo>();

  (data || []).forEach((loan: any) => {
    const code = String(loan.chromebook_id || '').trim();
    if (!code) return;

    const loanDate = loan.loan_date || loan.created_at;
    const hours = loanDate
      ? Math.max(0, Math.floor((nowMs - new Date(loanDate).getTime()) / 3600000))
      : 0;

    const existing = map.get(code);
    if (!existing || new Date(loanDate).getTime() > new Date(existing.loanDate).getTime()) {
      map.set(code, {
        borrower: loan.student_name || '',
        hours,
        loanDate,
      });
    }
  });

  return map;
}

export function classifyLoanState(hours: number): Extract<CartSlotState, 'use' | 'warn' | 'crit'> {
  if (hours > 48) return 'crit';
  if (hours >= 24) return 'warn';
  return 'use';
}

export async function fetchCartsWithSlots(): Promise<CartsSnapshot> {
  try {
    const [cartsRes, chromebooksRes] = await Promise.all([
      (supabase.from as any)('carts')
        .select('*')
        .eq('is_active', true)
        .order('code', { ascending: true }),
      (supabase.from as any)('chromebooks')
        .select('id, chromebook_id, model, status, cart_id, cart_slot')
        .order('chromebook_id', { ascending: true }),
    ]);

    if (cartsRes.error) throw cartsRes.error;
    if (chromebooksRes.error) throw chromebooksRes.error;

    const cartsData = (cartsRes.data || []) as CartRecord[];
    if (cartsData.length === 0) {
      return { ...EMPTY_SNAPSHOT, counts: { ...EMPTY_SNAPSHOT.counts } };
    }

    const activeLoanMap = await fetchActiveLoanMap();

    const chromebooksData = (chromebooksRes.data || []) as Array<{
      id: string;
      chromebook_id: string;
      model?: string | null;
      status: string;
      cart_id?: string | null;
      cart_slot?: number | null;
    }>;

    const counts: CartStateCounts = {
      free: 0,
      loose: 0,
      use: 0,
      warn: 0,
      crit: 0,
      maint: 0,
      vago: 0,
      totalCarts: cartsData.filter((c) => c.kind !== 'space').length,
      totalSlots: 0,
      occupiedSlots: 0,
    };

    const cartsMap = new Map<string, CartWithSlots>();
    for (const c of cartsData) {
      const total = c.shelves * c.per_shelf;
      if (c.kind !== 'space') counts.totalSlots += total;
      cartsMap.set(c.id, {
        ...c,
        slots: new Array(total).fill(null),
      });
    }

    const looseItems: CartChromebookItem[] = [];

    for (const cb of chromebooksData) {
      const activeLoan = activeLoanMap.get(cb.chromebook_id);
      let state: CartSlotState = 'loose';

      if (cb.status === 'manutencao') {
        state = 'maint';
      } else if (cb.status === 'emprestado' || activeLoan) {
        state = classifyLoanState(activeLoan?.hours ?? 0);
      } else if (cb.cart_id) {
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
        if (targetCart.kind === 'space') {
          // Espaço livre não é carrinho: o equipamento continua "fora do carrinho"
          if (item.state === 'free') item.state = 'loose';
          looseItems.push(item); // busca, Scan e retirada em lote continuam enxergando o aparelho
        } else {
          counts.occupiedSlots++;
        }
        counts[item.state]++;
      } else {
        if (item.state === 'free') item.state = 'loose';
        looseItems.push(item);
        if (item.state === 'maint') counts.maint++;
        else if (item.state === 'loose') counts.loose++;
        else counts[item.state]++;
      }
    }

    counts.vago = Math.max(0, counts.totalSlots - counts.occupiedSlots);

    return {
      carts: Array.from(cartsMap.values()).filter((c) => c.kind !== 'space'),
      spaces: Array.from(cartsMap.values()).filter((c) => c.kind === 'space'),
      looseItems,
      counts,
    };
  } catch (err) {
    logger.error('Erro ao buscar mapa de carrinhos:', err);
    throw err;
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
  const { error: moveErr } = await (supabase.from as any)('cart_movements').insert({
    chromebook_id: chromebookId,
    from_cart_id: current.cart_id ?? null,
    from_slot: current.cart_slot ?? null,
    to_cart_id: targetCartId,
    to_slot: targetSlot,
    moved_by: authData?.user?.id ?? null,
  });
  if (moveErr) logger.error('Erro ao registrar movimentação de carrinho:', moveErr);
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
  const { error: moveErr } = await (supabase.from as any)('cart_movements').insert({
    chromebook_id: chromebookId,
    from_cart_id: current.cart_id ?? null,
    from_slot: current.cart_slot ?? null,
    to_cart_id: null,
    to_slot: null,
    moved_by: authData?.user?.id ?? null,
  });
  if (moveErr) logger.error('Erro ao registrar movimentação de carrinho:', moveErr);
}

function mapCartWriteError(error: any, context: string): Error {
  if (error?.code === '23505') {
    return new Error(`${context}: já existe um carrinho com este código.`);
  }
  if (error?.code === '23514') {
    return new Error(`${context}: capacidade inválida (andares 1–4, vagas 1–40).`);
  }
  return new Error(`${context}: ${error?.message || 'erro desconhecido no banco.'}`);
}

/**
 * Salva o rascunho do editor de carrinhos no banco:
 * cria os novos, atualiza os alterados e desativa os removidos.
 */
export async function saveCartsPlan(
  drafts: CartDraftInput[],
  existingCarts: CartRecord[]
): Promise<void> {
  if (drafts.length === 0) {
    throw new Error('Mantenha pelo menos um carrinho cadastrado.');
  }

  const normalized = drafts.map((d) => ({
    ...d,
    name: d.name.trim(),
    code: d.code.trim().toUpperCase(),
    shelves: Math.max(1, Math.min(4, Math.round(Number(d.shelves) || 1))),
    per_shelf: Math.max(1, Math.min(40, Math.round(Number(d.per_shelf) || 1))),
    kind: (d.kind === 'space' ? 'space' : 'cart') as 'cart' | 'space',
    location: d.location === undefined ? undefined : d.location.trim(),
  }));

  for (const d of normalized) {
    if (!d.name) throw new Error('Todo carrinho precisa de um nome.');
    if (!d.code) throw new Error(`Informe o código do carrinho "${d.name}".`);
  }

  const seenCodes = new Set<string>();
  const seenNames = new Set<string>();
  for (const d of normalized) {
    const codeKey = d.code.toLowerCase();
    const nameKey = d.name.toLowerCase();
    if (seenCodes.has(codeKey)) throw new Error(`Código "${d.code}" repetido entre carrinhos.`);
    if (seenNames.has(nameKey)) throw new Error(`Nome "${d.name}" repetido entre carrinhos.`);
    seenCodes.add(codeKey);
    seenNames.add(nameKey);
  }

  const existingById = new Map(existingCarts.map((c) => [c.id, c]));
  const draftIds = new Set(normalized.map((d) => d.id));
  const toDelete = existingCarts.filter((c) => !draftIds.has(c.id));

  const { data: placed, error: placedErr } = await (supabase.from as any)('chromebooks')
    .select('id, cart_id, cart_slot, chromebook_id')
    .not('cart_id', 'is', null);
  if (placedErr) throw placedErr;

  const placedByCart = new Map<string, Array<{ id: string; cart_slot: number | null; chromebook_id: string }>>();
  (placed || []).forEach((cb: any) => {
    const list = placedByCart.get(cb.cart_id) || [];
    list.push({ id: cb.id, cart_slot: cb.cart_slot, chromebook_id: cb.chromebook_id });
    placedByCart.set(cb.cart_id, list);
  });

  // Validações antes de qualquer escrita
  for (const d of normalized) {
    if (!existingById.has(d.id)) continue;
    const items = placedByCart.get(d.id) || [];
    const capacity = d.shelves * d.per_shelf;
    const overflowing = items.filter((i) => i.cart_slot === null || i.cart_slot >= capacity);
    if (overflowing.length > 0) {
      throw new Error(
        `O carrinho "${d.name}" tem ${overflowing.length} equipamento(s) em nichos acima da nova capacidade (${capacity}).`
      );
    }
  }
  for (const c of toDelete) {
    const items = placedByCart.get(c.id) || [];
    if (items.length > 0) {
      throw new Error(
        `Não é possível remover "${c.name}": há ${items.length} equipamento(s) no carrinho.`
      );
    }
  }

  for (const d of normalized) {
    const prev = existingById.get(d.id);
    if (!prev) {
      const { error } = await (supabase.from as any)('carts').insert({
        name: d.name,
        code: d.code,
        shelves: d.shelves,
        per_shelf: d.per_shelf,
        kind: d.kind,
        is_active: true,
        ...(d.location ? { location: d.location } : {}),
      });
      if (error) throw mapCartWriteError(error, `Erro ao criar "${d.name}"`);
      continue;
    }

    const changed =
      prev.name !== d.name ||
      prev.code !== d.code ||
      prev.shelves !== d.shelves ||
      prev.per_shelf !== d.per_shelf ||
      (prev.kind || 'cart') !== d.kind ||
      (d.location !== undefined && (prev.location || '') !== d.location);

    if (!changed) continue;

    const { error } = await (supabase.from as any)('carts')
      .update({
        name: d.name,
        code: d.code,
        shelves: d.shelves,
        per_shelf: d.per_shelf,
        kind: d.kind,
        ...(d.location !== undefined && (prev.location || '') !== d.location ? { location: d.location || null } : {}),
      })
      .eq('id', d.id);
    if (error) throw mapCartWriteError(error, `Erro ao atualizar "${d.name}"`);
  }

  for (const c of toDelete) {
    const { error } = await (supabase.from as any)('carts')
      .update({ is_active: false })
      .eq('id', c.id);
    if (error) throw mapCartWriteError(error, `Erro ao remover "${c.name}"`);
  }
}
