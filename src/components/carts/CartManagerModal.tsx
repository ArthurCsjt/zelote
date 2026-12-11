import React, { useEffect, useState, useCallback } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import {
  fetchCartsWithSlots,
  assignChromebookToSlot,
  removeChromebookToTray,
} from '@/services/cartService';
import type { CartChromebookItem, CartsSnapshot } from '@/types/carts';
import { Loader2, RefreshCw, X, Server } from 'lucide-react';
import '@/styles/carrinhos.css';

interface CartManagerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdated?: () => void;
}

const shortNum = (code: string) => {
  const m = code.match(/(\d+)$/);
  return m ? m[1].padStart(3, '0') : code.slice(-3);
};

export const CartManagerModal: React.FC<CartManagerModalProps> = ({
  open,
  onOpenChange,
  onUpdated,
}) => {
  const [snapshot, setSnapshot] = useState<CartsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeCartCode, setActiveCartCode] = useState<string>('ALL');
  const [selectedItem, setSelectedItem] = useState<CartChromebookItem | null>(null);
  const [dragItem, setDragItem] = useState<CartChromebookItem | null>(null);
  const [landedId, setLandedId] = useState<string | null>(null);
  const [inspectedItem, setInspectedItem] = useState<CartChromebookItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const data = await fetchCartsWithSlots();
    setSnapshot(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (open) {
      load();
      setSelectedItem(null);
      setInspectedItem(null);
    }
  }, [open, load]);

  const canMove = (item: CartChromebookItem) =>
    item.status !== 'emprestado' && item.status !== 'manutencao';

  const handleMoveToSlot = async (
    item: CartChromebookItem,
    cartId: string,
    slotIndex: number
  ) => {
    if (!canMove(item)) {
      toast({
        title: 'Movimento bloqueado',
        description: `${item.chromebook_id} está ${item.status === 'emprestado' ? 'emprestado' : 'em manutenção'}.`,
        variant: 'destructive',
      });
      return;
    }
    try {
      await assignChromebookToSlot(item.id, cartId, slotIndex);
      setSelectedItem(null);
      setLandedId(item.id);
      setTimeout(() => setLandedId(null), 500);
      await load();
      onUpdated?.();
      toast({ title: 'Nicho atualizado', description: `${item.chromebook_id} alocado com sucesso.` });
    } catch (err: any) {
      toast({ title: 'Erro ao alocar', description: err?.message, variant: 'destructive' });
    }
  };

  const handleMoveToTray = async (item: CartChromebookItem) => {
    if (!canMove(item)) {
      toast({
        title: 'Movimento bloqueado',
        description: `${item.chromebook_id} está ${item.status === 'emprestado' ? 'emprestado' : 'em manutenção'}.`,
        variant: 'destructive',
      });
      return;
    }
    try {
      await removeChromebookToTray(item.id);
      setSelectedItem(null);
      await load();
      onUpdated?.();
      toast({ title: 'Movido para bandeja', description: `${item.chromebook_id} agora está fora dos carrinhos.` });
    } catch (err: any) {
      toast({ title: 'Erro ao mover', description: err?.message, variant: 'destructive' });
    }
  };

  const visibleCarts =
    snapshot?.carts.filter((c) => activeCartCode === 'ALL' || c.code === activeCartCode) || [];

  const counts = snapshot?.counts;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="zl-carts-root max-w-6xl w-[96vw] h-[92dvh] p-0 flex flex-col overflow-hidden bg-white dark:bg-zinc-950 border-[3px] border-black dark:border-zinc-700 [&>button]:hidden">
        {/* Cabeçalho */}
        <div className="flex flex-col gap-3 p-4 border-b-2 border-black dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 shrink-0">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-black text-white dark:bg-white dark:text-black rounded-md">
                <Server className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base sm:text-lg font-black tracking-tight uppercase">
                  Mapa Físico de Carrinhos &amp; Nichos
                </DialogTitle>
                <p className="text-xs text-muted-foreground">
                  {counts
                    ? `${counts.totalCarts} carrinhos · ${counts.occupiedSlots}/${counts.totalSlots} nichos ocupados · ${counts.loose} soltos`
                    : 'Carregando telemetria...'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={load} disabled={loading}>
                <RefreshCw className={`h-4 w-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
                Atualizar
              </Button>
              <Button variant="outline" size="icon" onClick={() => onOpenChange(false)} aria-label="Fechar">
                <X className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Seletor de visualização + Contadores dos 7 estados */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              <Button
                size="sm"
                variant={activeCartCode === 'ALL' ? 'default' : 'outline'}
                onClick={() => setActiveCartCode('ALL')}
              >
                Todos
              </Button>
              {snapshot?.carts.map((c) => (
                <Button
                  key={c.id}
                  size="sm"
                  variant={activeCartCode === c.code ? 'default' : 'outline'}
                  onClick={() => setActiveCartCode(c.code)}
                >
                  {c.code} · {c.name}
                </Button>
              ))}
            </div>

            {counts && (
              <div className="flex items-center gap-2 flex-wrap text-[11px] font-semibold">
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                  Livre: {counts.free}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-700 dark:text-cyan-300">
                  Solto: {counts.loose}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-700 dark:text-blue-300">
                  Uso &lt;24h: {counts.use}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  24–48h: {counts.warn}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-700 dark:text-red-300">
                  &gt;48h: {counts.crit}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300">
                  Manut.: {counts.maint}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-zinc-500/15 text-zinc-700 dark:text-zinc-300">
                  Vago: {counts.vago}
                </span>
              </div>
            )}
          </div>

          {selectedItem && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-blue-500/10 border border-blue-500/30 text-xs">
              <span>
                Selecionado: <strong>{selectedItem.chromebook_id}</strong> — toque em um nicho vago ou na bandeja para mover.
              </span>
              <Button size="sm" variant="ghost" onClick={() => setSelectedItem(null)}>
                Cancelar
              </Button>
            </div>
          )}
        </div>

        {/* Corpo rolável */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {loading && !snapshot ? (
            <div className="flex justify-center items-center h-48">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : (
            <>
              {visibleCarts.map((cart) => {
                const occ = cart.slots.filter(Boolean).length;
                const cap = cart.slots.length;
                const cCounts = { free: 0, use: 0, warn: 0, crit: 0, maint: 0, vago: 0 };
                cart.slots.forEach((s) => {
                  if (!s) cCounts.vago++;
                  else if (s.state !== 'loose') cCounts[s.state]++;
                });

                return (
                  <div
                    key={cart.id}
                    className="rounded-xl border border-zinc-300 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/50 p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div>
                        <h3 className="font-bold text-sm">
                          {cart.code} · {cart.name}
                        </h3>
                        <p className="text-xs text-muted-foreground">
                          {occ} de {cap} nichos ocupados
                        </p>
                      </div>
                    </div>

                    <div className="zl-carts-pbar" aria-hidden="true">
                      <i className="zl-carts-b-free" style={{ flexGrow: cCounts.free }} />
                      <i className="zl-carts-b-use" style={{ flexGrow: cCounts.use }} />
                      <i className="zl-carts-b-warn" style={{ flexGrow: cCounts.warn }} />
                      <i className="zl-carts-b-crit" style={{ flexGrow: cCounts.crit }} />
                      <i className="zl-carts-b-maint" style={{ flexGrow: cCounts.maint }} />
                      <i className="zl-carts-b-vago" style={{ flexGrow: cCounts.vago }} />
                    </div>

                    <div className="zl-carts-shelves">
                      {Array.from({ length: cart.shelves }).map((_, shelfIdx) => (
                        <div key={shelfIdx} className="zl-carts-shelf">
                          <span className="zl-carts-shl" title={`Andar ${shelfIdx + 1}`}>
                            {shelfIdx + 1}
                          </span>
                          <div
                            className="zl-carts-slots"
                            style={{ '--cols': cart.per_shelf } as React.CSSProperties}
                          >
                            {Array.from({ length: cart.per_shelf }).map((__, colIdx) => {
                              const slotIndex = shelfIdx * cart.per_shelf + colIdx;
                              const item = cart.slots[slotIndex];
                              const stateClass = item ? `zl-carts-s-${item.state}` : 'zl-carts-s-vago';
                              const isSelected = item && selectedItem?.id === item.id;
                              const isLanded = item && landedId === item.id;

                              return (
                                <div
                                  key={slotIndex}
                                  role="button"
                                  tabIndex={0}
                                  draggable={!!(item && canMove(item))}
                                  onDragStart={() => item && canMove(item) && setDragItem(item)}
                                  onDragEnd={() => setDragItem(null)}
                                  onDragOver={(e) => {
                                    if (!item && dragItem) e.preventDefault();
                                  }}
                                  onDrop={(e) => {
                                    e.preventDefault();
                                    if (!item && dragItem) {
                                      handleMoveToSlot(dragItem, cart.id, slotIndex);
                                      setDragItem(null);
                                    }
                                  }}
                                  onClick={() => {
                                    if (!item) {
                                      if (selectedItem) {
                                        handleMoveToSlot(selectedItem, cart.id, slotIndex);
                                      }
                                      return;
                                    }
                                    setInspectedItem(item);
                                    if (canMove(item)) {
                                      setSelectedItem((prev) => (prev?.id === item.id ? null : item));
                                    }
                                  }}
                                  className={`zl-carts-slot ${stateClass} ${isSelected ? 'zl-carts-selected' : ''} ${isLanded ? 'zl-carts-land' : ''}`}
                                  title={
                                    item
                                      ? `${item.chromebook_id}${item.borrower_name ? ` · ${item.borrower_name} (${item.hours_out}h)` : ''}`
                                      : `Nicho vago (${cart.code} · Andar ${shelfIdx + 1})`
                                  }
                                >
                                  {item ? shortNum(item.chromebook_id) : ''}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              {/* Bandeja Inferior: Fora dos Carrinhos */}
              <div
                className="zl-carts-tray space-y-3"
                onDragOver={(e) => {
                  if (dragItem && dragItem.cart_id) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragItem && dragItem.cart_id) {
                    handleMoveToTray(dragItem);
                    setDragItem(null);
                  }
                }}
                onClick={() => {
                  if (selectedItem && selectedItem.cart_id) {
                    handleMoveToTray(selectedItem);
                  }
                }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-sm">Fora dos Carrinhos (Bandeja)</h3>
                    <p className="text-xs text-muted-foreground">
                      {snapshot?.looseItems.length || 0} equipamento(s) sem nicho fixo
                    </p>
                  </div>
                </div>

                <div className="zl-carts-slots" style={{ '--cols': 18 } as React.CSSProperties}>
                  {snapshot?.looseItems.length ? (
                    snapshot.looseItems.map((item) => {
                      const isSelected = selectedItem?.id === item.id;
                      return (
                        <div
                          key={item.id}
                          role="button"
                          tabIndex={0}
                          draggable={canMove(item)}
                          onDragStart={() => canMove(item) && setDragItem(item)}
                          onDragEnd={() => setDragItem(null)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setInspectedItem(item);
                            if (canMove(item)) {
                              setSelectedItem((prev) => (prev?.id === item.id ? null : item));
                            }
                          }}
                          className={`zl-carts-slot zl-carts-s-${item.state} ${isSelected ? 'zl-carts-selected' : ''}`}
                          title={`${item.chromebook_id} (${item.state === 'maint' ? 'Manutenção' : 'Solto'})`}
                        >
                          {shortNum(item.chromebook_id)}
                        </div>
                      );
                    })
                  ) : (
                    <span className="text-xs text-muted-foreground col-span-full">
                      Nenhum equipamento solto na bandeja.
                    </span>
                  )}
                </div>
              </div>

              {inspectedItem && (
                <div className="rounded-lg border border-border bg-card p-3 text-xs flex items-center justify-between gap-2">
                  <div>
                    <strong>{inspectedItem.chromebook_id}</strong>
                    {inspectedItem.borrower_name
                      ? ` · Com ${inspectedItem.borrower_name} há ${inspectedItem.hours_out}h`
                      : inspectedItem.status === 'manutencao'
                      ? ' · Em manutenção técnica'
                      : ' · Disponível'}
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => setInspectedItem(null)}>
                    Fechar
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
