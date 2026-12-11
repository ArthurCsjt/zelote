import React, { useCallback, useEffect, useState } from 'react';
import { MoreVertical, RefreshCw } from 'lucide-react';
import { toast } from '@/hooks/use-toast';
import {
  assignChromebookToSlot,
  fetchCartsWithSlots,
  removeChromebookToTray,
} from '@/services/cartService';
import type { CartChromebookItem, CartSlotState, CartsSnapshot } from '@/types/carts';
import '@/styles/carrinhos-painel.css';

const shortNum = (code: string) => {
  const m = code.match(/(\d+)$/);
  return m ? m[1].padStart(3, '0') : code.slice(-3);
};

export const CartsFleetPanel: React.FC = () => {
  const [snapshot, setSnapshot] = useState<CartsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<CartSlotState | null>(null);
  const [selectedItem, setSelectedItem] = useState<CartChromebookItem | null>(null);
  const [dragItem, setDragItem] = useState<CartChromebookItem | null>(null);
  const [landedId, setLandedId] = useState<string | null>(null);
  const [hoverInfo, setHoverInfo] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const data = await fetchCartsWithSlots();
    setSnapshot(data);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const canMove = (item: CartChromebookItem) =>
    item.status !== 'emprestado' && item.status !== 'manutencao';

  const handleMoveToSlot = async (
    item: CartChromebookItem,
    cartId: string,
    slotIndex: number
  ) => {
    if (cartId.startsWith('virtual-')) {
      toast({
        title: 'Modo visualização',
        description: 'Aplique a migration de carrinhos no Supabase para salvar realocações.',
      });
      setSelectedItem(null);
      return;
    }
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
      setTimeout(() => setLandedId(null), 550);
      await load();
      toast({ title: 'Nicho atualizado', description: `${item.chromebook_id} alocado com sucesso.` });
    } catch (err: any) {
      toast({ title: 'Erro ao alocar', description: err?.message, variant: 'destructive' });
    }
  };

  const handleMoveToTray = async (item: CartChromebookItem) => {
    if (item.cart_id?.startsWith('virtual-')) {
      setSelectedItem(null);
      return;
    }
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
      toast({ title: 'Movido para bandeja', description: `${item.chromebook_id} agora está fora dos carrinhos.` });
    } catch (err: any) {
      toast({ title: 'Erro ao mover', description: err?.message, variant: 'destructive' });
    }
  };

  const counts = snapshot?.counts ?? {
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
  };

  const legendItems: Array<{ key: CartSlotState; label: string; count: number }> = [
    { key: 'free', label: 'no carrinho', count: counts.free },
    { key: 'loose', label: 'fora do carrinho', count: counts.loose },
    { key: 'use', label: 'emprestado', count: counts.use },
    { key: 'warn', label: 'atraso 24–48 h', count: counts.warn },
    { key: 'crit', label: 'atraso +48 h', count: counts.crit },
    { key: 'maint', label: 'manutenção', count: counts.maint },
    { key: 'vago', label: 'vago', count: counts.vago },
  ];

  const formatSlotLegend = (item: CartChromebookItem | null, cartName?: string, shelf?: number) => {
    if (!item) {
      return `Espaço vago${cartName ? ` em ${cartName}, andar ${shelf}` : ''}.`;
    }
    if (item.borrower_name) {
      return `${item.chromebook_id} — com ${item.borrower_name} há ${item.hours_out ?? 0}h.`;
    }
    if (item.state === 'maint') {
      return `${item.chromebook_id} — em manutenção.`;
    }
    return `${item.chromebook_id} — disponível${cartName ? ` (${cartName}, andar ${shelf})` : ' (fora dos carrinhos)'}.`;
  };

  return (
    <section
      id="fleet"
      className="zl-fleet zl-panel w-full max-w-5xl mx-auto mt-8"
      data-f={activeFilter ?? undefined}
      aria-labelledby="zl-fh"
    >
      {/* Cabeçalho (.fph) */}
      <div className="zl-fph">
        <div className="zl-ft">
          <h2 id="zl-fh">Carrinhos agora</h2>
          <p>
            {counts.totalCarts} {counts.totalCarts === 1 ? 'carrinho' : 'carrinhos'},{' '}
            {counts.occupiedSlots} de {counts.totalSlots} espaços ocupados
          </p>
        </div>
        <button
          type="button"
          className="zl-kebab"
          onClick={load}
          title="Atualizar carrinhos"
          aria-label="Atualizar carrinhos"
        >
          {loading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <MoreVertical className="h-4 w-4" />}
        </button>
      </div>

      {/* Régua de Proporção (.pbar) */}
      <div className="zl-pbar" aria-hidden="true">
        <i className="b-free" style={{ flexGrow: counts.free }} />
        <i className="b-loose" style={{ flexGrow: counts.loose }} />
        <i className="b-use" style={{ flexGrow: counts.use }} />
        <i className="b-warn" style={{ flexGrow: counts.warn }} />
        <i className="b-crit" style={{ flexGrow: counts.crit }} />
        <i className="b-maint" style={{ flexGrow: counts.maint }} />
        <i className="b-vago" style={{ flexGrow: counts.vago }} />
      </div>

      {/* Legenda com Números Grandes (.leg) */}
      <div className="zl-leg" role="group" aria-label="Filtrar o mapa">
        {legendItems.map((entry) => (
          <button
            key={entry.key}
            type="button"
            className="zl-lg"
            aria-pressed={activeFilter === entry.key}
            onClick={() => setActiveFilter((prev) => (prev === entry.key ? null : entry.key))}
          >
            <span className="ln">
              <i className={`zl-sw ${entry.key}`} />
              <b>{entry.count}</b>
            </span>
            <span className="lb">{entry.label}</span>
          </button>
        ))}
      </div>

      {/* Carrinhos com Prateleiras (.carts) */}
      <div className="zl-carts">
        {snapshot?.carts.map((cart) => {
          const availableCount = cart.slots.filter((s) => s && s.state === 'free').length;
          return (
            <div key={cart.id} className="zl-cart">
              <div className="zl-cn">
                <b>
                  {cart.name}
                  <MoreVertical className="h-3.5 w-3.5 opacity-55" />
                </b>
                <span>{availableCount} disponíveis</span>
              </div>

              <div className="zl-shelves">
                {Array.from({ length: cart.shelves }).map((_, shelfIdx) => (
                  <div key={shelfIdx} className="zl-shelf">
                    <span className="zl-shl" title={`Andar ${shelfIdx + 1}`}>
                      {shelfIdx + 1}
                    </span>
                    <div
                      className="zl-slots"
                      style={{ '--cols': cart.per_shelf } as React.CSSProperties}
                    >
                      {Array.from({ length: cart.per_shelf }).map((__, colIdx) => {
                        const slotIndex = shelfIdx * cart.per_shelf + colIdx;
                        const item = cart.slots[slotIndex];
                        const stateClass = item ? `s-${item.state}` : 's-vago';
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
                            onMouseEnter={() =>
                              setHoverInfo(formatSlotLegend(item, cart.name, shelfIdx + 1))
                            }
                            onMouseLeave={() => setHoverInfo(null)}
                            onClick={() => {
                              if (!item) {
                                if (selectedItem) {
                                  handleMoveToSlot(selectedItem, cart.id, slotIndex);
                                }
                                return;
                              }
                              setHoverInfo(formatSlotLegend(item, cart.name, shelfIdx + 1));
                              if (canMove(item)) {
                                setSelectedItem((prev) => (prev?.id === item.id ? null : item));
                              }
                            }}
                            className={`zl-sl ${stateClass} ${isSelected ? 'sel-src' : ''} ${isLanded ? 'land' : ''}`}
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
      </div>

      {/* Bandeja Inferior: Fora dos carrinhos (.tray) */}
      <div
        className="zl-tray"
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
        <div className="zl-tn">
          <b>Fora dos carrinhos</b>
          <span>{snapshot?.looseItems.length ?? 0} soltos</span>
        </div>

        <div className="zl-shelves">
          <div className="zl-shelf">
            <span className="zl-shl" />
            <div className="zl-slots zl-tslots" style={{ '--cols': 18 } as React.CSSProperties}>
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
                      onMouseEnter={() => setHoverInfo(formatSlotLegend(item))}
                      onMouseLeave={() => setHoverInfo(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setHoverInfo(formatSlotLegend(item));
                        if (canMove(item)) {
                          setSelectedItem((prev) => (prev?.id === item.id ? null : item));
                        }
                      }}
                      className={`zl-sl s-${item.state} ${isSelected ? 'sel-src' : ''}`}
                    >
                      {shortNum(item.chromebook_id)}
                    </div>
                  );
                })
              ) : (
                <span className="text-xs opacity-60 col-span-full py-1 px-2">
                  Nenhum equipamento solto
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Barra de status / seleção apenas quando houver interação */}
      {(selectedItem || hoverInfo) && (
        <div className="zl-foot-info">
          <span>
            {selectedItem
              ? `Selecionado: ${selectedItem.chromebook_id} — toque em um nicho vago ou na bandeja para mover.`
              : hoverInfo}
          </span>
          {selectedItem && (
            <button
              type="button"
              onClick={() => setSelectedItem(null)}
              className="text-xs font-semibold underline cursor-pointer"
            >
              Cancelar seleção
            </button>
          )}
        </div>
      )}
    </section>
  );
};
