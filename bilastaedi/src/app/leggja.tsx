/**
 * Leggja: velja bíl + gjaldsvæði (GPS stingur upp á, notandi velur alltaf
 * sjálfur) + valfrjálsan hámarkstíma → „Hefja stöðu“.
 */
import { goBack } from '../lib/nav';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { AppText, BigButton, Card, ListRow, Notice, Options, Screen, SectionTitle } from '../components/ui';
import { MAX_DURATION_OPTIONS } from '../config/fees';
import { PUBLIC_HOLIDAYS } from '../config/tariffs';
import zonesGeo from '../config/zones.geo.json';
import { suggestZone, type ZoneFeatureCollection } from '../domain/geo';
import { formatPlate } from '../domain/plate';
import { isChargeableAt, nextChargeChange } from '../domain/pricing';
import type { Zone } from '../domain/types';
import { useNow } from '../hooks/useNow';
import { t } from '../i18n';
import { formatDuration, formatIsk, formatRelativeDay, formatTime } from '../lib/format';
import { errorCodeOf } from '../providers/errors';
import { usePayment } from '../store/payment';
import { useSessions } from '../store/sessions';
import { getDefaultVehicle, useVehicles } from '../store/vehicles';
import { useZones } from '../store/zones';
import { spacing, useAppTheme } from '../theme';

type LocationState =
  | { status: 'idle' | 'locating' | 'denied' | 'error' }
  | { status: 'done'; zoneId: string | null };

function zoneStatus(zone: Zone, now: number): string {
  const next = nextChargeChange(now, zone.schedule, PUBLIC_HOLIDAYS);
  if (isChargeableAt(now, zone.schedule, PUBLIC_HOLIDAYS)) {
    return t('park.chargeableNow', { time: next ? formatTime(next.at) : '—' });
  }
  return next ? t('park.freeNow', { when: formatRelativeDay(next.at, now) }) : t('park.freeNowNoNext');
}

export default function ParkScreen() {
  const { colors } = useAppTheme();
  const now = useNow(30_000);
  const vehicles = useVehicles((s) => s.vehicles);
  const zones = useZones((s) => s.zones).filter((z) => z.kind === 'street');
  const active = useSessions((s) => s.active);
  const start = useSessions((s) => s.start);
  const hasCard = usePayment((s) => s.methods.length > 0);

  const activePlates = new Set(active.map((s) => s.plate));
  const firstFree = [getDefaultVehicle(vehicles), ...vehicles].find((v) => v && !activePlates.has(v.plate));

  const [vehicleId, setVehicleId] = useState<string | undefined>(firstFree?.id);
  const [zoneId, setZoneId] = useState<string | undefined>();
  const [maxMinutes, setMaxMinutes] = useState<number | null>(null);
  const [location, setLocation] = useState<LocationState>({ status: 'idle' });
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const locate = useCallback(async () => {
    setLocation({ status: 'locating' });
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) return setLocation({ status: 'denied' });
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const suggestion = suggestZone(pos.coords.latitude, pos.coords.longitude, zonesGeo as unknown as ZoneFeatureCollection);
      setLocation({ status: 'done', zoneId: suggestion });
    } catch {
      setLocation({ status: 'error' });
    }
  }, []);

  useEffect(() => {
    locate();
  }, [locate]);

  const suggestedId = location.status === 'done' ? location.zoneId : null;
  const vehicle = vehicles.find((v) => v.id === vehicleId);
  const zone = zones.find((z) => z.id === zoneId);
  const canStart = !!vehicle && !!zone && hasCard && !activePlates.has(vehicle.plate);

  async function onStart() {
    if (!vehicle || !zone) return;
    setStarting(true);
    setError(null);
    try {
      await start({
        vehicle,
        zone,
        maxEndAt: maxMinutes ? Date.now() + maxMinutes * 60_000 : undefined,
      });
      goBack();
    } catch (e) {
      setError(t(`errors.${errorCodeOf(e)}`));
    } finally {
      setStarting(false);
    }
  }

  return (
    <Screen>
      <SectionTitle>{t('park.vehicle')}</SectionTitle>
      {vehicles.map((v) => {
        const parked = activePlates.has(v.plate);
        return (
          <ListRow
            key={v.id}
            title={formatPlate(v.plate)}
            subtitle={parked ? t('park.alreadyActive') : v.nickname || undefined}
            selected={v.id === vehicleId}
            disabled={parked}
            onPress={() => setVehicleId(v.id)}
          />
        );
      })}

      <SectionTitle>{t('park.zone')}</SectionTitle>
      <Card>
        {location.status === 'locating' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <ActivityIndicator color={colors.primary} />
            <AppText variant="muted">{t('park.locating')}</AppText>
          </View>
        ) : (
          <AppText variant="muted">
            {location.status === 'done'
              ? suggestedId
                ? t('park.suggested', { zone: suggestedId })
                : t('park.noSuggestion')
              : location.status === 'denied'
                ? t('park.locationDenied')
                : location.status === 'error'
                  ? t('park.locationError')
                  : ''}
          </AppText>
        )}
        {location.status !== 'locating' ? (
          <BigButton variant="secondary" label={t('park.useLocation')} onPress={locate} style={{ minHeight: 56 }} />
        ) : null}
      </Card>

      {zones.map((z) => (
        <ListRow
          key={z.id}
          title={`${z.id} · ${t('common.perHour', { amount: formatIsk(z.hourlyRateIsk) })}`}
          subtitle={zoneStatus(z, now)}
          badge={z.id === suggestedId ? t('park.suggestedBadge') : undefined}
          selected={z.id === zoneId}
          onPress={() => setZoneId(z.id)}
        />
      ))}
      <AppText variant="small">{t('park.confirmZone')}</AppText>

      <SectionTitle>{t('park.maxDuration')}</SectionTitle>
      <Options<number | null>
        value={maxMinutes}
        onChange={setMaxMinutes}
        options={[{ value: null, label: t('park.noMax') }, ...MAX_DURATION_OPTIONS.map((m) => ({ value: m, label: formatDuration(m) }))]}
      />

      {!hasCard ? (
        <Card>
          <AppText variant="heading">{t('home.noCard')}</AppText>
          <BigButton variant="secondary" label={t('home.addCard')} onPress={() => router.push('/kort')} />
        </Card>
      ) : null}

      {error ? <Notice tone="danger" text={error} /> : null}

      <BigButton
        label={starting ? t('park.starting') : t('park.start')}
        loading={starting}
        disabled={!canStart}
        accessibilityHint={!vehicle ? t('park.selectVehicle') : !zone ? t('park.selectZone') : undefined}
        onPress={onStart}
        style={{ minHeight: 88 }}
      />
      {!zone ? (
        <AppText variant="small" style={{ textAlign: 'center' }}>
          {!vehicle ? t('park.selectVehicle') : t('park.selectZone')}
        </AppText>
      ) : null}
    </Screen>
  );
}
