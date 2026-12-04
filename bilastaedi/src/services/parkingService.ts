/**
 * Ferlar sem tengja saman ParkingProvider og PaymentProvider. Tekur við
 * háðum hlutum sem færibreytum svo auðvelt sé að prófa.
 */
import { BILLING, PUBLIC_HOLIDAYS } from '../config/tariffs';
import { calculateParkingFee, calculateTotals, type ServiceFeeConfig } from '../domain/pricing';
import type { ParkingSession, PaymentMethod, Receipt, Zone } from '../domain/types';
import { newId } from '../lib/id';
import { errorCodeOf } from '../providers/errors';
import type { ParkingProvider } from '../providers/parking/ParkingProvider';
import type { PaymentProvider } from '../providers/payment/PaymentProvider';

export interface ServiceDeps {
  parking: ParkingProvider;
  payment: PaymentProvider;
  serviceFee: ServiceFeeConfig;
  now?: () => number;
}

export function paymentMethodLabel(method: PaymentMethod | null): string {
  return method ? `${method.brand} •••• ${method.last4}` : '—';
}

/** Áætlaður kostnaður á meðan staða varir (endanlegt gjald kemur frá provider). */
export function estimateSessionCost(
  session: Pick<ParkingSession, 'startedAt' | 'maxEndAt'>,
  zone: Pick<Zone, 'hourlyRateIsk' | 'schedule'>,
  now: number,
  serviceFee: ServiceFeeConfig,
) {
  const end = session.maxEndAt !== undefined ? Math.min(now, session.maxEndAt) : now;
  const fee = calculateParkingFee(session.startedAt, end, zone, {
    holidays: PUBLIC_HOLIDAYS,
    roundUpToMinutes: BILLING.roundUpToMinutes,
  });
  return { ...fee, ...calculateTotals(fee.feeIsk, serviceFee) };
}

async function tryCharge(
  deps: ServiceDeps,
  amountIsk: number,
  method: PaymentMethod | null,
  reference: string,
  description: string,
): Promise<Pick<Receipt, 'paymentStatus' | 'paymentRef'>> {
  if (amountIsk <= 0) return { paymentStatus: 'paid' };
  if (!method) return { paymentStatus: 'failed' };
  try {
    const { paymentRef } = await deps.payment.charge({ amountIsk, method, reference, description });
    return { paymentStatus: 'paid', paymentRef };
  } catch (e) {
    if (__DEV__ && errorCodeOf(e) === 'UNKNOWN') console.warn('Greiðsla mistókst', e);
    return { paymentStatus: 'failed' };
  }
}

/**
 * Lýkur stöðu hjá provider og greiðir. Ef `stopParking` mistekst kastast
 * villan áfram (staðan er þá enn virk og má reyna aftur). Ef greiðsla
 * mistekst verður samt til kvittun með paymentStatus 'failed'.
 */
export async function completeSession(
  deps: ServiceDeps,
  args: {
    session: ParkingSession;
    zone: Pick<Zone, 'id' | 'name'>;
    vehicleNickname: string;
    method: PaymentMethod | null;
  },
): Promise<{ receipt: Receipt; endedSession: ParkingSession }> {
  const now = deps.now ?? Date.now;
  const result = await deps.parking.stopParking(args.session.id);
  const ended = result.session;
  const totals = calculateTotals(result.parkingFeeIsk, deps.serviceFee);
  const endedAt = ended.endedAt ?? now();

  const payment = await tryCharge(
    deps,
    totals.totalIsk,
    args.method,
    ended.id,
    `Bílastæði ${args.zone.id} ${ended.plate}`,
  );

  const receipt: Receipt = {
    id: newId('rc_'),
    sessionId: ended.id,
    providerRef: ended.providerRef,
    zoneId: args.zone.id,
    zoneName: args.zone.name,
    plate: ended.plate,
    vehicleNickname: args.vehicleNickname,
    startedAt: ended.startedAt,
    endedAt,
    durationMinutes: Math.max(0, Math.floor((endedAt - ended.startedAt) / 60_000)),
    chargeableMinutes: result.chargeableMinutes,
    hourlyRateIsk: result.hourlyRateIsk,
    ...totals,
    paymentMethodLabel: paymentMethodLabel(args.method),
    ...payment,
    createdAt: now(),
  };
  return { receipt, endedSession: ended };
}

/** Reynir aftur greiðslu fyrir kvittun sem mistókst. */
export async function retryReceiptPayment(
  deps: ServiceDeps,
  receipt: Receipt,
  method: PaymentMethod | null,
): Promise<Receipt> {
  if (receipt.paymentStatus === 'paid') return receipt;
  const payment = await tryCharge(
    deps,
    receipt.totalIsk,
    method,
    receipt.sessionId,
    `Bílastæði ${receipt.zoneId} ${receipt.plate}`,
  );
  return { ...receipt, ...payment, paymentMethodLabel: paymentMethodLabel(method) };
}
