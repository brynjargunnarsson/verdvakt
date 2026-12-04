import { MockParkingProvider } from '../src/providers/parking/MockParkingProvider';
import { MockPaymentProvider } from '../src/providers/payment/MockPaymentProvider';
import { ProviderError } from '../src/providers/errors';
import { createMemoryStorage } from '../src/lib/storage';
import { completeSession, estimateSessionCost, retryReceiptPayment } from '../src/services/parkingService';
import { planReminders } from '../src/services/reminders';
import { withSingleDefault } from '../src/domain/vehicles';
import { formatDuration, formatElapsed, formatIsk, formatRelativeDay } from '../src/lib/format';
import { hm } from '../src/config/tariffs';
import type { PaymentMethod, Vehicle, Zone } from '../src/domain/types';

const at = (s: string) => Date.parse(`${s}:00Z`);

const zone: Zone = {
  id: 'PX',
  name: 'Prófsvæði',
  kind: 'street',
  hourlyRateIsk: 600,
  schedule: { weekday: { from: hm('09:00'), to: hm('18:00') }, saturday: null, sunday: null },
};
const garage: Zone = { ...zone, id: 'G1', kind: 'garage' };

function setup(opts: { failureRate?: number; random?: () => number } = {}) {
  let clock = at('2026-12-04T10:00'); // föstudagur
  const storage = createMemoryStorage();
  const common = { latencyMs: [0, 0] as [number, number], now: () => clock, ...opts };
  const parking = new MockParkingProvider({ storage, zones: [zone, garage], holidays: [], ...common });
  const payment = new MockPaymentProvider(common);
  return {
    parking,
    payment,
    storage,
    advance: (minutes: number) => (clock += minutes * 60_000),
    setClock: (t: number) => (clock = t),
    deps: { parking, payment, serviceFee: { perSessionIsk: 50, chargeWhenParkingFeeIsZero: false }, now: () => clock },
  };
}

const card = (last4 = '4242'): PaymentMethod => ({
  id: 'pm1',
  brand: 'Visa',
  last4,
  expMonth: 12,
  expYear: 2030,
  token: 'tok',
});

describe('MockParkingProvider', () => {
  it('hefur og lýkur stöðu og reiknar gjald', async () => {
    const { parking, advance } = setup();
    const s = await parking.startParking({ vehicleId: 'v1', plate: 'AB123', zoneId: 'PX' });
    expect(s.status).toBe('active');
    expect(await parking.getActiveSession('AB123')).toMatchObject({ id: s.id });
    advance(90);
    const r = await parking.stopParking(s.id);
    expect(r.parkingFeeIsk).toBe(900);
    expect(r.chargeableMinutes).toBe(90);
    expect(r.session.status).toBe('ended');
    expect(await parking.getActiveSession('AB123')).toBeNull();
  });

  it('stopParking er idempotent', async () => {
    const { parking, advance } = setup();
    const s = await parking.startParking({ vehicleId: 'v1', plate: 'AB123', zoneId: 'PX' });
    advance(30);
    const a = await parking.stopParking(s.id);
    advance(30);
    const b = await parking.stopParking(s.id);
    expect(b).toEqual(a);
  });

  it('hafnar tveimur virkum stöðum fyrir sama bíl', async () => {
    const { parking } = setup();
    await parking.startParking({ vehicleId: 'v1', plate: 'AB123', zoneId: 'PX' });
    await expect(parking.startParking({ vehicleId: 'v1', plate: 'AB123', zoneId: 'PX' })).rejects.toMatchObject({
      code: 'ALREADY_ACTIVE',
    });
  });

  it('hafnar bílahúsum (ekki útfært) og óþekktum svæðum', async () => {
    const { parking } = setup();
    await expect(parking.startParking({ vehicleId: 'v', plate: 'AB123', zoneId: 'G1' })).rejects.toMatchObject({
      code: 'ZONE_UNAVAILABLE',
    });
    await expect(parking.startParking({ vehicleId: 'v', plate: 'AB123', zoneId: 'NOPE' })).rejects.toMatchObject({
      code: 'ZONE_UNAVAILABLE',
    });
  });

  it('lýkur stöðu sjálfkrafa við hámarkstíma og rukkar aðeins að honum', async () => {
    const { parking, advance } = setup();
    const s = await parking.startParking({
      vehicleId: 'v1',
      plate: 'AB123',
      zoneId: 'PX',
      maxEndAt: at('2026-12-04T11:00'),
    });
    advance(180);
    expect(await parking.getActiveSession('AB123')).toBeNull();
    const r = await parking.stopParking(s.id);
    expect(r.session.endedAt).toBe(at('2026-12-04T11:00'));
    expect(r.parkingFeeIsk).toBe(600);
  });

  it('hermir villur áður en ástandi er breytt', async () => {
    const { parking } = setup({ failureRate: 1, random: () => 0 });
    await expect(parking.startParking({ vehicleId: 'v', plate: 'AB123', zoneId: 'PX' })).rejects.toBeInstanceOf(
      ProviderError,
    );
  });

  it('geymir stöður milli tilvika (eins og þjónn)', async () => {
    const { parking, storage } = setup();
    const s = await parking.startParking({ vehicleId: 'v1', plate: 'AB123', zoneId: 'PX' });
    const again = new MockParkingProvider({ storage, zones: [zone], latencyMs: [0, 0] });
    expect((await again.getActiveSession('AB123'))?.id).toBe(s.id);
  });
});

describe('MockPaymentProvider', () => {
  it('skráir kort með aðeins síðustu 4 tölum', async () => {
    const { payment } = setup();
    const m = await payment.addCard({ brand: 'Visa', last4: '4242', expMonth: 1, expYear: 2030 });
    expect(m.last4).toBe('4242');
    expect(JSON.stringify(m)).not.toMatch(/\d{12,}/);
    await expect(payment.addCard({ brand: 'Visa', last4: '42', expMonth: 1, expYear: 2030 })).rejects.toThrow();
  });

  it('hafnar korti sem endar á 0000 og rukkar ekki tvisvar fyrir sömu tilvísun', async () => {
    const { payment } = setup();
    await expect(payment.charge({ amountIsk: 100, method: card('0000'), reference: 'x', description: '' })).rejects.toMatchObject({
      code: 'PAYMENT_DECLINED',
    });
    const a = await payment.charge({ amountIsk: 100, method: card(), reference: 'y', description: '' });
    const b = await payment.charge({ amountIsk: 100, method: card(), reference: 'y', description: '' });
    expect(a).toEqual(b);
  });
});

describe('parkingService', () => {
  it('býr til kvittun með þjónustugjaldi', async () => {
    const { parking, advance, deps } = setup();
    const s = await parking.startParking({ vehicleId: 'v1', plate: 'AB123', zoneId: 'PX' });
    advance(60);
    const { receipt } = await completeSession(deps, {
      session: s,
      zone,
      vehicleNickname: 'Fjölskyldubíll',
      method: card(),
    });
    expect(receipt).toMatchObject({
      parkingFeeIsk: 600,
      serviceFeeIsk: 50,
      totalIsk: 650,
      durationMinutes: 60,
      paymentStatus: 'paid',
      paymentMethodLabel: 'Visa •••• 4242',
      zoneName: 'Prófsvæði',
    });
  });

  it('kvittun verður til þótt greiðslu sé hafnað, og hægt að reyna aftur', async () => {
    const { parking, advance, deps } = setup();
    const s = await parking.startParking({ vehicleId: 'v1', plate: 'AB123', zoneId: 'PX' });
    advance(10);
    const { receipt } = await completeSession(deps, { session: s, zone, vehicleNickname: '', method: card('0000') });
    expect(receipt.paymentStatus).toBe('failed');
    const retried = await retryReceiptPayment(deps, receipt, card('1111'));
    expect(retried.paymentStatus).toBe('paid');
    expect(retried.paymentRef).toBeTruthy();
  });

  it('ekkert rukkað utan gjaldskyldutíma', async () => {
    const { parking, setClock, deps } = setup();
    setClock(at('2026-12-04T19:00'));
    const s = await parking.startParking({ vehicleId: 'v1', plate: 'AB123', zoneId: 'PX' });
    setClock(at('2026-12-04T21:00'));
    const { receipt } = await completeSession(deps, { session: s, zone, vehicleNickname: '', method: null });
    expect(receipt.totalIsk).toBe(0);
    expect(receipt.paymentStatus).toBe('paid');
  });

  it('villa í stopParking kastast áfram (staðan helst virk)', async () => {
    const { parking, deps } = setup();
    const s = await parking.startParking({ vehicleId: 'v1', plate: 'AB123', zoneId: 'PX' });
    const failing = { ...deps, parking: { ...parking, stopParking: () => Promise.reject(new ProviderError('NETWORK')) } };
    await expect(
      completeSession(failing as never, { session: s, zone, vehicleNickname: '', method: card() }),
    ).rejects.toMatchObject({ code: 'NETWORK' });
    expect(await parking.getActiveSession('AB123')).not.toBeNull();
  });

  it('áætlaður kostnaður stöðvast við hámarkstíma', () => {
    const fee = { perSessionIsk: 50, chargeWhenParkingFeeIsZero: false };
    const s = { startedAt: at('2026-12-04T10:00'), maxEndAt: at('2026-12-04T10:30') };
    expect(estimateSessionCost(s, zone, at('2026-12-04T12:00'), fee)).toMatchObject({ feeIsk: 300, totalIsk: 350 });
  });
});

describe('áminningar', () => {
  const opts = { longSessionMinutes: 120, beforeMaxEndMinutes: 10, plateLabel: 'AB 123', zoneLabel: 'P1' };

  it('langtímaáminning eftir 2 klst.', () => {
    const plan = planReminders({ startedAt: at('2026-12-04T10:00') }, opts, at('2026-12-04T10:00'));
    expect(plan).toHaveLength(1);
    expect(plan[0]).toMatchObject({ kind: 'long', at: at('2026-12-04T12:00') });
    expect(plan[0].body).toContain('AB 123');
  });

  it('hámarkstími: viðvörun fyrir og við lok, engin langtímaáminning ef hún kemur á eftir', () => {
    const plan = planReminders(
      { startedAt: at('2026-12-04T10:00'), maxEndAt: at('2026-12-04T11:00') },
      opts,
      at('2026-12-04T10:00'),
    );
    expect(plan.map((p) => p.kind)).toEqual(['maxSoon', 'maxReached']);
    expect(plan[0].at).toBe(at('2026-12-04T10:50'));
  });

  it('sleppir áminningum í fortíð og slökktum', () => {
    const plan = planReminders({ startedAt: at('2026-12-04T10:00') }, { ...opts, longSessionMinutes: null }, at('2026-12-04T10:00'));
    expect(plan).toEqual([]);
  });
});

describe('ýmislegt', () => {
  it('einn sjálfgefinn bíll', () => {
    const v = (id: string, isDefault = false): Vehicle => ({ id, plate: id, nickname: '', isDefault, createdAt: 0 });
    expect(withSingleDefault([v('a'), v('b')]).map((x) => x.isDefault)).toEqual([true, false]);
    expect(withSingleDefault([v('a', true), v('b')], 'b').map((x) => x.isDefault)).toEqual([false, true]);
    expect(withSingleDefault([v('a'), v('b', true)]).map((x) => x.isDefault)).toEqual([false, true]);
  });

  it('sniðmótun', () => {
    expect(formatIsk(1234567)).toBe('1.234.567 kr.');
    expect(formatIsk(50)).toBe('50 kr.');
    expect(formatElapsed(65_000)).toBe('01:05');
    expect(formatDuration(60)).toBe('1 klst.');
    expect(formatDuration(95)).toBe('1 klst. 35 mín.');
    expect(formatDuration(45)).toBe('45 mín.');
    expect(formatElapsed(3_725_000)).toBe('1:02:05');
    const now = at('2026-12-05T17:00'); // laugardagur
    expect(formatRelativeDay(at('2026-12-05T18:00'), now)).toBe('í dag kl. 18:00');
    expect(formatRelativeDay(at('2026-12-06T09:00'), now)).toBe('á morgun kl. 09:00');
    expect(formatRelativeDay(at('2026-12-07T09:00'), now)).toBe('á mánudag kl. 09:00');
  });
});

import { receiptToText } from '../src/services/receiptText';

describe('kvittun sem texti', () => {
  it('inniheldur helstu upplýsingar', () => {
    const text = receiptToText({
      id: 'r1', sessionId: 's1', providerRef: 'MOCK-1', zoneId: 'P1', zoneName: 'Gjaldsvæði 1',
      plate: 'AB123', vehicleNickname: 'Rauði', startedAt: at('2026-12-04T10:00'), endedAt: at('2026-12-04T11:30'),
      durationMinutes: 90, chargeableMinutes: 90, hourlyRateIsk: 600, parkingFeeIsk: 900, serviceFeeIsk: 50,
      totalIsk: 950, paymentMethodLabel: 'Visa •••• 4242', paymentStatus: 'paid', createdAt: 0,
    });
    expect(text).toContain('AB 123 (Rauði)');
    expect(text).toContain('950 kr.');
    expect(text).toContain('10:00');
    expect(text).toContain('Visa •••• 4242');
  });
});
