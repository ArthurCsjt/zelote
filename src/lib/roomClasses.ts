import { useCallback, useEffect, useState } from 'react';
import * as reservationService from '@/services/reservationService';

// As turmas ficam só no nome do local ("SALA 19 - 5EFMB"). A planta lê daqui, ligando pelo número da sala.
export const roomKey = (name: string): string => {
  const title = name.split(' - ')[0].trim().toLowerCase();
  const number = title.match(/^sala\s*0*(\d+)\b/);
  return number ? `sala:${number[1]}` : title;
};
export const classesOf = (name: string) => name.split(' - ').slice(1).join(' - ').trim();

export function useRoomClasses() {
  const [spaces, setSpaces] = useState<{ id: string; name: string }[]>([]);
  const load = useCallback(async () => {
    try {
      setSpaces((await reservationService.getSpaces()) ?? []);
    } catch {
      setSpaces([]); // sem turmas, a planta continua funcionando
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const find = (roomName: string) => spaces.find((s) => roomKey(s.name) === roomKey(roomName));

  return {
    get: (roomName: string) => classesOf(find(roomName)?.name ?? ''),
    /** Grava no mesmo cadastro usado em Locais e turmas. */
    save: async (roomName: string, classes: string) => {
      const space = find(roomName);
      const title = (space?.name ?? roomName).split(' - ')[0].trim().toUpperCase();
      const name = classes.trim() ? `${title} - ${classes.trim().toUpperCase()}` : title;
      if (space) await reservationService.updateSpace(space.id, { name });
      else await reservationService.createSpace(name, '#3B82F6');
      await load();
    },
  };
}
