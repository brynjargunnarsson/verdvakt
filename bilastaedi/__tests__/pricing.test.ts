import {
  calculateParkingFee,
  calculateTotals,
  chargeableMs,
  dayTypeOf,
  isChargeableAt,
  MINUTE_MS,
  nextChargeChange,
  roundChargeableMinutes,
} from '../src/domain/pricing';
import { hm } from '../src/config/tariffs';
import type { TariffSchedule, Zone } from '../src/domain/types';

// Reykjavík = UTC+0 allt árið, svo 'Z' tímar eru staðartími.
const at = (s: string) => Date.parse(`${s}:00Z`);
const minutes = (ms: number) => ms / MINUTE_MS;

// Prófunargjaldskrá (óháð staðgengilsgildum í config)
const schedule: TariffSchedule = {
  weekday: { from: hm('09:00'), to: hm('18:00') },
  saturday: { from: hm('10:00'), to: hm('16:00') },
  sunday: null,
};
const zone: Pick<Zone, 'hourlyRateIsk' | 'schedule'> = { hourlyRateIsk: 600, schedule };

// 2026-12-04 er föstudagur, 05 laugardagur, 06 sunnudagur, 07 mánudagur.
describe('dayTypeOf', () => {
  it('þekkir vikudaga, helgar og frídaga', () => {
    expect(dayTypeOf(at('2026-12-04T12:00'))).toBe('weekday');
    expect(dayTypeOf(at('2026-12-05T12:00'))).toBe('saturday');
    expect(dayTypeOf(at('2026-12-06T12:00'))).toBe('sunday');
    expect(dayTypeOf(at('2026-12-25T12:00'), ['2026-12-25'])).toBe('holiday');
  });
});

describe('chargeableMs', () => {
  it('staða innan gjaldskyldutíma telst öll', () => {
    expect(minutes(chargeableMs(at('2026-12-04T10:00'), at('2026-12-04T11:30'), schedule))).toBe(90);
  });

  it('staða sem nær yfir lok gjaldskyldutíma telst aðeins að lokum', () => {
    expect(minutes(chargeableMs(at('2026-12-04T17:30'), at('2026-12-04T19:00'), schedule))).toBe(30);
  });

  it('staða sem hefst fyrir gjaldskyldutíma telst frá upphafi hans', () => {
    expect(minutes(chargeableMs(at('2026-12-04T08:00'), at('2026-12-04T09:45'), schedule))).toBe(45);
  });

  it('staða alfarið utan gjaldskyldutíma er gjaldfrjáls', () => {
    expect(chargeableMs(at('2026-12-04T19:00'), at('2026-12-04T23:00'), schedule)).toBe(0);
  });

  it('staða yfir miðnætti á virkum degi telur báða daga rétt', () => {
    // Mið 17:00 → fim 10:00: 60 mín (17–18) + 60 mín (9–10)
    expect(minutes(chargeableMs(at('2026-12-02T17:00'), at('2026-12-03T10:00'), schedule))).toBe(120);
  });

  it('föstudagur yfir á laugardag notar laugardagsreglu', () => {
    // fös 17:00 → lau 11:00: 60 (fös 17–18) + 60 (lau 10–11)
    expect(minutes(chargeableMs(at('2026-12-04T17:00'), at('2026-12-05T11:00'), schedule))).toBe(120);
  });

  it('sunnudagur er gjaldfrjáls', () => {
    expect(chargeableMs(at('2026-12-06T09:00'), at('2026-12-06T20:00'), schedule)).toBe(0);
  });

  it('heil helgi: aðeins laugardagstíminn telst', () => {
    // fös 18:00 → mán 09:00 = lau 10–16 = 360 mín
    expect(minutes(chargeableMs(at('2026-12-04T18:00'), at('2026-12-07T09:00'), schedule))).toBe(360);
  });

  it('margra daga staða: mán–mið', () => {
    // mán 00:00 → mið 00:00 = 2 × 540
    expect(minutes(chargeableMs(at('2026-12-07T00:00'), at('2026-12-09T00:00'), schedule))).toBe(1080);
  });

  it('frídagur notar sunnudagsreglu ef holiday er ekki skilgreint', () => {
    expect(chargeableMs(at('2026-12-25T09:00'), at('2026-12-25T18:00'), schedule, ['2026-12-25'])).toBe(0);
  });

  it('frídagur notar holiday-reglu ef hún er skilgreind', () => {
    const s: TariffSchedule = { ...schedule, holiday: { from: hm('12:00'), to: hm('14:00') } };
    expect(minutes(chargeableMs(at('2026-12-25T09:00'), at('2026-12-25T18:00'), s, ['2026-12-25']))).toBe(120);
  });

  it('gjaldskyldutími til miðnættis (24:00) virkar', () => {
    const s: TariffSchedule = { weekday: { from: hm('20:00'), to: 24 * 60 }, saturday: null, sunday: null };
    expect(minutes(chargeableMs(at('2026-12-03T23:00'), at('2026-12-04T01:00'), s))).toBe(60);
  });

  it('endir á undan upphafi skilar 0', () => {
    expect(chargeableMs(at('2026-12-04T12:00'), at('2026-12-04T11:00'), schedule)).toBe(0);
  });
});

describe('roundChargeableMinutes', () => {
  it('námundar upp að byrjaðri mínútu', () => {
    expect(roundChargeableMinutes(0)).toBe(0);
    expect(roundChargeableMinutes(1)).toBe(1);
    expect(roundChargeableMinutes(60 * MINUTE_MS)).toBe(60);
    expect(roundChargeableMinutes(60 * MINUTE_MS + 1)).toBe(61);
  });

  it('styður stærri blokkir', () => {
    expect(roundChargeableMinutes(16 * MINUTE_MS, 15)).toBe(30);
  });
});

describe('calculateParkingFee', () => {
  it('reiknar gjald hlutfallslega af klukkustundargjaldi', () => {
    const r = calculateParkingFee(at('2026-12-04T10:00'), at('2026-12-04T11:30'), zone);
    expect(r).toEqual({ durationMinutes: 90, chargeableMinutes: 90, feeIsk: 900 });
  });

  it('námundar í heilar krónur', () => {
    const z = { ...zone, hourlyRateIsk: 250 };
    // 7 mín × 250/60 = 29,17 → 29
    expect(calculateParkingFee(at('2026-12-04T10:00'), at('2026-12-04T10:07'), z).feeIsk).toBe(29);
  });

  it('staða yfir lok gjaldskyldutíma: aðeins gjaldskyldi hlutinn', () => {
    const r = calculateParkingFee(at('2026-12-04T17:00'), at('2026-12-04T22:00'), zone);
    expect(r.durationMinutes).toBe(300);
    expect(r.chargeableMinutes).toBe(60);
    expect(r.feeIsk).toBe(600);
  });
});

describe('calculateTotals', () => {
  const fee = { perSessionIsk: 50, chargeWhenParkingFeeIsZero: false };
  it('bætir þjónustugjaldi við', () => {
    expect(calculateTotals(900, fee)).toEqual({ parkingFeeIsk: 900, serviceFeeIsk: 50, totalIsk: 950 });
  });
  it('sleppir þjónustugjaldi ef stöðugjald er 0 (sjálfgefið)', () => {
    expect(calculateTotals(0, fee).totalIsk).toBe(0);
    expect(calculateTotals(0, { ...fee, chargeWhenParkingFeeIsZero: true }).totalIsk).toBe(50);
  });
});

describe('isChargeableAt / nextChargeChange', () => {
  it('segir rétt til um gjaldskyldu', () => {
    expect(isChargeableAt(at('2026-12-04T08:59'), schedule)).toBe(false);
    expect(isChargeableAt(at('2026-12-04T09:00'), schedule)).toBe(true);
    expect(isChargeableAt(at('2026-12-04T18:00'), schedule)).toBe(false);
  });

  it('finnur hvenær gjaldskyldu lýkur', () => {
    expect(nextChargeChange(at('2026-12-04T12:00'), schedule)).toEqual({ at: at('2026-12-04T18:00'), chargeable: false });
  });

  it('finnur næsta upphaf yfir helgi', () => {
    // laugardagskvöld → mánudagur 09:00
    expect(nextChargeChange(at('2026-12-05T17:00'), schedule)).toEqual({ at: at('2026-12-07T09:00'), chargeable: true });
  });
});
