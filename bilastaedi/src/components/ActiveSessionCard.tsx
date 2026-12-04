/**
 * Virk staða – alltaf efst á forsíðu. Sýnir tímamæli í rauntíma og áætlaðan
 * kostnað (aðeins gjaldskyldur tími telst).
 */
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { PUBLIC_HOLIDAYS } from '../config/tariffs';
import { SERVICE_FEE } from '../config/fees';
import { isChargeableAt } from '../domain/pricing';
import type { ParkingSession } from '../domain/types';
import { useNow } from '../hooks/useNow';
import { useStopSession } from '../hooks/useStopSession';
import { t } from '../i18n';
import { formatElapsed, formatIsk, formatTime } from '../lib/format';
import { estimateSessionCost } from '../services/parkingService';
import { useVehicles } from '../store/vehicles';
import { findZone, useZones } from '../store/zones';
import { font, radius, spacing, useAppTheme } from '../theme';
import { BigButton, Plate } from './ui';

export function ActiveSessionCard({ session, large = false }: { session: ParkingSession; large?: boolean }) {
  const { colors } = useAppTheme();
  const now = useNow(1000);
  const zone = findZone(useZones((s) => s.zones), session.zoneId);
  const vehicle = useVehicles((s) => s.vehicles.find((v) => v.id === session.vehicleId));
  const { run, stopping, error } = useStopSession(session);

  const end = session.maxEndAt !== undefined ? Math.min(now, session.maxEndAt) : now;
  const cost = zone ? estimateSessionCost(session, zone, now, SERVICE_FEE) : null;
  const chargeable = zone ? isChargeableAt(now, zone.schedule, PUBLIC_HOLIDAYS) : true;
  const fg = colors.onActive;

  return (
    <View
      style={[styles.card, { backgroundColor: colors.active }]}
      accessibilityLabel={`${t('home.activeTitle')}: ${session.plate}, ${session.zoneId}`}
    >
      <Pressable
        disabled={large}
        onPress={() => router.push({ pathname: '/stada/[id]', params: { id: session.id } })}
        accessibilityRole={large ? undefined : 'button'}
      >
        <View style={styles.header}>
          <Text style={[styles.label, { color: fg }]}>{t('home.activeTitle')}</Text>
          <Text style={[styles.zone, { color: fg }]}>{session.zoneId}</Text>
        </View>
        <View style={styles.header}>
          <Plate plate={session.plate} inverted />
          {vehicle?.nickname ? <Text style={[styles.meta, { color: fg }]}>{vehicle.nickname}</Text> : null}
        </View>

        <Text
          style={[styles.timer, { color: fg, fontSize: large ? 72 : font.huge }]}
          accessibilityLabel={`${t('session.elapsed')} ${formatElapsed(end - session.startedAt)}`}
        >
          {formatElapsed(end - session.startedAt)}
        </Text>

        <View style={styles.header}>
          <View>
            <Text style={[styles.meta, { color: fg }]}>{t('session.cost')}</Text>
            <Text style={[styles.cost, { color: fg }]}>{cost ? formatIsk(cost.totalIsk) : '—'}</Text>
          </View>
          <View style={{ alignItems: 'flex-end', flexShrink: 1 }}>
            <Text style={[styles.meta, { color: fg }]}>{t('session.started', { time: formatTime(session.startedAt) })}</Text>
            {session.maxEndAt !== undefined ? (
              <Text style={[styles.meta, { color: fg, fontWeight: '700' }]}>
                {t('session.maxEnd', { time: formatTime(session.maxEndAt) })}
              </Text>
            ) : null}
            {!chargeable ? <Text style={[styles.meta, { color: fg, fontWeight: '700' }]}>{t('session.notChargeable')}</Text> : null}
          </View>
        </View>
        {large && cost ? (
          <Text style={[styles.meta, { color: fg, marginTop: spacing.sm }]}>
            {t('session.costNote')}
            {cost.serviceFeeIsk > 0 ? ` · ${t('session.serviceFeeIncl', { fee: formatIsk(cost.serviceFeeIsk) })}` : ''}
          </Text>
        ) : null}
      </Pressable>

      {error ? (
        <Text style={[styles.error, { color: fg }]} accessibilityLiveRegion="assertive">
          {error}
        </Text>
      ) : null}
      <BigButton
        variant="onActive"
        label={stopping ? t('session.stopping') : t('session.stop')}
        loading={stopping}
        onPress={() => run({ replace: large })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: spacing.md, gap: spacing.md },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs },
  label: { fontSize: font.body, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  zone: { fontSize: font.title, fontWeight: '800' },
  timer: { fontWeight: '800', fontVariant: ['tabular-nums'], marginVertical: spacing.xs },
  meta: { fontSize: font.small + 1 },
  cost: { fontSize: font.title, fontWeight: '800' },
  error: { fontSize: font.body, fontWeight: '700' },
});
