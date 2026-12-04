import { router } from 'expo-router';
import { ActiveSessionCard } from '../../components/ActiveSessionCard';
import { AppText, BigButton, Card, ListRow, PlaceholderBanner, Screen } from '../../components/ui';
import { t } from '../../i18n';
import { usePayment } from '../../store/payment';
import { useSessions } from '../../store/sessions';
import { useVehicles } from '../../store/vehicles';

export default function HomeScreen() {
  const active = useSessions((s) => s.active);
  const hasVehicles = useVehicles((s) => s.vehicles.length > 0);
  const hasCard = usePayment((s) => s.methods.length > 0);

  return (
    <Screen>
      {/* Virk staða alltaf efst */}
      {active.map((s) => (
        <ActiveSessionCard key={s.id} session={s} />
      ))}

      {active.length === 0 ? (
        <AppText variant="muted" style={{ textAlign: 'center', marginTop: 8 }}>
          {t('home.noActive')}
        </AppText>
      ) : null}

      {hasVehicles ? (
        <BigButton
          label={t('home.startParking')}
          accessibilityHint={t('home.startParkingHint')}
          variant={active.length > 0 ? 'secondary' : 'primary'}
          onPress={() => router.push('/leggja')}
          style={active.length === 0 ? { minHeight: 96 } : undefined}
        />
      ) : (
        <Card>
          <AppText variant="heading">{t('home.noVehicles')}</AppText>
          <BigButton label={t('home.addVehicle')} onPress={() => router.push({ pathname: '/bilar/[id]', params: { id: 'nyr' } })} />
        </Card>
      )}

      {!hasCard ? (
        <Card>
          <AppText variant="heading">{t('home.noCard')}</AppText>
          <BigButton variant="secondary" label={t('home.addCard')} onPress={() => router.push('/kort')} />
        </Card>
      ) : null}

      <ListRow title={t('home.zonesLink')} onPress={() => router.push('/svaedi')} right={<AppText variant="muted">›</AppText>} />
      <PlaceholderBanner />
    </Screen>
  );
}
