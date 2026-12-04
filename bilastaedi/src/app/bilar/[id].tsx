import { goBack } from '../../lib/nav';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { Switch, View } from 'react-native';
import { AppText, BigButton, Field, Notice, Screen } from '../../components/ui';
import { formatPlate } from '../../domain/plate';
import { t } from '../../i18n';
import { confirm } from '../../lib/confirm';
import { useSessions } from '../../store/sessions';
import { useVehicles, type VehicleError } from '../../store/vehicles';
import { spacing, useAppTheme } from '../../theme';

export default function VehicleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'nyr';
  const navigation = useNavigation();
  const { colors } = useAppTheme();
  const vehicle = useVehicles((s) => s.vehicles.find((v) => v.id === id));
  const { add, update, remove, setDefault } = useVehicles.getState();
  const isActive = useSessions((s) => s.active.some((x) => x.vehicleId === id));

  const [plate, setPlate] = useState(vehicle ? formatPlate(vehicle.plate) : '');
  const [nickname, setNickname] = useState(vehicle?.nickname ?? '');
  const [allowPersonal, setAllowPersonal] = useState(!!vehicle && !/^[A-Z]{2}[A-Z0-9]\d{2}$/.test(vehicle.plate));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    navigation.setOptions({ title: isNew ? t('vehicles.add') : t('vehicles.edit') });
  }, [navigation, isNew]);

  const errorText = (e: VehicleError) =>
    e === 'empty'
      ? t('vehicles.errorEmpty')
      : e === 'duplicate'
        ? t('vehicles.errorDuplicate')
        : allowPersonal
          ? t('vehicles.errorFormatPersonal')
          : t('vehicles.errorFormat');

  function onSave() {
    const input = { plate, nickname, allowPersonal };
    const r = isNew ? add(input) : update(id, input);
    if (!r.ok) return setError(errorText(r.error));
    goBack();
  }

  async function onDelete() {
    if (!vehicle) return;
    if (isActive) return setError(t('vehicles.errorActive'));
    const ok = await confirm(t('vehicles.deleteConfirm', { plate: formatPlate(vehicle.plate) }), '', t('common.delete'), true);
    if (ok) {
      remove(vehicle.id);
      goBack();
    }
  }

  if (!isNew && !vehicle) return <Screen><AppText variant="muted">{t('errors.NOT_FOUND')}</AppText></Screen>;

  return (
    <Screen>
      <Field
        label={t('vehicles.plate')}
        value={plate}
        onChangeText={(v) => {
          setPlate(v);
          setError(null);
        }}
        placeholder={t('vehicles.platePlaceholder')}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={8}
        error={error}
        autoFocus={isNew}
        returnKeyType="next"
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: -spacing.sm }}>
        <AppText>{t('vehicles.allowPersonal')}</AppText>
        <Switch value={allowPersonal} onValueChange={setAllowPersonal} trackColor={{ true: colors.primary, false: colors.border }} accessibilityLabel={t('vehicles.allowPersonal')} />
      </View>
      <Field
        label={t('vehicles.nickname')}
        value={nickname}
        onChangeText={setNickname}
        placeholder={t('vehicles.nicknamePlaceholder')}
        maxLength={30}
        returnKeyType="done"
        onSubmitEditing={onSave}
      />
      <BigButton label={t('common.save')} onPress={onSave} />
      {vehicle && !vehicle.isDefault ? (
        <BigButton variant="secondary" label={t('vehicles.makeDefault')} onPress={() => setDefault(vehicle.id)} />
      ) : null}
      {vehicle ? (
        <>
          {isActive ? <Notice text={t('vehicles.errorActive')} /> : null}
          <BigButton variant="danger" label={t('common.delete')} disabled={isActive} onPress={onDelete} />
        </>
      ) : null}
    </Screen>
  );
}
