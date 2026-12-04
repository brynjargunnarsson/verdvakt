import { router } from 'expo-router';
import { Switch, View } from 'react-native';
import { AppText, Card, ListRow, Options, Screen, SectionTitle } from '../../components/ui';
import { formatPlate } from '../../domain/plate';
import { t } from '../../i18n';
import { formatDuration } from '../../lib/format';
import { parkingProvider, paymentProvider } from '../../providers';
import { ensureNotificationPermission } from '../../services/notifications';
import { usePayment } from '../../store/payment';
import { useSettings, type ThemePreference } from '../../store/settings';
import { useVehicles } from '../../store/vehicles';
import { spacing, useAppTheme } from '../../theme';

export default function SettingsScreen() {
  const { colors } = useAppTheme();
  const vehicles = useVehicles((s) => s.vehicles);
  const methods = usePayment((s) => s.methods);
  const settings = useSettings();

  return (
    <Screen>
      <SectionTitle>{t('vehicles.title')}</SectionTitle>
      {vehicles.length === 0 ? <AppText variant="muted">{t('vehicles.none')}</AppText> : null}
      {vehicles.map((v) => (
        <ListRow
          key={v.id}
          title={formatPlate(v.plate)}
          subtitle={v.nickname || undefined}
          badge={v.isDefault ? t('vehicles.default') : undefined}
          onPress={() => router.push({ pathname: '/bilar/[id]', params: { id: v.id } })}
          right={<AppText variant="muted">›</AppText>}
        />
      ))}
      <ListRow title={`+ ${t('vehicles.add')}`} onPress={() => router.push({ pathname: '/bilar/[id]', params: { id: 'nyr' } })} />

      <SectionTitle>{t('card.title')}</SectionTitle>
      <ListRow
        title={methods[0] ? `${methods[0].brand} •••• ${methods[0].last4}` : t('card.add')}
        subtitle={methods[0] ? `${String(methods[0].expMonth).padStart(2, '0')}/${String(methods[0].expYear).slice(-2)}` : undefined}
        onPress={() => router.push('/kort')}
        right={<AppText variant="muted">›</AppText>}
      />

      <SectionTitle>{t('settings.appearance')}</SectionTitle>
      <Options<ThemePreference>
        value={settings.theme}
        onChange={settings.setTheme}
        options={[
          { value: 'system', label: t('settings.themeSystem') },
          { value: 'light', label: t('settings.themeLight') },
          { value: 'dark', label: t('settings.themeDark') },
        ]}
      />

      <SectionTitle>{t('settings.reminders')}</SectionTitle>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}>
          <AppText style={{ flex: 1 }}>{t('settings.remindersEnabled')}</AppText>
          <Switch
            accessibilityLabel={t('settings.remindersEnabled')}
            value={settings.remindersEnabled}
            trackColor={{ true: colors.primary, false: colors.border }}
            onValueChange={async (v) => {
              settings.setRemindersEnabled(v);
              if (v) await ensureNotificationPermission();
            }}
          />
        </View>
        {settings.remindersEnabled ? (
          <View style={{ gap: spacing.sm }}>
            <AppText variant="small">{t('settings.longSession')}</AppText>
            <Options<number>
              value={settings.longSessionMinutes}
              onChange={settings.setLongSessionMinutes}
              options={[60, 90, 120, 180].map((m) => ({ value: m, label: formatDuration(m) }))}
            />
          </View>
        ) : null}
      </Card>

      <SectionTitle>{t('zones.title')}</SectionTitle>
      <ListRow title={t('home.zonesLink')} onPress={() => router.push('/svaedi')} right={<AppText variant="muted">›</AppText>} />

      <SectionTitle>{t('settings.about')}</SectionTitle>
      <AppText variant="small">{t('settings.provider', { name: parkingProvider.name })}</AppText>
      <AppText variant="small">{t('settings.payment', { name: paymentProvider.name })}</AppText>
    </Screen>
  );
}
