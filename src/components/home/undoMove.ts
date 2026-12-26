import { toast } from 'sonner';
import { assignChromebookToSlot, removeChromebookToTray } from '@/services/cartService';
import type { CartsSnapshot } from '@/types/carts';

/** Onde o aparelho estava antes de ser movido (carrinho, espaço ou fora). */
export function originOf(snapshot: CartsSnapshot | null, id: string) {
  if (!snapshot) return null;
  return (
    [...snapshot.looseItems, ...snapshot.carts.flatMap((c) => c.slots)].find((i) => i?.id === id) || null
  );
}

export function toastUndo(
  message: string,
  id: string,
  origin: ReturnType<typeof originOf>,
  onRefresh: () => unknown
) {
  toast.success(message, {
    duration: 8000,
    action: origin && {
      label: 'Desfazer',
      onClick: async () => {
        try {
          if (origin.cart_id && origin.cart_slot != null) {
            await assignChromebookToSlot(id, origin.cart_id, origin.cart_slot);
          } else {
            await removeChromebookToTray(id);
          }
          toast.success('Movimentação desfeita');
        } catch (err: any) {
          toast.error(err?.message || 'Não foi possível desfazer.');
        }
        await onRefresh();
      },
    },
  });
}
