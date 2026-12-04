/**
 * Hermt greiðslukort. Aðeins síðustu 4 tölur eru slegnar inn og vistaðar –
 * aldrei fullt kortanúmer. Í raunverulegri útfærslu kemur hér hýst
 * kortaskráning greiðsluþjónustu (Teya/Rapyd o.fl.).
 */
import { goBack } from '../lib/nav';
import { useState } from 'react';
import { AppText, BigButton, Card, Field, Notice, Options, Screen, SectionTitle } from '../components/ui';
import { USING_MOCK_PROVIDERS } from '../config/providers';
import { parseExpiry } from '../domain/card';
import type { PaymentMethod } from '../domain/types';
import { t } from '../i18n';
import { confirm } from '../lib/confirm';
import { errorCodeOf } from '../providers/errors';
import { usePayment } from '../store/payment';

export default function CardScreen() {
  const methods = usePayment((s) => s.methods);
  const addCard = usePayment((s) => s.addCard);
  const removeCard = usePayment((s) => s.removeCard);
  const current = methods[0];

  const [brand, setBrand] = useState<PaymentMethod['brand']>('Visa');
  const [last4, setLast4] = useState('');
  const [expiry, setExpiry] = useState('');
  const [errors, setErrors] = useState<{ last4?: string; expiry?: string; general?: string }>({});
  const [saving, setSaving] = useState(false);

  async function onSave() {
    const exp = parseExpiry(expiry);
    const next = {
      last4: /^\d{4}$/.test(last4) ? undefined : t('card.errorLast4'),
      expiry: exp ? undefined : t('card.errorExpiry'),
    };
    setErrors(next);
    if (next.last4 || next.expiry || !exp) return;
    setSaving(true);
    try {
      await addCard({ brand, last4, expMonth: exp.month, expYear: exp.year });
      goBack();
    } catch (e) {
      setErrors({ general: t(`errors.${errorCodeOf(e)}`) });
    } finally {
      setSaving(false);
    }
  }

  async function onRemove() {
    if (!current) return;
    const label = `${current.brand} •••• ${current.last4}`;
    if (await confirm(t('card.removeConfirm', { label }), '', t('card.remove'), true)) {
      await removeCard(current.id);
    }
  }

  return (
    <Screen>
      <Notice text={t('card.mockWarning')} />
      {current ? (
        <Card>
          <AppText variant="heading">{`${current.brand} •••• ${current.last4}`}</AppText>
          <AppText variant="muted">{`${String(current.expMonth).padStart(2, '0')}/${String(current.expYear).slice(-2)}`}</AppText>
          <BigButton variant="danger" label={t('card.remove')} onPress={onRemove} />
        </Card>
      ) : null}

      <SectionTitle>{current ? t('common.edit') : t('card.add')}</SectionTitle>
      <AppText variant="small">{t('card.brand')}</AppText>
      <Options<PaymentMethod['brand']>
        value={brand}
        onChange={setBrand}
        options={[
          { value: 'Visa', label: 'Visa' },
          { value: 'Mastercard', label: 'Mastercard' },
          { value: 'Annað', label: 'Annað' },
        ]}
      />
      <Field
        label={t('card.last4')}
        value={last4}
        onChangeText={(v) => setLast4(v.replace(/\D/g, '').slice(0, 4))}
        keyboardType="number-pad"
        maxLength={4}
        placeholder="4242"
        error={errors.last4}
        hint={USING_MOCK_PROVIDERS ? t('card.declineHint') : undefined}
      />
      <Field
        label={t('card.expiry')}
        value={expiry}
        onChangeText={setExpiry}
        keyboardType="numbers-and-punctuation"
        maxLength={5}
        placeholder="12/29"
        error={errors.expiry}
      />
      {errors.general ? <Notice tone="danger" text={errors.general} /> : null}
      <BigButton label={t('common.save')} loading={saving} onPress={onSave} />
    </Screen>
  );
}
