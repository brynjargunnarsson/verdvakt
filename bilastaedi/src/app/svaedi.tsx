import { AppText, Card, KeyValue, Notice, Screen } from '../components/ui';
import type { ChargeWindow } from '../domain/types';
import { t } from '../i18n';
import { formatIsk, formatMinuteOfDay } from '../lib/format';
import { useZones } from '../store/zones';

const fmt = (w: ChargeWindow | null | undefined) =>
  w ? `${formatMinuteOfDay(w.from)}–${formatMinuteOfDay(w.to)}` : t('zones.free');

export default function ZonesScreen() {
  const zones = useZones((s) => s.zones);
  return (
    <Screen>
      <Notice text={t('zones.placeholderNote')} />
      {zones.map((z) => (
        <Card key={z.id}>
          <AppText variant="title">{z.id}</AppText>
          <AppText variant="muted">{z.description ?? z.name}</AppText>
          <KeyValue label={t('receipt.rate')} value={t('common.perHour', { amount: formatIsk(z.hourlyRateIsk) })} strong />
          <KeyValue label={t('zones.weekdays')} value={fmt(z.schedule.weekday)} />
          <KeyValue label={t('zones.saturday')} value={fmt(z.schedule.saturday)} />
          <KeyValue label={t('zones.sunday')} value={fmt(z.schedule.sunday)} />
          <KeyValue label={t('zones.holidays')} value={fmt(z.schedule.holiday !== undefined ? z.schedule.holiday : z.schedule.sunday)} />
        </Card>
      ))}
    </Screen>
  );
}
