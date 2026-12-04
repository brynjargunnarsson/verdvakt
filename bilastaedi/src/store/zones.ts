import { create } from 'zustand';
import { ZONES } from '../config/tariffs';
import type { Zone } from '../domain/types';
import { parkingProvider } from '../providers';

interface ZonesState {
  zones: Zone[];
  refresh(): Promise<void>;
}

/** Svæði frá provider; config-gildin eru notuð þar til svar berst (eða ef villa). */
export const useZones = create<ZonesState>()((set) => ({
  zones: ZONES,
  async refresh() {
    try {
      set({ zones: await parkingProvider.getZones() });
    } catch {
      // Höldum fyrri gildum
    }
  },
}));

export function findZone(zones: Zone[], id: string): Zone | undefined {
  return zones.find((z) => z.id === id) ?? ZONES.find((z) => z.id === id);
}
