import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { validatePlate } from '../domain/plate';
import { withSingleDefault } from '../domain/vehicles';
import type { Vehicle } from '../domain/types';
import { newId } from '../lib/id';
import { appStorage } from './persist';

export type VehicleError = 'empty' | 'format' | 'duplicate';

export type VehicleInput = { plate: string; nickname: string; allowPersonal?: boolean };

interface VehiclesState {
  vehicles: Vehicle[];
  add(input: VehicleInput): { ok: true; vehicle: Vehicle } | { ok: false; error: VehicleError };
  update(id: string, input: VehicleInput): { ok: true } | { ok: false; error: VehicleError };
  remove(id: string): void;
  setDefault(id: string): void;
}

export const useVehicles = create<VehiclesState>()(
  persist(
    (set, get) => ({
      vehicles: [],
      add(input) {
        const r = validatePlate(input.plate, input.allowPersonal);
        if (!r.ok) return { ok: false, error: r.reason };
        if (get().vehicles.some((v) => v.plate === r.plate)) return { ok: false, error: 'duplicate' };
        const vehicle: Vehicle = {
          id: newId('v_'),
          plate: r.plate,
          nickname: input.nickname.trim(),
          isDefault: get().vehicles.length === 0,
          createdAt: Date.now(),
        };
        set({ vehicles: withSingleDefault([...get().vehicles, vehicle]) });
        return { ok: true, vehicle };
      },
      update(id, input) {
        const r = validatePlate(input.plate, input.allowPersonal);
        if (!r.ok) return { ok: false, error: r.reason };
        if (get().vehicles.some((v) => v.plate === r.plate && v.id !== id)) {
          return { ok: false, error: 'duplicate' };
        }
        set({
          vehicles: get().vehicles.map((v) =>
            v.id === id ? { ...v, plate: r.plate, nickname: input.nickname.trim() } : v,
          ),
        });
        return { ok: true };
      },
      remove(id) {
        set({ vehicles: withSingleDefault(get().vehicles.filter((v) => v.id !== id)) });
      },
      setDefault(id) {
        set({ vehicles: withSingleDefault(get().vehicles, id) });
      },
    }),
    { name: 'vehicles/v1', storage: appStorage },
  ),
);

export function getDefaultVehicle(vehicles: Vehicle[]): Vehicle | undefined {
  return vehicles.find((v) => v.isDefault) ?? vehicles[0];
}
