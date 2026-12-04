/**
 * Staðbundnar tilkynningar (expo-notifications). Virka í Expo Go; fjartilkynningar
 * (push) eru ekki notaðar. Á vefnum gerir þetta ekkert.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { t } from '../i18n';
import type { PlannedReminder } from './reminders';

const CHANNEL_ID = 'parking-reminders';
const supported = Platform.OS === 'ios' || Platform.OS === 'android';

export async function initNotifications(): Promise<void> {
  if (!supported) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: t('notifications.channelName'),
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (!supported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const req = await Notifications.requestPermissionsAsync();
  return req.granted;
}

/** Tímasetur áminningar og skilar auðkennum þeirra. Villur eru gleyptar. */
export async function scheduleReminders(reminders: PlannedReminder[]): Promise<string[]> {
  if (!supported || reminders.length === 0) return [];
  try {
    if (!(await ensureNotificationPermission())) return [];
    const ids: string[] = [];
    for (const r of reminders) {
      ids.push(
        await Notifications.scheduleNotificationAsync({
          content: { title: r.title, body: r.body, sound: true },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: new Date(r.at),
            channelId: Platform.OS === 'android' ? CHANNEL_ID : undefined,
          },
        }),
      );
    }
    return ids;
  } catch (e) {
    if (__DEV__) console.warn('Ekki tókst að tímasetja áminningu', e);
    return [];
  }
}

export async function cancelReminders(ids: string[] | undefined): Promise<void> {
  if (!supported || !ids?.length) return;
  await Promise.all(ids.map((id) => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
}
