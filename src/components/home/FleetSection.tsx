import '@/lib/dotSpotlight';
import React, { useState, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { useCanvasViewport } from '@/hooks/useCanvasViewport';
import { useProfileRole } from '@/hooks/use-profile-role';
import {
  assignChromebookToSlot,
  removeChromebookToTray,
  saveCartsPlan,
} from '@/services/cartService';
import { bulkCreateLoans } from '@/services/loanService';
import { useAuth } from '@/contexts/AuthContext';
import type {
  CartsSnapshot,
  CartChromebookItem,
  CartSlotItem,
  CartWithSlots,
} from '@/types/carts';
import type { FleetFilter, FleetSlotStatus } from '@/types/zelote-home';
import { LooseSpaces, SpaceName, SPACE_CARD, TRAY_CODE } from './LooseSpaces';
import { originOf, toastUndo } from './undoMove';
import { SlotSheet } from './SlotSheet';
import { StitchZoomToolbar } from './StitchZoomToolbar';
import { SlotTile } from './SlotTile';
import { CartsEditorModal, type EditableCart } from './CartsEditorModal';
import { CartBulkLoanModal, type BulkLoanFormValues } from './CartBulkLoanModal';
import { CartQrModal } from './CartQrModal';
import { toast } from 'sonner';
import { ChargingPlug } from './ChargingPlug';
import { QRCodeReader } from '@/components/QRCodeReader';
import { supabase } from '@/integrations/supabase/client';
import '@/styles/zelote-fleet-depth.css';

interface FleetSectionProps {
  snapshot: CartsSnapshot;
  loading: boolean;
  error?: string | null;
  onRefresh: () => Promise<void>;
  highlightedChromebookId?: string | null;
  onStartReturn?: (chromebookId: string) => void;
}

interface BulkTarget {
  cart?: CartWithSlots;
  items?: CartChromebookItem[];
  initialSelectedIds?: string[];
}

const LEGEND_ITEMS: {
  key: FleetSlotStatus;
  label: string;
  swatchClass: string;
  barClass: string;
}[] = [
  { key: 'free', label: 'No carrinho', swatchClass: 'st-free', barClass: 'bg-light-outline-variant dark:bg-dark-outline' },
  { key: 'loose', label: 'Fora do carrinho', swatchClass: 'st-loose', barClass: 'bg-loose' },
  { key: 'use', label: 'Emprestado', swatchClass: 'st-use', barClass: 'bg-light-primary dark:bg-dark-primary' },
  { key: 'warn', label: 'Atraso 24–48h', swatchClass: 'st-warn', barClass: 'bg-warning' },
  { key: 'crit', label: 'Atraso +48h', swatchClass: 'st-crit', barClass: 'bg-light-error dark:bg-dark-error' },
  { key: 'maint', label: 'Manutenção', swatchClass: 'st-maint', barClass: 'bg-light-outline dark:bg-dark-outline-variant' },
  { key: 'vago', label: 'Vago', swatchClass: 'st-vago', barClass: 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest' },
];

export const FleetSection: React.FC<FleetSectionProps> = ({
  snapshot,
  loading,
  error = null,
  onRefresh,
  onStartReturn,
  highlightedChromebookId = null,
}) => {
  const { isAdmin } = useProfileRole();
  const { user } = useAuth();
  const [filter, setFilter] = useState<FleetFilter>('all');
  const [selectedSlot, setSelectedSlot] = useState<CartSlotItem | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverKey, setDragOverKey] = useState<string | null>(null);
  const [landedId, setLandedId] = useState<string | null>(null);
  const [localSnapshot, setLocalSnapshot] = useState<CartsSnapshot>(snapshot);
  const [bootAnim, setBootAnim] = useState(true);

  useEffect(() => {
    setLocalSnapshot(snapshot);
  }, [snapshot]);

  useEffect(() => {
    if (!highlightedChromebookId) {
      setSelectedSlot(null);
      return;
    }
    const target = highlightedChromebookId.trim().toUpperCase();
    for (const cart of localSnapshot.carts) {
      const found = cart.slots.find(
        (s) => s && s.chromebook_id.trim().toUpperCase() === target
      );
      if (found) {
        setCollapsedCarts((prev) => {
          if (!prev.has(cart.id)) return prev;
          const next = new Set(prev);
          next.delete(cart.id);
          return next;
        });
        setSelectedSlot({ cartId: cart.id, slotIndex: cart.slots.indexOf(found), status: found.state, chromebook: found });
        return;
      }
    }
    const loose = localSnapshot.looseItems.find(
      (i) => i.chromebook_id.trim().toUpperCase() === target
    );
    if (loose) {
      setSelectedSlot({ cartId: '', slotIndex: -1, status: loose.state, chromebook: loose });
    }
  }, [highlightedChromebookId, localSnapshot]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [editCartsOpen, setEditCartsOpen] = useState(false);
  const [bulkTarget, setBulkTarget] = useState<BulkTarget | null>(null);
  const [qrModal, setQrModal] = useState<{ mode: 'all' | 'single'; cart?: CartWithSlots } | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [tooltip, setTooltip] = useState<{ id: string; desc: string; left: number; top: number } | null>(null);
  const [collapsedCarts, setCollapsedCarts] = useState<Set<string>>(new Set());
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const menuRef = useRef<HTMLDivElement>(null);
  const ttTimerRef = useRef<number | null>(null);

  const toggleSelection = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleCartCollapsed = (cartId: string) => {
    setCollapsedCarts((prev) => {
      const next = new Set(prev);
      if (next.has(cartId)) next.delete(cartId);
      else next.add(cartId);
      return next;
    });
  };

  const exitSelectionMode = () => {
    setSelectionMode(false);
    setSelectedIds(new Set());
  };

  useEffect(() => {
    const t = window.setTimeout(() => setBootAnim(false), 320);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setFullscreen(false);
        setMenuOpen(false);
      }
    };
    document.addEventListener('click', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('click', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const {
    viewportRef,
    zoom,
    setZoom,
    pan,
    tool,
    setTool,
    isPanning,
    isSemanticDetail,
    zoomIn,
    zoomOut,
    resetView,
    canvasHandlers,
  } = useCanvasViewport();

  const counts = localSnapshot.counts;
  const spaceIds = new Set((localSnapshot.spaces || []).map((s) => s.id));
  // O bloco "Fora dos carrinhos" não repete o que já aparece em um espaço
  const looseItems = (localSnapshot.looseItems || []).filter((i) => !i.cart_id || !spaceIds.has(i.cart_id));
  const totalSlots = counts.totalSlots || localSnapshot.carts.reduce((acc, c) => acc + c.shelves * c.per_shelf, 0);

  const handleAssign = useCallback(
    async (chromebookId: string, cartId: string, slotIndex: number) => {
      if (!isAdmin) return;
      setMovingId(chromebookId);
      setDraggedId(null);
      setDragOverKey(null);
      setSelectedSlot(null);

      // Guarda snapshot para rollback imediato caso a requisição falhe
      let rollbackSnapshot: CartsSnapshot | null = null;
      // Atualização otimista instantânea
      setLocalSnapshot((prev) => {
        rollbackSnapshot = prev;
        let movedItem = prev.looseItems.find((i) => i.id === chromebookId);
        const nextLoose = prev.looseItems.filter((i) => i.id !== chromebookId);
        const nextCarts = prev.carts.map((c) => {
          const nextSlots = c.slots.map((s) => {
            if (s && s.id === chromebookId) {
              movedItem = s;
              return null;
            }
            return s;
          });
          return { ...c, slots: nextSlots };
        });

        if (movedItem) {
          const updatedItem = { ...movedItem, cart_id: cartId, cart_slot: slotIndex, state: 'free' as const };
          const targetCart = nextCarts.find((c) => c.id === cartId);
          if (targetCart) {
            targetCart.slots[slotIndex] = updatedItem;
          }
        }

        const wasLoose = prev.looseItems.some((i) => i.id === chromebookId);
        return {
          ...prev,
          carts: nextCarts,
          looseItems: nextLoose,
          counts: {
            ...prev.counts,
            free: wasLoose ? prev.counts.free + 1 : prev.counts.free,
            loose: wasLoose ? Math.max(0, prev.counts.loose - 1) : prev.counts.loose,
            vago: wasLoose ? Math.max(0, prev.counts.vago - 1) : prev.counts.vago,
          },
        };
      });

      setLandedId(chromebookId);
      window.setTimeout(() => setLandedId((curr) => (curr === chromebookId ? null : curr)), 600);

      try {
        await assignChromebookToSlot(chromebookId, cartId, slotIndex);
        toastUndo('Equipamento movido', chromebookId, originOf(rollbackSnapshot, chromebookId), onRefresh);
        await onRefresh();
      } catch (err: any) {
        if (rollbackSnapshot) setLocalSnapshot(rollbackSnapshot);
        toast.error(err?.message || 'Erro ao mover equipamento');
        await onRefresh();
      } finally {
        setMovingId(null);
      }
    },
    [isAdmin, onRefresh]
  );

  const handleRemoveToTray = useCallback(
    async (chromebookId: string) => {
      if (!isAdmin) return;
      setMovingId(chromebookId);
      setDraggedId(null);
      setDragOverKey(null);
      setSelectedSlot(null);

      // Guarda snapshot para rollback imediato caso a requisição falhe
      let rollbackSnapshot: CartsSnapshot | null = null;
      // Atualização otimista instantânea
      setLocalSnapshot((prev) => {
        rollbackSnapshot = prev;
        let movedItem = prev.looseItems.find((i) => i.id === chromebookId);
        let wasInCart = false;
        const nextCarts = prev.carts.map((c) => {
          const nextSlots = c.slots.map((s) => {
            if (s && s.id === chromebookId) {
              movedItem = s;
              wasInCart = true;
              return null;
            }
            return s;
          });
          return { ...c, slots: nextSlots };
        });

        const nextLoose =
          movedItem && wasInCart
            ? [...prev.looseItems, { ...movedItem, cart_id: null, cart_slot: null, state: 'loose' as const }]
            : prev.looseItems;

        return {
          ...prev,
          carts: nextCarts,
          looseItems: nextLoose,
          counts: {
            ...prev.counts,
            free: wasInCart ? Math.max(0, prev.counts.free - 1) : prev.counts.free,
            loose: wasInCart ? prev.counts.loose + 1 : prev.counts.loose,
            vago: wasInCart ? prev.counts.vago + 1 : prev.counts.vago,
          },
        };
      });

      setLandedId(chromebookId);
      window.setTimeout(() => setLandedId((curr) => (curr === chromebookId ? null : curr)), 600);

      try {
        await removeChromebookToTray(chromebookId);
        toastUndo('Equipamento movido para fora dos carrinhos', chromebookId, originOf(rollbackSnapshot, chromebookId), onRefresh);
        await onRefresh();
      } catch (err: any) {
        if (rollbackSnapshot) setLocalSnapshot(rollbackSnapshot);
        toast.error(err?.message || 'Erro ao remover do carrinho');
        await onRefresh();
      } finally {
        setMovingId(null);
      }
    },
    [isAdmin, onRefresh]
  );

  const [detail, setDetail] = useState<CartSlotItem | null>(null);

  // Move os selecionados para as vagas livres, a partir da vaga tocada
  const moveSelected = async (cartId: string, start: number) => {
    const cart = localSnapshot.carts.find((c) => c.id === cartId);
    if (!cart) return;
    const total = cart.shelves * cart.per_shelf;
    const ids = Array.from(selectedIds);
    const free = Array.from({ length: total }, (_, i) => (start + i) % total).filter((i) => !cart.slots[i]);
    if (ids.length > free.length) {
      toast.error(`${cart.name} tem só ${free.length} vaga(s) para ${ids.length} selecionados.`);
      return;
    }
    let done = 0;
    try {
      for (const id of ids) {
        await assignChromebookToSlot(id, cartId, free[done]);
        done += 1;
      }
      toast.success(`${done} movidos para ${cart.name}`);
    } catch (err: any) {
      toast.error(`${done} de ${ids.length} movidos. ${err?.message || ''}`);
    }
    setSelectedIds(new Set());
    setSelectionMode(false);
    await onRefresh();
  };

  const removeSelected = async () => {
    const ids = Array.from(selectedIds);
    try {
      for (const id of ids) await removeChromebookToTray(id);
      toast.success(`${ids.length} fora dos carrinhos`);
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível mover todos.');
    }
    setSelectedIds(new Set());
    setSelectionMode(false);
    await onRefresh();
  };

  const handleSlotClick = (slot: CartSlotItem, cartId?: string, slotIndex?: number) => {
    if (!isAdmin) return;

    if (selectionMode) {
      if (slot.status === 'vago' && selectedIds.size > 0 && cartId && slotIndex !== undefined) {
        void moveSelected(cartId, slotIndex);
        return;
      }
      if (slot.chromebook && (slot.status === 'free' || slot.status === 'loose')) {
        toggleSelection(slot.chromebook.id);
      }
      return;
    }

    if (slot.status === 'vago' && selectedSlot?.chromebook && cartId && slotIndex !== undefined) {
      void handleAssign(selectedSlot.chromebook.id, cartId, slotIndex);
      return;
    }

    if (slot.chromebook) {
      setDetail(slot);
      return;
    }

    // Espaço vazio: abre o leitor para preencher o carrinho em sequência
    if (slot.status === 'vago' && cartId && slotIndex !== undefined) {
      filledRef.current = new Map();
      setFullscreen(false); // o leitor abriria atrás da tela cheia
      setFill({ cartId, slot: slotIndex });
    }
  };

  const [fill, setFill] = useState<{ cartId: string; slot: number } | null>(null);
  // Leituras desta abertura: código -> onde entrou e de onde veio
  const filledRef = useRef(new Map<string, { id: string; slot: number; cartId: string | null; cartSlot: number | null }>());
  const fillCart = fill ? localSnapshot.carts.find((c) => c.id === fill.cartId) : undefined;

  const freeSlots = () => {
    if (!fill || !fillCart) return [] as number[];
    const total = fillCart.shelves * fillCart.per_shelf;
    const taken = new Set(Array.from(filledRef.current.values(), (v) => v.slot));
    // Começa na vaga tocada e segue em ordem
    return Array.from({ length: total }, (_, i) => (fill.slot + i) % total).filter(
      (i) => !fillCart.slots[i] && !taken.has(i)
    );
  };

  const handleFillScan = async (_data: string, code: string) => {
    const free = freeSlots();
    if (!fill || !free.length) return { ok: false, message: 'Este carrinho não tem mais vagas.' };
    const { data, error } = await (supabase.from as any)('chromebooks')
      .select('id, cart_id, cart_slot, room_id')
      .eq('chromebook_id', code)
      .maybeSingle();
    if (error) return { ok: false, message: 'Não foi possível consultar o inventário.' };
    if (!data) return { ok: false, message: `${code} não está no inventário.` };
    if (data.room_id) return { ok: false, message: `${code} está fixo numa sala.` };
    if (data.cart_id === fill.cartId) return { ok: false, message: `${code} já está neste carrinho.` };
    try {
      await assignChromebookToSlot(data.id, fill.cartId, free[0]);
    } catch (err: any) {
      return { ok: false, message: err?.message || 'Não foi possível adicionar.' };
    }
    filledRef.current.set(code, { id: data.id, slot: free[0], cartId: data.cart_id, cartSlot: data.cart_slot });
    await onRefresh();
    if (free.length === 1) {
      toast.success('Carrinho completo!');
      setFill(null);
    }
    return { ok: true };
  };

  const handleFillUndo = async (code: string) => {
    const item = filledRef.current.get(code);
    if (!item) return;
    try {
      if (item.cartId && item.cartSlot !== null) await assignChromebookToSlot(item.id, item.cartId, item.cartSlot);
      else await removeChromebookToTray(item.id);
      filledRef.current.delete(code);
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível desfazer.');
    }
  };

  const openBulkFromSelection = () => {
    const byId = new Map<string, CartChromebookItem>();
    localSnapshot.carts.forEach((c) => {
      c.slots.forEach((s) => {
        if (s) byId.set(s.id, s);
      });
    });
    localSnapshot.looseItems.forEach((i) => byId.set(i.id, i));
    const items = Array.from(selectedIds)
      .map((id) => byId.get(id))
      .filter((i): i is CartChromebookItem => Boolean(i));
    if (items.length === 0) {
      toast.error('Nenhum equipamento selecionado.');
      return;
    }
    setBulkTarget({
      items,
      initialSelectedIds: items.map((i) => i.id),
    });
  };

  const handleBulkConfirm = async (items: CartChromebookItem[], form: BulkLoanFormValues) => {
    if (!user?.id) throw new Error('Usuário não autenticado.');
    if (items.length === 0) throw new Error('Nenhum equipamento selecionado.');

    const result = await bulkCreateLoans(
      items.map((item) => ({
        chromebookId: item.chromebook_id,
        studentName: form.studentName,
        email: form.email,
        ra: form.ra,
        purpose: form.purpose,
        userType: form.userType,
        loanType: items.length > 1 ? 'lote' : 'individual',
        expectedReturnDate: form.expectedReturnDate,
      })),
      user.id
    );

    if (result.successCount === 0) {
      throw new Error(
        result.errorCount > 0
          ? `Nenhum empréstimo foi registrado (${result.errorCount} equipamento(s) indisponível(is)).`
          : 'Nenhum empréstimo foi registrado.'
      );
    }

    if (result.errorCount > 0) {
      toast.warning(
        `${result.successCount} equipamento(s) retirados para ${form.studentName}; ${result.errorCount} não puderam ser retirados.`
      );
    } else {
      toast.success(`${result.successCount} equipamento(s) retirados em lote para ${form.studentName}.`);
    }
    setBulkTarget(null);
    exitSelectionMode();
    await onRefresh();
  };

  const tray = localSnapshot.spaces?.find((s) => s.code === TRAY_CODE);

  const handleSaveCarts = async (updated: EditableCart[]) => {
    await saveCartsPlan(
      updated.map((c) => ({
        id: c.id,
        name: c.name,
        location: c.location ?? '',
        kind: c.kind,
        code: c.code,
        shelves: c.shelves,
        per_shelf: c.per_shelf,
      })),
      snapshot.carts
    );
    toast.success('Carrinhos atualizados!');
    await onRefresh();
  };

  return (
    <section
      id="fleet"
      data-filter={filter === 'all' ? '' : filter}
      aria-labelledby="fleet-title"
      className={cn(
        'flex-1 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant/80 dark:border-dark-outline-variant/80 rounded-2xl shadow-sm flex flex-col overflow-hidden transition-shadow duration-200',
        bootAnim && 'boot',
        fullscreen && 'fixed inset-0 z-[60] rounded-none border-0 shadow-2xl',
        isSemanticDetail && 'fleet-detail'
      )}
    >
      {/* Header */}
      <div className="px-4 sm:px-5 pt-3.5 pb-3 border-b border-light-outline-variant/50 dark:border-dark-outline-variant/50 bg-light-surface-container-low/25 dark:bg-dark-surface-container/20 flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-1 sm:gap-x-2.5 sm:gap-y-1 min-w-0">
            <h2
              id="fleet-title"
              className="font-headline text-[17px] sm:text-[18px] font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface whitespace-nowrap"
            >
              Carrinhos agora
            </h2>
            <p
              id="fleet-sub"
              className="inline-flex items-center w-fit px-2 py-0.5 rounded-full bg-light-surface-container-low/90 dark:bg-dark-surface-container/80 border border-light-outline-variant/50 dark:border-dark-outline-variant/50 font-body text-[11px] sm:text-[11.5px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant truncate sm:whitespace-nowrap tabular-nums"
            >
              {totalSlots} espaços em {snapshot.carts.length} carrinhos
            </p>
            {fullscreen && (
              <button
                type="button"
                onClick={() => setFullscreen(false)}
                title="Sair da tela cheia (Esc)"
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[12px] font-semibold shadow-sm hover:opacity-95 transition-opacity shrink-0"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close_fullscreen</span>
                <span>Sair</span>
              </button>
            )}
            {filter !== 'all' && (
              <button
                type="button"
                onClick={() => setFilter('all')}
                title="Limpar filtro"
                className="inline-flex items-center gap-1 h-6 px-2 rounded-md bg-light-primary/10 dark:bg-dark-primary/15 text-light-primary dark:text-dark-primary font-label text-[11.5px] font-medium hover:bg-light-primary/15 transition-colors"
              >
                <span>{LEGEND_ITEMS.find((i) => i.key === filter)?.label}</span>
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">close</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {selectedSlot?.chromebook && (
              <div className="inline-flex items-center gap-1.5 h-6 px-2 rounded-md bg-light-primary/10 dark:bg-dark-primary/15 font-label text-[11.5px] font-medium text-light-primary dark:text-dark-primary max-w-[120px] sm:max-w-none">
                <span className="tabular-nums truncate">Selecionado: {selectedSlot.chromebook.chromebook_id}</span>
                <button
                  type="button"
                  onClick={() => setSelectedSlot(null)}
                  aria-label="Cancelar seleção do equipamento"
                  className="grid place-items-center rounded-sm hover:bg-light-primary/15"
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">close</span>
                </button>
              </div>
            )}

            <div className="inline-flex items-center rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-lowest dark:bg-dark-surface-container">
              {isAdmin && (
                <button
                  type="button"
                  aria-pressed={selectionMode}
                  aria-label={
                    selectionMode
                      ? `Cancelar seleção${selectedIds.size > 0 ? `, ${selectedIds.size} selecionado(s)` : ''}`
                      : 'Selecionar vários'
                  }
                  onClick={() => {
                    if (selectionMode) {
                      exitSelectionMode();
                    } else {
                      setSelectedSlot(null);
                      setSelectionMode(true);
                    }
                  }}
                  className={cn(
                    'inline-flex items-center gap-1.5 h-8 px-2.5 rounded-l-lg font-label text-[12px] font-medium transition-colors border-r border-light-outline-variant/60 dark:border-dark-outline-variant/60',
                    selectionMode
                      ? 'bg-light-primary/10 text-light-primary dark:text-dark-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  )}
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">checklist</span>
                  <span className="hidden sm:inline">{selectionMode ? 'Cancelar seleção' : 'Selecionar vários'}</span>
                  {selectionMode && selectedIds.size > 0 && (
                    <span className="tabular-nums font-semibold">({selectedIds.size})</span>
                  )}
                </button>
              )}

              <div ref={menuRef} className="relative">
                <button
                  id="btn-fleet-menu"
                  type="button"
                  aria-label="Mais ações dos carrinhos"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuOpen((v) => !v);
                  }}
                  className={cn(
                    'w-8 h-8 grid place-items-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors',
                    isAdmin ? 'rounded-r-lg' : 'rounded-lg'
                  )}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">more_vert</span>
                </button>
            {menuOpen && (
              <div
                id="fleet-menu-pop"
                role="menu"
                className="absolute right-0 top-full mt-1.5 w-60 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant rounded-md shadow-xl p-1.5 z-40"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    if (localSnapshot.carts.length > 0) setBulkTarget({});
                  }}
                  className="w-full px-3 py-2 rounded-sm flex items-center gap-2.5 text-left font-label text-label-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                >
                  <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-dark-primary" aria-hidden="true">qr_code_scanner</span>
                  Retirada em lote (por carrinho)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setQrModal({ mode: 'all' });
                  }}
                  className="w-full px-3 py-2 rounded-sm flex items-center gap-2.5 text-left font-label text-label-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                >
                  <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-dark-primary" aria-hidden="true">qr_code_2</span>
                  Etiquetas QR de todos os carrinhos
                </button>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setEditCartsOpen(true);
                    }}
                    className="w-full px-3 py-2 rounded-sm flex items-center gap-2.5 text-left font-label text-label-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                  >
                    <span className="material-symbols-outlined text-[18px] text-light-primary dark:text-dark-primary" aria-hidden="true">tune</span>
                    Editar carrinhos e andares
                  </button>
                )}
              </div>
            )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {selectionMode && (
        <div className="mx-5 mb-3 px-3 py-2 rounded-lg border border-light-primary/30 bg-light-primary/5 dark:bg-dark-primary/10 flex flex-wrap items-center justify-between gap-2">
          <span className="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Modo seleção: clique nos equipamentos disponíveis (dentro ou fora dos carrinhos).
            <b className="ml-1.5 tabular-nums text-light-on-surface dark:text-dark-on-surface">
              {selectedIds.size} selecionado(s)
              {selectedIds.size > 0 && <span className="font-normal opacity-70"> · toque numa vaga vazia ou arraste para mover todos</span>}
            </b>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={selectedIds.size === 0}
              onClick={openBulkFromSelection}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-[12px] font-medium disabled:opacity-40 transition-opacity"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">qr_code_scanner</span>
              Retirar selecionados ({selectedIds.size})
            </button>
            <button
              type="button"
              onClick={exitSelectionMode}
              className="h-7 px-2.5 rounded-md font-label text-[12px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mx-5 mb-3 px-3 py-2 rounded-md border border-light-error/50 bg-light-error-container/40 flex flex-wrap items-center justify-between gap-2"
        >
          <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-error">
            Não foi possível carregar os carrinhos: {error}
          </span>
          <button
            type="button"
            onClick={() => void onRefresh()}
            className="h-7 px-3 rounded-full border border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Proportional bar */}
      <div
        id="pbar"
        className="mx-4 sm:mx-5 mb-2.5 h-1.5 flex gap-px rounded-full overflow-hidden bg-light-surface-container dark:bg-dark-surface-container-high"
        aria-hidden="true"
      >
        {LEGEND_ITEMS.map((item) => {
          const val = counts[item.key] || 0;
          if (val === 0) return null;
          return (
            <i
              key={item.key}
              style={{ flexGrow: val }}
              className={cn('transition-all duration-300', item.barClass)}
              title={`${val} ${item.label}`}
            />
          );
        })}
      </div>

      {/* 7-state legend */}
      <div
        id="legend"
        role="group"
        aria-label="Filtrar o mapa por estado"
        className="flex items-center gap-1 px-4 sm:px-5 pb-3 border-b border-light-outline-variant dark:border-dark-outline-variant overflow-x-auto no-scrollbar flex-nowrap sm:flex-wrap sm:overflow-visible"
      >
        {LEGEND_ITEMS.map((item) => {
          const isPressed = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={isPressed}
              title={`${counts[item.key] || 0} · ${item.label}`}
              onClick={() => setFilter(isPressed ? 'all' : item.key)}
              className={cn(
                'inline-flex items-center gap-1.5 h-7 sm:h-6 px-2.5 sm:px-2 rounded-md font-label text-[11.5px] font-medium transition-colors shrink-0 whitespace-nowrap',
                isPressed
                  ? 'bg-light-surface-container text-light-on-surface dark:bg-dark-surface-container dark:text-dark-on-surface ring-1 ring-light-outline-variant/70 dark:ring-dark-outline-variant/70'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container/70 dark:hover:bg-dark-surface-container/70 hover:text-light-on-surface dark:hover:text-dark-on-surface'
              )}
            >
              <i
                className={cn(
                  'w-2.5 h-2.5 rounded-[3px] inline-block shrink-0 ring-1 ring-inset ring-black/10 dark:ring-white/15',
                  item.swatchClass
                )}
              />
              <span className="tabular-nums font-semibold">{counts[item.key] || 0}</span>
              <span className="font-normal opacity-80 whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Dot-grid Canvas */}
      <div
        ref={viewportRef}
        id="fleet-viewport"
        {...canvasHandlers}
        style={{ touchAction: tool === 'pan' ? 'none' : 'pan-y' }}
        className={cn(
          'relative flex-1 stitch-dot-canvas min-h-[260px] sm:min-h-[380px] select-none',
          fullscreen ? 'overflow-auto' : 'overflow-hidden',
          draggedId && 'dragging',
          tool === 'pan' ? (isPanning ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
        )}
      >
        <div className="pointer-events-none absolute top-2 left-3 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-surface-container-lowest/80 dark:bg-dark-surface-container-low/80 backdrop-blur-sm border border-light-outline-variant/60 dark:border-dark-outline-variant/60 font-label text-[10.5px] leading-4 text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <span className="material-symbols-outlined text-[12px]" aria-hidden="true">open_with</span>
          <span className="sm:hidden">Pinça zoom · Barra move</span>
          <span className="hidden sm:inline">Arrastar · Ctrl+Scroll zoom</span>
        </div>

        <div
          id="fleet-stage"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'top left',
          }}
          className="pt-10 sm:pt-11 pb-12 sm:pb-14 px-3 sm:px-5 flex flex-col gap-3 sm:gap-5 transition-transform duration-150 ease-out origin-top-left"
        >
          {loading && localSnapshot.carts.length === 0 ? (
            <div role="status" aria-label="Carregando carrinhos" className="space-y-4">
              {[0, 1].map((n) => (
                <div key={n} className="grid grid-cols-1 sm:grid-cols-[172px_1fr] gap-3">
                  <div className="zm-skeleton h-24 rounded-xl" />
                  <div className="zm-skeleton h-40 rounded-xl" />
                </div>
              ))}
            </div>
          ) : localSnapshot.carts.length === 0 ? (
            <div className="py-12 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Nenhum carrinho cadastrado no banco de dados.
              {isAdmin && ' Use o menu ⋮ → "Editar carrinhos e andares" para cadastrar o primeiro.'}
            </div>
          ) : (
            // Carrinhos do mesmo lugar ficam juntos, sob uma barra com o nome
            [...localSnapshot.carts]
              .sort((a, b) => (a.location || '\uffff').localeCompare(b.location || '\uffff', 'pt-BR'))
              .map((cart, index, list) => {
              const place = (cart.location || '').trim();
              const startsPlace = Boolean(place) && place !== (list[index - 1]?.location || '').trim();
              const placeCount = list.filter((c) => (c.location || '').trim() === place).length;
              const rows: (CartChromebookItem | null)[][] = [];
              for (let s = 0; s < cart.shelves; s++) {
                rows.push(cart.slots.slice(s * cart.per_shelf, (s + 1) * cart.per_shelf));
              }
              const availCount = cart.slots.filter((sl) => sl?.state === 'free').length;
              const cap = cart.shelves * cart.per_shelf;
              const isCollapsed = collapsedCarts.has(cart.id);

              return (
                <React.Fragment key={cart.id}>
                {startsPlace && (
                  <div className="flex items-center gap-2 pt-1 text-[12.5px] font-semibold">
                    <span className="material-symbols-outlined text-[16px] opacity-60" aria-hidden="true">location_on</span>
                    <span className="truncate">{place}</span>
                    <span className="font-normal opacity-55 shrink-0">{placeCount} {placeCount === 1 ? 'carrinho' : 'carrinhos'}</span>
                    <span className="flex-1 h-px bg-light-outline-variant/60 dark:bg-dark-outline-variant" aria-hidden="true" />
                  </div>
                )}
                <div className={cn('zl-cab grid grid-cols-1 sm:grid-cols-[172px_1fr] gap-3 items-center', isCollapsed && 'zl-fechado')}>
                  <div className="w-full max-w-[168px] space-y-2 p-1">
                    <button
                      type="button"
                      aria-expanded={!isCollapsed}
                      onClick={() => toggleCartCollapsed(cart.id)}
                      className="group inline-flex items-center justify-between w-full gap-1 max-w-full font-headline text-[14.5px] font-bold tracking-tight text-light-on-surface dark:text-dark-on-surface"
                    >
                      <span className="truncate">{cart.name}</span>
                      <span
                        className={cn(
                          'material-symbols-outlined text-[16px] text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80 transition-transform group-hover:text-light-on-surface dark:group-hover:text-dark-on-surface shrink-0',
                          isCollapsed && '-rotate-90'
                        )}
                        aria-hidden="true"
                      >
                        expand_more
                      </span>
                    </button>

                    {place && (
                      <p className="flex items-center gap-1 text-[11.5px] opacity-70 min-w-0">
                        <span className="material-symbols-outlined text-[13px] shrink-0" aria-hidden="true">location_on</span>
                        <span className="truncate">{place}</span>
                      </p>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="px-1.5 py-0.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant/50 dark:border-dark-outline-variant/50 font-mono text-[10px] font-medium tracking-wide text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        title="Código do carrinho"
                      >
                        {cart.code}
                      </span>
                      <span
                        className="font-body text-[11.5px] tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap"
                        title="Disponíveis / capacidade total"
                      >
                        <b className="font-semibold text-light-on-surface dark:text-dark-on-surface">{availCount}</b>
                        <span className="opacity-60">/{cap}</span>
                      </span>
                    </div>
                    {cart.slots.some((sl) => sl?.state === 'crit') && (
                      <p className="text-xs font-semibold text-light-error dark:text-dark-error">
                        ⚠ {cart.slots.filter((sl) => sl?.state === 'crit').length} em atraso
                      </p>
                    )}

                    <div className="zl-track h-1.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-light-primary to-light-primary/75 dark:from-dark-primary dark:to-dark-primary/75 transition-[width] duration-300"
                        style={{ width: `${Math.min(100, (availCount / Math.max(1, cap)) * 100)}%` }}
                      />
                    </div>

                    <div className="flex items-center justify-between gap-1.5">
                    <div className="inline-flex shrink-0 items-center rounded-lg border border-light-outline-variant/70 dark:border-dark-outline-variant/70 bg-light-surface-container-lowest dark:bg-dark-surface-container overflow-hidden">
                      <button
                        type="button"
                        title="Baixar etiqueta QR do carrinho"
                        aria-label={`Baixar etiqueta QR do ${cart.name}`}
                        onClick={() => setQrModal({ mode: 'single', cart })}
                        className="inline-flex items-center gap-1 h-7 px-2.5 border-r border-light-outline-variant/60 dark:border-dark-outline-variant/60 font-label text-[11.5px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
                      >
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">qr_code_2</span>
                        QR
                      </button>
                      <button
                        type="button"
                        title="Retirada em lote deste carrinho"
                        aria-label={`Retirada em lote do ${cart.name}`}
                        onClick={() => setBulkTarget({ cart })}
                        className="inline-flex items-center gap-1 h-7 px-2.5 font-label text-[11.5px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors"
                      >
                        <span className="material-symbols-outlined text-[14px]" aria-hidden="true">qr_code_scanner</span>
                        Lote
                      </button>
                    </div>
                    <ChargingPlug />
                    </div>
                  </div>

                  <div className={cn('space-y-1.5', isCollapsed && 'hidden')}>
                    {rows.map((rowSlots, shelfIdx) => (
                      <div key={shelfIdx} className="zl-shelf grid grid-cols-[18px_1fr] gap-2 items-center">
                        <span className="font-mono text-mono-xs text-light-on-surface-variant dark:text-dark-on-surface-variant text-center">
                          {shelfIdx + 1}
                        </span>
                        <div className="slots-grid" style={{ '--cols': cart.per_shelf } as React.CSSProperties}>
                          {rowSlots.map((rawSlot, colIdx) => {
                            const slotIndex = shelfIdx * cart.per_shelf + colIdx;
                            const slotState: FleetSlotStatus = rawSlot ? (rawSlot.state as FleetSlotStatus) : 'vago';
                            const code = rawSlot?.chromebook_id?.replace(/\D/g, '') || '';
                            const label = code.slice(-3).padStart(3, '0') || '---';
                            const subLabel = isSemanticDetail
                              ? rawSlot?.borrower_name?.split(' ')[0] ||
                                (slotState === 'free' ? 'Livre' : undefined)
                              : undefined;

                            const slotKey = `cart:${cart.id}:${slotIndex}`;
                            const isDragSrc = Boolean(rawSlot && draggedId === rawSlot.id);
                            const isDragOver = dragOverKey === slotKey;
                            const isLanded = Boolean(rawSlot && landedId === rawSlot.id);

                            return (
                              <SlotTile
                                key={`${cart.id}-${slotIndex}`}
                                label={label}
                                subLabel={subLabel}
                                status={slotState}
                                selected={Boolean(
                                  (selectedSlot?.chromebook && selectedSlot.chromebook.id === rawSlot?.id) ||
                                    (rawSlot && selectedIds.has(rawSlot.id))
                                )}
                                draggable={
                                  isAdmin &&
                                  (!selectionMode || Boolean(rawSlot && selectedIds.has(rawSlot.id))) &&
                                  !movingId &&
                                  (slotState === 'free' || slotState === 'loose')
                                }
                                className={cn(
                                  isDragSrc && 'drag-src',
                                  isDragOver && 'drag-over-ok',
                                  isLanded && 'land'
                                )}
                                onClick={() =>
                                  handleSlotClick(
                                    {
                                      cartId: cart.id,
                                      slotIndex,
                                      status: slotState,
                                      chromebook: rawSlot ?? undefined,
                                    },
                                    cart.id,
                                    slotIndex
                                  )
                                }
                                onMouseEnter={(e) => {
                                  if (!rawSlot) return;
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  const shelfNum = shelfIdx + 1;
                                  const posNum = colIdx + 1;
                                  const desc =
                                    slotState === 'maint'
                                      ? 'Em manutenção'
                                      : rawSlot.borrower_name
                                        ? `${rawSlot.borrower_name}${rawSlot.hours_out ? ` · ${rawSlot.hours_out}h` : ''}`
                                        : `${cart.name} · Andar ${shelfNum} (${posNum}) · Disponível`;
                                  setTooltip({
                                    id: rawSlot.chromebook_id,
                                    desc,
                                    left: Math.min(window.innerWidth - 250, Math.max(12, rect.left)),
                                    top: Math.max(12, rect.top - 6),
                                  });
                                }}
                                onMouseLeave={() => setTooltip(null)}
                                onDragStart={(e) => {
                                  if (rawSlot) {
                                    e.dataTransfer.setData('text/plain', rawSlot.id);
                                    setDraggedId(rawSlot.id);
                                  }
                                }}
                                onDragEnd={() => {
                                  setDraggedId(null);
                                  setDragOverKey(null);
                                }}
                                onDragOver={(e) => {
                                  if (isAdmin && slotState === 'vago') {
                                    e.preventDefault();
                                    setDragOverKey(slotKey);
                                  }
                                }}
                                onDragLeave={() => {
                                  if (dragOverKey === slotKey) setDragOverKey(null);
                                }}
                                onDrop={(e) => {
                                  e.preventDefault();
                                  setDragOverKey(null);
                                  const cbId = e.dataTransfer.getData('text/plain');
                                  if (!cbId || slotState !== 'vago') return;
                                  if (selectionMode && selectedIds.has(cbId)) void moveSelected(cart.id, slotIndex);
                                  else void handleAssign(cbId, cart.id, slotIndex);
                                }}
                              />
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                </React.Fragment>
              );
            })
          )}

          {/* Tray */}
          <div
            onDragOver={(e) => { if (isAdmin) e.preventDefault(); }}
            onDrop={(e) => {
              e.preventDefault();
              const cbId = e.dataTransfer.getData('text/plain');
              if (!cbId) return;
              if (selectionMode && selectedIds.has(cbId)) void removeSelected();
              else void handleRemoveToTray(cbId);
            }}
            className="pt-4 border-t border-dashed border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-1 sm:grid-cols-[172px_1fr] gap-3 items-center"
          >
            <div className={SPACE_CARD}>
              <SpaceName
                id={tray?.id}
                name={tray?.name || 'Fora dos carrinhos'}
                editable={isAdmin}
                onSaved={onRefresh}
              />
              <div className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {looseItems.length} equipamentos
              </div>
            </div>

            <div
              className={cn(
                'border border-dashed rounded-md p-3 transition-colors bg-light-surface-container-low/55 dark:bg-dark-surface-container/55',
                dragOverKey === 'loose'
                  ? 'drag-over-ok border-success'
                  : 'border-light-outline-variant dark:border-dark-outline-variant'
              )}
            >
              {looseItems.length === 0 ? (
                <span className="inline-flex items-center gap-1.5 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">drag_indicator</span>
                  Nenhum equipamento solto · Arraste blocos aqui ou solte em qualquer espaço vago nos carrinhos
                </span>
              ) : (
                <div className="slots-grid tray-scroll w-full" style={{ '--cols': 18 } as React.CSSProperties}>
                  {looseItems.map((cb) => {
                    const code = cb.chromebook_id?.replace(/\D/g, '') || '';
                    const label = code.slice(-3).padStart(3, '0') || '---';
                    const slot: CartSlotItem = {
                      cartId: '',
                      slotIndex: -1,
                      status: 'loose',
                      chromebook: cb,
                    };
                    return (
                      <SlotTile
                        key={cb.id}
                        label={label}
                        status={cb.state as FleetSlotStatus}
                        selected={Boolean(
                          (selectedSlot?.chromebook && selectedSlot.chromebook.id === cb.id) ||
                            selectedIds.has(cb.id)
                        )}
                        draggable={isAdmin && !selectionMode && !movingId && cb.state === 'loose'}
                        className={cn(
                          draggedId === cb.id && 'drag-src',
                          landedId === cb.id && 'land'
                        )}
                        onClick={() => handleSlotClick(slot)}
                        onMouseEnter={(e) => {
                          const rect = e.currentTarget.getBoundingClientRect();
                          const desc =
                            cb.state === 'maint'
                              ? 'Em manutenção'
                              : cb.borrower_name
                                ? `${cb.borrower_name}${cb.hours_out ? ` · ${cb.hours_out}h` : ''}`
                                : 'Fora dos carrinhos · Disponível';
                          setTooltip({
                            id: cb.chromebook_id,
                            desc,
                            left: Math.min(window.innerWidth - 250, Math.max(12, rect.left)),
                            top: Math.max(12, rect.top - 6),
                          });
                        }}
                        onMouseLeave={() => setTooltip(null)}
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', cb.id);
                          setDraggedId(cb.id);
                        }}
                        onDragEnd={() => {
                          setDraggedId(null);
                          setDragOverKey(null);
                        }}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          <SlotSheet
            item={detail?.chromebook ?? null}
            place={
              [...localSnapshot.carts, ...(localSnapshot.spaces || [])].find((c) => c.id === detail?.chromebook?.cart_id)?.name ||
              tray?.name || 'Fora dos carrinhos'
            }
            onClose={() => setDetail(null)}
            onReturn={onStartReturn}
            onMove={() => {
              setSelectedSlot(detail);
              setDetail(null);
              toast.info('Agora toque no destino.');
            }}
            onRemove={
              detail?.chromebook?.cart_id
                ? () => {
                    const id = detail.chromebook!.id;
                    setDetail(null);
                    void handleRemoveToTray(id);
                  }
                : undefined
            }
          />
          <LooseSpaces
            originOf={(id) => originOf(localSnapshot, id)}
            spaces={(localSnapshot.spaces || []).filter((sp) => sp.code !== TRAY_CODE)}
            editable={isAdmin}
            selected={selectedSlot?.chromebook ?? undefined}
            onPick={(spaceId, i) => {
              const cb = localSnapshot.spaces?.find((sp) => sp.id === spaceId)?.slots[i];
              if (cb) handleSlotClick({ cartId: spaceId, slotIndex: i, status: 'loose', chromebook: cb }, spaceId, i);
            }}
            onDone={async () => { setSelectedSlot(null); await onRefresh(); }}
          />
        </div>

        <div className="absolute bottom-3 right-3 z-20">
          <StitchZoomToolbar
            zoom={zoom}
            tool={tool}
            fullscreen={fullscreen}
            onToolChange={setTool}
            onZoomIn={zoomIn}
            onZoomOut={zoomOut}
            onReset={resetView}
            onSetZoom={setZoom}
            onToggleFullscreen={() => setFullscreen((v) => !v)}
          />
        </div>
      </div>

      {tooltip &&
        createPortal(
          <div
            id="slot-tooltip"
            role="tooltip"
            style={{ left: tooltip.left, top: tooltip.top }}
            className="fixed pointer-events-none z-50 -translate-y-full px-3 py-2 rounded-sm bg-light-inverse-surface dark:bg-dark-inverse-surface text-light-inverse-on-surface dark:text-dark-inverse-on-surface shadow-lg max-w-[calc(100vw-24px)] sm:whitespace-nowrap"
          >
            <div className="font-mono text-mono-md">{tooltip.id}</div>
            <div className="font-body text-body-sm opacity-90">{tooltip.desc}</div>
          </div>,
          document.body
        )}
      <CartsEditorModal
        open={editCartsOpen}
        carts={snapshot.carts}
        onClose={() => setEditCartsOpen(false)}
        onSave={handleSaveCarts}
      />

      {bulkTarget && (
        <CartBulkLoanModal
          cart={bulkTarget.cart}
          carts={localSnapshot.carts}
          items={bulkTarget.items}
          initialSelectedIds={bulkTarget.initialSelectedIds}
          onClose={() => setBulkTarget(null)}
          onConfirm={handleBulkConfirm}
          onLoanSuccess={() => {
            void onRefresh();
          }}
        />
      )}

      <QRCodeReader
        open={Boolean(fill)}
        onOpenChange={(open) => !open && setFill(null)}
        onScan={handleFillScan}
        onUndo={(code) => void handleFillUndo(code)}
        title={`Adicionar em ${fillCart?.name ?? 'carrinho'}`}
      />

      {qrModal && (
        <CartQrModal
          carts={localSnapshot.carts}
          singleCart={qrModal.mode === 'single' ? qrModal.cart : null}
          onClose={() => setQrModal(null)}
        />
      )}
    </section>
  );
};
