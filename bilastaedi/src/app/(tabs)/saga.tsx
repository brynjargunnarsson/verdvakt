import { router } from 'expo-router';
import { FlatList, View } from 'react-native';
import { AppText, ListRow } from '../../components/ui';
import { formatPlate } from '../../domain/plate';
import { t } from '../../i18n';
import { formatDate, formatDuration, formatIsk, formatTime } from '../../lib/format';
import { useSessions } from '../../store/sessions';
import { spacing, useAppTheme } from '../../theme';

export default function HistoryScreen() {
  const { colors } = useAppTheme();
  const receipts = useSessions((s) => s.receipts);
  return (
    <FlatList
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={{ padding: spacing.md, gap: spacing.sm }}
      data={receipts}
      keyExtractor={(r) => r.id}
      ListEmptyComponent={<AppText variant="muted" style={{ textAlign: 'center', marginTop: spacing.xl }}>{t('history.empty')}</AppText>}
      renderItem={({ item: r }) => (
        <ListRow
          title={`${formatDate(r.startedAt)} · ${r.zoneId}`}
          subtitle={`${formatPlate(r.plate)}${r.vehicleNickname ? ` · ${r.vehicleNickname}` : ''}\n${formatTime(r.startedAt)}–${formatTime(r.endedAt)} · ${formatDuration(r.durationMinutes)}\n${t('receipt.serviceFee')} ${formatIsk(r.serviceFeeIsk)}`}
          badge={r.paymentStatus === 'failed' ? t('history.unpaid') : undefined}
          onPress={() => router.push({ pathname: '/kvittun/[id]', params: { id: r.id } })}
          right={
            <View style={{ alignItems: 'flex-end' }}>
              <AppText style={{ fontWeight: '800' }}>{formatIsk(r.totalIsk)}</AppText>
            </View>
          }
        />
      )}
    />
  );
}
