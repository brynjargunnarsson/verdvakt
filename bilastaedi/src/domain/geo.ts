/**
 * Tillaga að gjaldsvæði út frá staðsetningu. Notar einfalda GeoJSON-polygona.
 * Hnit í GeoJSON eru [lengdargráða, breiddargráða].
 */
import type { ZoneId } from './types';

export type Position = [number, number]; // [lng, lat]

export interface ZoneFeature {
  type: 'Feature';
  properties: { zoneId: ZoneId; priority?: number };
  geometry: { type: 'Polygon'; coordinates: Position[][] };
}

export interface ZoneFeatureCollection {
  type: 'FeatureCollection';
  features: ZoneFeature[];
}

/** Ray casting. `ring` er lokaður eða opinn hringur. */
export function pointInRing(point: Position, ring: Position[]): boolean {
  const [x, y] = point;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const intersects = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** Fyrsti hringur er ytri mörk, aðrir eru göt. */
export function pointInPolygon(point: Position, rings: Position[][]): boolean {
  if (rings.length === 0 || !pointInRing(point, rings[0])) return false;
  return !rings.slice(1).some((hole) => pointInRing(point, hole));
}

/**
 * Skilar svæði sem punkturinn er í. Ef svæði skarast vinnur það sem hefur
 * hæsta `priority` (t.d. P1 inni í P2).
 */
export function suggestZone(
  lat: number,
  lng: number,
  collection: ZoneFeatureCollection,
): ZoneId | null {
  const point: Position = [lng, lat];
  let best: { zoneId: ZoneId; priority: number } | null = null;
  for (const f of collection.features) {
    if (f.geometry.type !== 'Polygon') continue;
    if (!pointInPolygon(point, f.geometry.coordinates)) continue;
    const priority = f.properties.priority ?? 0;
    if (!best || priority > best.priority) best = { zoneId: f.properties.zoneId, priority };
  }
  return best?.zoneId ?? null;
}
