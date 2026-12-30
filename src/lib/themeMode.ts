import { useSyncExternalStore } from 'react';

// Tema escolhido (Claro, Azul ou Preto), o mesmo no menu do perfil e nas Configurações.
export type ThemeMode = 'light' | 'azul' | 'dark';
const listeners = new Set<() => void>();
let current: ThemeMode | null = null;

function read(): ThemeMode {
  if (current) return current;
  try {
    const saved = localStorage.getItem('zelote_theme_mode');
    if (saved === 'azul' || saved === 'dark' || saved === 'light') return (current = saved);
  } catch {
    /* sem armazenamento */
  }
  return (current = document.documentElement.classList.contains('dark') ? 'dark' : 'light');
}

export function setThemeModeValue(next: ThemeMode) {
  current = next;
  try {
    localStorage.setItem('zelote_theme_mode', next);
  } catch {
    /* sem armazenamento */
  }
  listeners.forEach((l) => l());
}

export const useThemeMode = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    read
  );
