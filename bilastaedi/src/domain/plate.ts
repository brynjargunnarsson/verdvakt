/**
 * Íslensk bílnúmer.
 *
 * Almenn númer: tveir bókstafir, svo bókstafur eða tölustafur, svo tveir
 * tölustafir, t.d. AB123 eða ABC12. Notandi má slá inn með bili eða
 * bandstriki (AB-123, AB 123).
 * Einkanúmer: 2–6 bókstafir/tölustafir (íslenskir stafir leyfðir).
 *
 * ATH: reglur Samgöngustofu um leyfða stafi hafa ekki verið sannreyndar til
 * hlítar; þetta er hófleg staðfesting fyrir frumgerð.
 */

const STANDARD = /^[A-Z]{2}[A-Z0-9][0-9]{2}$/;
const PERSONAL = /^[A-ZÁÐÉÍÓÚÝÞÆÖ0-9]{2,6}$/;

export type PlateKind = 'standard' | 'personal';

/** Hástafir, fjarlægir bil og bandstrik. */
export function normalizePlate(input: string): string {
  return input.toLocaleUpperCase('is-IS').replace(/[\s\-–]/g, '');
}

export function plateKind(normalized: string): PlateKind | null {
  if (STANDARD.test(normalized)) return 'standard';
  if (PERSONAL.test(normalized)) return 'personal';
  return null;
}

export type PlateValidation =
  | { ok: true; plate: string; kind: PlateKind }
  | { ok: false; reason: 'empty' | 'format' };

/**
 * @param allowPersonal ef false er aðeins almennt snið samþykkt.
 */
export function validatePlate(input: string, allowPersonal = false): PlateValidation {
  const plate = normalizePlate(input);
  if (!plate) return { ok: false, reason: 'empty' };
  const kind = plateKind(plate);
  if (kind === 'standard' || (kind === 'personal' && allowPersonal)) {
    return { ok: true, plate, kind };
  }
  return { ok: false, reason: 'format' };
}

/** Birting: 'AB123' → 'AB 123'. Einkanúmer birtast óbreytt. */
export function formatPlate(plate: string): string {
  return STANDARD.test(plate) ? `${plate.slice(0, 2)} ${plate.slice(2)}` : plate;
}
