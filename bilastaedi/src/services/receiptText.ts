import { USING_MOCK_PROVIDERS } from '../config/providers';
import { formatPlate } from '../domain/plate';
import type { Receipt } from '../domain/types';
import { t } from '../i18n';
import { formatDate, formatDuration, formatIsk, formatTime } from '../lib/format';

/** Kvittun sem texti til að deila (tölvupóstur, skilaboð o.fl.). */
export function receiptToText(r: Receipt): string {
  const lines = [
    t('receipt.shareTitle'),
    '',
    `${t('receipt.date')}: ${formatDate(r.startedAt)}`,
    `${t('receipt.zone')}: ${r.zoneId} – ${r.zoneName}`,
    `${t('receipt.vehicle')}: ${formatPlate(r.plate)}${r.vehicleNickname ? ` (${r.vehicleNickname})` : ''}`,
    `${t('receipt.start')}: ${formatTime(r.startedAt)}`,
    `${t('receipt.end')}: ${formatTime(r.endedAt)}`,
    `${t('receipt.duration')}: ${formatDuration(r.durationMinutes)}`,
    `${t('receipt.chargeable')}: ${formatDuration(r.chargeableMinutes)}`,
    `${t('receipt.parkingFee')}: ${formatIsk(r.parkingFeeIsk)}`,
    `${t('receipt.serviceFee')}: ${formatIsk(r.serviceFeeIsk)}`,
    `${t('receipt.total')}: ${formatIsk(r.totalIsk)}`,
    r.paymentStatus === 'paid'
      ? `${t('receipt.paidWith')}: ${r.paymentMethodLabel}`
      : t('receipt.paymentFailed'),
    `${t('receipt.reference')}: ${r.providerRef}${r.paymentRef ? ` / ${r.paymentRef}` : ''}`,
  ];
  if (USING_MOCK_PROVIDERS) lines.push('', t('receipt.mockNote'));
  return lines.join('\n');
}
