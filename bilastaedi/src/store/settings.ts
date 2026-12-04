import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { REMINDERS } from '../config/fees';
import { appStorage } from './persist';

export type ThemePreference = 'system' | 'light' | 'dark';

interface SettingsState {
  theme: ThemePreference;
  remindersEnabled: boolean;
  longSessionMinutes: number;
  setTheme(theme: ThemePreference): void;
  setRemindersEnabled(enabled: boolean): void;
  setLongSessionMinutes(minutes: number): void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'system',
      remindersEnabled: true,
      longSessionMinutes: REMINDERS.defaultLongSessionMinutes,
      setTheme: (theme) => set({ theme }),
      setRemindersEnabled: (remindersEnabled) => set({ remindersEnabled }),
      setLongSessionMinutes: (longSessionMinutes) => set({ longSessionMinutes }),
    }),
    { name: 'settings/v1', storage: appStorage },
  ),
);
