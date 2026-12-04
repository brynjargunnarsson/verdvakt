/**
 * Grunníhlutir viðmóts: stórir takkar, spjöld, línur, reitir og valhnappar.
 */
import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { USING_MOCK_PROVIDERS } from '../config/providers';
import { TARIFFS_ARE_PLACEHOLDERS } from '../config/tariffs';
import { formatPlate } from '../domain/plate';
import { t } from '../i18n';
import { font, radius, spacing, touch, useAppTheme } from '../theme';

const haptic = () => {
  if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

export function Screen({ children, scroll = true }: { children: ReactNode; scroll?: boolean }) {
  const { colors } = useAppTheme();
  const content = <View style={styles.screenContent}>{children}</View>;
  return (
    <SafeAreaView edges={['bottom', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.background }}>
      {scroll ? (
        <ScrollView contentContainerStyle={{ paddingBottom: spacing.xl }} keyboardShouldPersistTaps="handled">
          {content}
        </ScrollView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

type Variant = 'title' | 'heading' | 'body' | 'muted' | 'small' | 'huge';

export function AppText({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  const { colors } = useAppTheme();
  const v: Record<Variant, object> = {
    title: { fontSize: font.title, fontWeight: '700', color: colors.text },
    heading: { fontSize: font.large, fontWeight: '700', color: colors.text },
    body: { fontSize: font.body, color: colors.text },
    muted: { fontSize: font.body, color: colors.muted },
    small: { fontSize: font.small, color: colors.muted },
    huge: { fontSize: font.huge, fontWeight: '700', color: colors.text, fontVariant: ['tabular-nums'] },
  };
  return <Text style={[v[variant], style]} {...rest} />;
}

type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'onActive';

export function BigButton({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  accessibilityHint,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
  style?: ViewStyle;
}) {
  const { colors } = useAppTheme();
  const palette: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: colors.primary, fg: colors.onPrimary },
    secondary: { bg: colors.surface, fg: colors.text, border: colors.border },
    danger: { bg: colors.danger, fg: colors.onDanger },
    onActive: { bg: colors.onActive, fg: colors.active },
  };
  const p = palette[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={() => {
        haptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: p.bg, borderColor: p.border ?? p.bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={p.fg} style={{ marginRight: spacing.sm }} /> : null}
      <Text style={[styles.buttonText, { color: p.fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}>{children}</View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <AppText variant="small" style={styles.sectionTitle}>
      {children}
    </AppText>
  );
}

export function ListRow({
  title,
  subtitle,
  right,
  onPress,
  selected,
  disabled,
  badge,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  selected?: boolean;
  disabled?: boolean;
  badge?: string;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityState={{ selected, disabled }}
      disabled={disabled || !onPress}
      onPress={() => {
        haptic();
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: selected ? colors.selected : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          borderWidth: selected ? 2 : 1,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' }}>
          <AppText variant="heading" style={{ fontSize: font.body + 2 }}>
            {title}
          </AppText>
          {badge ? <Badge label={badge} /> : null}
        </View>
        {subtitle ? <AppText variant="small" style={{ marginTop: 2 }}>{subtitle}</AppText> : null}
      </View>
      {right}
    </Pressable>
  );
}

export function Badge({ label, tone = 'primary' }: { label: string; tone?: 'primary' | 'danger' | 'active' }) {
  const { colors } = useAppTheme();
  const bg = tone === 'danger' ? colors.danger : tone === 'active' ? colors.active : colors.primary;
  const fg = tone === 'danger' ? colors.onDanger : tone === 'active' ? colors.onActive : colors.onPrimary;
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={{ color: fg, fontSize: 13, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}

export function Field({
  label,
  error,
  hint,
  ...input
}: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  const { colors } = useAppTheme();
  return (
    <View style={{ marginBottom: spacing.md }}>
      <AppText variant="small" style={{ marginBottom: spacing.xs, fontWeight: '600', color: colors.text }}>
        {label}
      </AppText>
      <TextInput
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        style={[
          styles.input,
          { color: colors.text, backgroundColor: colors.surface, borderColor: error ? colors.danger : colors.border },
        ]}
        {...input}
      />
      {error ? (
        <AppText variant="small" style={{ color: colors.danger, marginTop: spacing.xs }} accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="small" style={{ marginTop: spacing.xs }}>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

/** Lína af valhnöppum (t.d. hámarkstími, þema). */
export function Options<T extends string | number | null>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.options} accessibilityRole="radiogroup">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            onPress={() => {
              haptic();
              onChange(o.value);
            }}
            style={[
              styles.option,
              {
                backgroundColor: selected ? colors.primary : colors.surface,
                borderColor: selected ? colors.primary : colors.border,
              },
            ]}
          >
            <Text style={{ fontSize: font.body, fontWeight: '600', color: selected ? colors.onPrimary : colors.text }}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Notice({ text, tone = 'warning' }: { text: string; tone?: 'warning' | 'danger' }) {
  const { colors } = useAppTheme();
  const bg = tone === 'danger' ? colors.danger : colors.warningBg;
  const fg = tone === 'danger' ? colors.onDanger : colors.warningText;
  return (
    <View style={[styles.notice, { backgroundColor: bg }]} accessibilityRole="alert">
      <Text style={{ color: fg, fontSize: font.small, fontWeight: '600' }}>{text}</Text>
    </View>
  );
}

export function PlaceholderBanner() {
  if (!TARIFFS_ARE_PLACEHOLDERS && !USING_MOCK_PROVIDERS) return null;
  return <Notice text={t('app.placeholderBanner')} />;
}

/** Bílnúmer birt eins og númeraplata. */
export function Plate({ plate, inverted = false }: { plate: string; inverted?: boolean }) {
  const { colors } = useAppTheme();
  const fg = inverted ? colors.onActive : colors.text;
  return (
    <View style={[styles.plate, { borderColor: fg }]}>
      <Text style={{ color: fg, fontSize: font.large, fontWeight: '800', letterSpacing: 2 }}>{formatPlate(plate)}</Text>
    </View>
  );
}

export function KeyValue({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  const { colors } = useAppTheme();
  return (
    <View style={[styles.kv, { borderBottomColor: colors.border }]}>
      <AppText variant="muted" style={{ flexShrink: 0 }}>{label}</AppText>
      <AppText style={{ fontWeight: strong ? '800' : '500', fontSize: strong ? font.large : font.body, textAlign: 'right', flex: 1 }}>
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  screenContent: { padding: spacing.md, gap: spacing.md },
  button: {
    minHeight: touch.big,
    borderRadius: radius.lg,
    borderWidth: 2,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  buttonText: { fontSize: font.large, fontWeight: '700' },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md, gap: spacing.sm },
  sectionTitle: { textTransform: 'uppercase', letterSpacing: 1, fontWeight: '700', marginTop: spacing.sm },
  row: {
    minHeight: touch.min + 8,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  badge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  input: {
    minHeight: touch.min,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: font.large,
  },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    minHeight: touch.min - 4,
    minWidth: 76,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notice: { borderRadius: radius.md, padding: spacing.md },
  plate: { borderWidth: 2, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 2, alignSelf: 'flex-start' },
  kv: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
