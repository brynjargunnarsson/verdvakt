/**
 * Gjaldútreikningur – hrein föll án hliðarverkana.
 *
 * Tímar eru epoch-ms. Ísland er á UTC+0 allt árið, svo „staðartími Reykjavíkur“
 * er reiknaður með UTC-aðferðum Date (getUTCDay o.s.frv.). Þannig verður
 * niðurstaðan sú sama óháð tímabelti tækisins.
 */
import type { ChargeWindow, TariffSchedule, Zone } from './types';

export const MINUTE_MS = 60_000;
export const DAY_MS = 24 * 60 * MINUTE_MS;

export type DayType = 'weekday' | 'saturday' | 'sunday' | 'holiday';

export interface PricingOptions {
  /** Frídagar á forminu YYYY-MM-DD. */
  holidays?: readonly string[];
  /** Námundun gjaldskylds tíma upp að næstu N mínútum. Sjálfgefið 1. */
  roundUpToMinutes?: number;
}

/** Upphaf dags (miðnætti) í Reykjavík fyrir gefinn tíma. */
export function startOfDay(t: number): number {
  return Math.floor(t / DAY_MS) * DAY_MS;
}

export function isoDate(t: number): string {
  return new Date(t).toISOString().slice(0, 10);
}

export function dayTypeOf(t: number, holidays: readonly string[] = []): DayType {
  if (holidays.includes(isoDate(t))) return 'holiday';
  const dow = new Date(t).getUTCDay();
  if (dow === 0) return 'sunday';
  if (dow === 6) return 'saturday';
  return 'weekday';
}

export function windowForDay(
  dayStart: number,
  schedule: TariffSchedule,
  holidays: readonly string[] = [],
): ChargeWindow | null {
  const type = dayTypeOf(dayStart, holidays);
  if (type === 'holiday') {
    return schedule.holiday !== undefined ? schedule.holiday : schedule.sunday;
  }
  return schedule[type];
}

/**
 * Gjaldskyldur tími (ms) á bilinu [start, end): skörun bilsins við
 * gjaldskyldutíma hvers dags sem bilið nær yfir.
 */
export function chargeableMs(
  start: number,
  end: number,
  schedule: TariffSchedule,
  holidays: readonly string[] = [],
): number {
  if (!(end > start)) return 0;
  let total = 0;
  for (let day = startOfDay(start); day < end; day += DAY_MS) {
    const w = windowForDay(day, schedule, holidays);
    if (!w || w.to <= w.from) continue;
    const ws = day + w.from * MINUTE_MS;
    const we = day + w.to * MINUTE_MS;
    const overlap = Math.min(end, we) - Math.max(start, ws);
    if (overlap > 0) total += overlap;
  }
  return total;
}

export function roundChargeableMinutes(ms: number, roundUpToMinutes = 1): number {
  if (ms <= 0) return 0;
  const step = Math.max(1, Math.floor(roundUpToMinutes));
  return Math.ceil(ms / MINUTE_MS / step) * step;
}

export interface FeeResult {
  durationMinutes: number;
  chargeableMinutes: number;
  feeIsk: number;
}

/** Stöðugjald fyrir gefið tímabil og svæði, í heilum krónum. */
export function calculateParkingFee(
  start: number,
  end: number,
  zone: Pick<Zone, 'hourlyRateIsk' | 'schedule'>,
  options: PricingOptions = {},
): FeeResult {
  const ms = chargeableMs(start, end, zone.schedule, options.holidays);
  const chargeableMinutes = roundChargeableMinutes(ms, options.roundUpToMinutes);
  return {
    durationMinutes: Math.max(0, Math.floor((end - start) / MINUTE_MS)),
    chargeableMinutes,
    feeIsk: Math.round((chargeableMinutes * zone.hourlyRateIsk) / 60),
  };
}

export interface ServiceFeeConfig {
  perSessionIsk: number;
  chargeWhenParkingFeeIsZero: boolean;
}

export function calculateTotals(parkingFeeIsk: number, serviceFee: ServiceFeeConfig) {
  const serviceFeeIsk =
    parkingFeeIsk > 0 || serviceFee.chargeWhenParkingFeeIsZero ? serviceFee.perSessionIsk : 0;
  return { parkingFeeIsk, serviceFeeIsk, totalIsk: parkingFeeIsk + serviceFeeIsk };
}

/** Er gjaldskylda á gefnum tíma? */
export function isChargeableAt(
  t: number,
  schedule: TariffSchedule,
  holidays: readonly string[] = [],
): boolean {
  const day = startOfDay(t);
  const w = windowForDay(day, schedule, holidays);
  if (!w) return false;
  const minute = (t - day) / MINUTE_MS;
  return minute >= w.from && minute < w.to;
}

/**
 * Næsta breyting á gjaldskyldu eftir `t`: hvenær gjaldskylda hefst (ef
 * gjaldfrjálst núna) eða lýkur (ef gjaldskylt núna). Leitar allt að 14 daga.
 */
export function nextChargeChange(
  t: number,
  schedule: TariffSchedule,
  holidays: readonly string[] = [],
): { at: number; chargeable: boolean } | null {
  const now = isChargeableAt(t, schedule, holidays);
  for (let i = 0, day = startOfDay(t); i < 14; i++, day += DAY_MS) {
    const w = windowForDay(day, schedule, holidays);
    if (!w || w.to <= w.from) continue;
    const ws = day + w.from * MINUTE_MS;
    const we = day + w.to * MINUTE_MS;
    if (now && we > t) return { at: we, chargeable: false };
    if (!now && ws > t) return { at: ws, chargeable: true };
  }
  return null;
}
