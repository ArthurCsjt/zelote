import { useSyncExternalStore } from 'react';

// Barra lateral aberta (com nomes) ou fechada. Fica guardado neste navegador.
const KEY = 'zelote-rail-open';
const listeners = new Set<() => void>();
let open = (() => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
})();

export function toggleRail() {
  open = !open;
  try {
    localStorage.setItem(KEY, open ? '1' : '0');
  } catch {
    /* sem armazenamento: vale só até recarregar */
  }
  listeners.forEach((l) => l());
}

export const useRailOpen = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => open
  );
