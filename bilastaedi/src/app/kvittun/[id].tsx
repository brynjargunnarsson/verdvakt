import { goBack } from '../../lib/nav';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Share } from 'react-native';
import { AppText, BigButton, Card, KeyValue, Notice, Screen } from '../../components/ui';
import { USING_MOCK_PROVIDERS } from '../../config/providers';
import { formatPlate } from '../../domain/plate';
import { t } from '../../i18n';
import { formatDate, formatDuration, formatIsk, formatTime } from '../../lib/format';
import { errorCodeOf } from '../../providers/errors';
import { receiptToText } from '../../services/receiptText';
import { useSessions } from '../../store/sessions';

export default function ReceiptScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const receipt = useSessions((s) => s.receipts.find((r) => r.id === id));
  const retryPayment = useSessions((s) => s.retryPayment);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!receipt) return <Screen><AppText variant="muted">{t('errors.NOT_FOUND')}</AppText></Screen>;

  async function onRetry() {
    setRetrying(true);
    setError(null);
    try {
      const r = await retryPayment(receipt!.id);
      if (r.paymentStatus !== 'paid') setError(t('errors.PAYMENT_DECLINED'));
    } catch (e) {
      setError(t(`errors.${errorCodeOf(e)}`));
    } finally {
      setRetrying(false);
    }
  }

  return (
    <Screen>
      {receipt.paymentStatus === 'failed' ? (
        <Card>
          <Notice tone="danger" text={`${t('receipt.paymentFailed')}. ${t('receipt.paymentFailedHint')}`} />
          {error ? <AppText style={{ fontWeight: '700' }}>{error}</AppText> : null}
          <BigButton label={t('receipt.retryPayment')} loading={retrying} onPress={onRetry} />
        </Card>
      ) : null}

      <Card>
        <AppText variant="small">{t('receipt.total')}</AppText>
        <AppText variant="huge" accessibilityLabel={`${t('receipt.total')} ${formatIsk(receipt.totalIsk)}`}>
          {formatIsk(receipt.totalIsk)}
        </AppText>
        <KeyValue label={t('receipt.date')} value={formatDate(receipt.startedAt)} />
        <KeyValue label={t('receipt.zone')} value={`${receipt.zoneId} – ${receipt.zoneName}`} />
        <KeyValue
          label={t('receipt.vehicle')}
          value={`${formatPlate(receipt.plate)}${receipt.vehicleNickname ? ` · ${receipt.vehicleNickname}` : ''}`}
        />
        <KeyValue label={t('receipt.start')} value={formatTime(receipt.startedAt)} />
        <KeyValue label={t('receipt.end')} value={formatTime(receipt.endedAt)} />
        <KeyValue label={t('receipt.duration')} value={formatDuration(receipt.durationMinutes)} />
        <KeyValue label={t('receipt.chargeable')} value={formatDuration(receipt.chargeableMinutes)} />
        <KeyValue label={t('receipt.rate')} value={t('common.perHour', { amount: formatIsk(receipt.hourlyRateIsk) })} />
        <KeyValue label={t('receipt.parkingFee')} value={formatIsk(receipt.parkingFeeIsk)} />
        <KeyValue label={t('receipt.serviceFee')} value={formatIsk(receipt.serviceFeeIsk)} />
        <KeyValue label={t('receipt.total')} value={formatIsk(receipt.totalIsk)} strong />
        {receipt.paymentStatus === 'paid' && receipt.totalIsk > 0 ? (
          <KeyValue label={t('receipt.paidWith')} value={receipt.paymentMethodLabel} />
        ) : null}
        <KeyValue label={t('receipt.reference')} value={receipt.providerRef} />
        {USING_MOCK_PROVIDERS ? <AppText variant="small">{t('receipt.mockNote')}</AppText> : null}
      </Card>

      <BigButton
        variant="secondary"
        label={t('receipt.share')}
        onPress={() => Share.share({ title: t('receipt.shareTitle'), message: receiptToText(receipt) }).catch(() => {})}
      />
      <BigButton label={t('common.close')} onPress={() => goBack()} />
    </Screen>
  );
}
