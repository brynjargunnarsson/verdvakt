/**
 * ============================================================================
 *  GJALDSKRÁ – STAÐGENGILSGILDI
 * ============================================================================
 *
 *  ⚠️  ÖLL GILDI Í ÞESSARI SKRÁ ERU STAÐGENGLAR EN EKKI STAÐREYNDIR.
 *
 *  Gjald á klst., gjaldskyldutími og frídagar hafa EKKI verið sannreynd.
 *  Áður en appið fer í notkun þarf að bera þau saman við gildandi gjaldskrá á
 *  https://reykjavik.is/bilastaedasjodur (eða fá þau beint úr API
 *  Bílastæðasjóðs, sjá BilastaedasjodurProvider í README).
 *
 *  Tímar eru í staðartíma Reykjavíkur. Ísland er á UTC+0 allt árið (ekkert
 *  sumartímabil), svo útreikningar nota UTC beint.
 * ============================================================================
 */
import type { ChargeWindow, TariffSchedule, Zone } from '../domain/types';

/** Hjálparfall: 'HH:MM' → mínútur frá miðnætti. */
export function hm(value: string): number {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}

const window = (from: string, to: string): ChargeWindow => ({ from: hm(from), to: hm(to) });

// STAÐGENGILL: algengt mynstur er virkir dagar að degi til og styttri tími á
// laugardögum. Sannreyna þarf.
const DEFAULT_SCHEDULE: TariffSchedule = {
  weekday: window('09:00', '18:00'),
  saturday: window('10:00', '16:00'),
  sunday: null,
  holiday: null,
};

// STAÐGENGILL: í sumum svæðum gæti gjaldskyldutími verið lengri.
const EXTENDED_SCHEDULE: TariffSchedule = {
  weekday: window('09:00', '21:00'),
  saturday: window('10:00', '21:00'),
  sunday: window('10:00', '21:00'),
  holiday: null,
};

export const ZONES: Zone[] = [
  {
    id: 'P1',
    name: 'Gjaldsvæði 1',
    description: 'Miðborgarkjarni (staðgengilsgögn)',
    kind: 'street',
    hourlyRateIsk: 600, // STAÐGENGILL – sannreyna
    schedule: EXTENDED_SCHEDULE,
  },
  {
    id: 'P2',
    name: 'Gjaldsvæði 2',
    description: 'Umhverfis miðborgarkjarna (staðgengilsgögn)',
    kind: 'street',
    hourlyRateIsk: 400, // STAÐGENGILL – sannreyna
    schedule: DEFAULT_SCHEDULE,
  },
  {
    id: 'P3',
    name: 'Gjaldsvæði 3',
    description: 'Jaðar miðborgar (staðgengilsgögn)',
    kind: 'street',
    hourlyRateIsk: 250, // STAÐGENGILL – sannreyna
    schedule: DEFAULT_SCHEDULE,
  },
  {
    id: 'P4',
    name: 'Gjaldsvæði 4',
    description: 'Ytri svæði (staðgengilsgögn)',
    kind: 'street',
    hourlyRateIsk: 200, // STAÐGENGILL – sannreyna
    schedule: { ...DEFAULT_SCHEDULE, saturday: null },
  },
];

/**
 * Almennir frídagar (YYYY-MM-DD) þar sem `holiday`-regla svæðis gildir
 * (sunnudagsregla ef `holiday` er ekki skilgreint).
 * STAÐGENGILL: aðeins fáeinir fastir dagar. Hreyfanlega frídaga (páska o.fl.)
 * þarf að bæta við eða fá úr API.
 */
export const PUBLIC_HOLIDAYS: string[] = [
  '2026-12-25',
  '2026-12-26',
  '2027-01-01',
  '2027-06-17',
];

export const BILLING = {
  /**
   * Hvernig gjaldskyldur tími er námundaður: 1 = rukkað á hverja byrjaða mínútu.
   * STAÐGENGILL – sannreyna hvernig Bílastæðasjóður reiknar.
   */
  roundUpToMinutes: 1,
};

/** Fyrirvari sem birtist í appinu þar til gildin hafa verið sannreynd. */
export const TARIFFS_ARE_PLACEHOLDERS = true;
