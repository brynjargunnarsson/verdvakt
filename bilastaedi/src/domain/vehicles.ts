import type { Vehicle } from './types';

/** Tryggir að nákvæmlega einn bíll sé sjálfgefinn (ef einhver er til). */
export function withSingleDefault(vehicles: Vehicle[], preferId?: string): Vehicle[] {
  if (vehicles.length === 0) return vehicles;
  const target =
    (preferId && vehicles.find((v) => v.id === preferId)?.id) ??
    vehicles.find((v) => v.isDefault)?.id ??
    vehicles[0].id;
  return vehicles.map((v) => ({ ...v, isDefault: v.id === target }));
}
