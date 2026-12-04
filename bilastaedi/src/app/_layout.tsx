import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Alert, AppState, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useStoresHydrated } from '../hooks/useStoresHydrated';
import { t } from '../i18n';
import { initNotifications } from '../services/notifications';
import { useSessions } from '../store/sessions';
import { useZones } from '../store/zones';
import { font, useAppTheme } from '../theme';

/** Samstillir við provider og lætur vita ef staða lauk sjálfkrafa. */
async function reconcileAndNotify() {
  const finished = await useSessions.getState().reconcile();
  if (finished.length > 0 && Platform.OS !== 'web') Alert.alert(t('session.endedAutomatically'));
}

export default function RootLayout() {
  const hydrated = useStoresHydrated();
  const { colors, dark } = useAppTheme();

  useEffect(() => {
    initNotifications();
    useZones.getState().refresh();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    reconcileAndNotify();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') reconcileAndNotify();
    });
    // Ljúka stöðum sem ná hámarkstíma á meðan appið er opið
    const timer = setInterval(() => {
      const now = Date.now();
      if (useSessions.getState().active.some((s) => s.maxEndAt !== undefined && s.maxEndAt <= now)) {
        reconcileAndNotify();
      }
    }, 15_000);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [hydrated]);

  const base = dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, background: colors.background, card: colors.surface, text: colors.text, border: colors.border, primary: colors.primary },
  };

  if (!hydrated) return <View style={{ flex: 1, backgroundColor: colors.background }} />;

  return (
    <SafeAreaProvider>
      <ThemeProvider value={navTheme}>
        <StatusBar style={dark ? 'light' : 'dark'} />
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: colors.surface },
            headerTintColor: colors.text,
            headerTitleStyle: { fontSize: font.large, fontWeight: '700' },
            contentStyle: { backgroundColor: colors.background },
            headerBackButtonDisplayMode: 'minimal',
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="leggja" options={{ title: t('park.title'), presentation: 'modal' }} />
          <Stack.Screen name="stada/[id]" options={{ title: t('session.title') }} />
          <Stack.Screen name="kvittun/[id]" options={{ title: t('receipt.title') }} />
          <Stack.Screen name="bilar/[id]" options={{ title: t('vehicles.title') }} />
          <Stack.Screen name="kort" options={{ title: t('card.title') }} />
          <Stack.Screen name="svaedi" options={{ title: t('zones.title') }} />
        </Stack>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
