import { goBack } from '../../lib/nav';
import { useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { ActiveSessionCard } from '../../components/ActiveSessionCard';
import { AppText, Card, KeyValue, Screen } from '../../components/ui';
import { formatPlate } from '../../domain/plate';
import { t } from '../../i18n';
import { formatDateTime, formatIsk } from '../../lib/format';
import { useSessions } from '../../store/sessions';
import { useVehicles } from '../../store/vehicles';
import { findZone, useZones } from '../../store/zones';

export default function SessionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSessions((s) => s.active.find((x) => x.id === id));
  const zone = findZone(useZones((s) => s.zones), session?.zoneId ?? '');
  const vehicle = useVehicles((s) => s.vehicles.find((v) => v.id === session?.vehicleId));

  // Ef staðan hverfur (t.d. lauk sjálfkrafa) er farið til baka
  useEffect(() => {
    if (!session) goBack();
  }, [session]);

  if (!session) return <Screen><AppText variant="muted">{t('home.noActive')}</AppText></Screen>;

  return (
    <Screen>
      <ActiveSessionCard session={session} large />
      <Card>
        <KeyValue label={t('receipt.zone')} value={zone ? `${zone.id} – ${zone.name}` : session.zoneId} />
        {zone ? <KeyValue label={t('receipt.rate')} value={t('common.perHour', { amount: formatIsk(zone.hourlyRateIsk) })} /> : null}
        <KeyValue label={t('receipt.vehicle')} value={`${formatPlate(session.plate)}${vehicle?.nickname ? ` · ${vehicle.nickname}` : ''}`} />
        <KeyValue label={t('receipt.start')} value={formatDateTime(session.startedAt)} />
        <KeyValue label={t('receipt.reference')} value={session.providerRef} />
      </Card>
    </Screen>
  );
}
