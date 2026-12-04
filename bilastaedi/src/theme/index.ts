/**
 * Litir og stærðir. Hannað fyrir notkun í bíl: mikil birtuskil, stórir
 * snertifletir (≥ 60 pt) og stórt letur.
 */
import { useColorScheme } from 'react-native';
import { useSettings } from '../store/settings';

export interface Palette {
  background: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  muted: string;
  border: string;
  primary: string;
  onPrimary: string;
  active: string;
  onActive: string;
  danger: string;
  onDanger: string;
  warningBg: string;
  warningText: string;
  success: string;
  selected: string;
}

const light: Palette = {
  background: '#F2F4F7',
  surface: '#FFFFFF',
  surfaceAlt: '#E7EBF0',
  text: '#0B1220',
  muted: '#4D5768',
  border: '#C9D0DA',
  primary: '#0B57D0',
  onPrimary: '#FFFFFF',
  active: '#0B6B43',
  onActive: '#FFFFFF',
  danger: '#B3261E',
  onDanger: '#FFFFFF',
  warningBg: '#FFF1C7',
  warningText: '#5C4300',
  success: '#0B6B43',
  selected: '#DCE7FB',
};

const dark: Palette = {
  background: '#0A0D12',
  surface: '#151A21',
  surfaceAlt: '#1F2630',
  text: '#F3F5F8',
  muted: '#A6AFBC',
  border: '#323B47',
  primary: '#7FB0FF',
  onPrimary: '#06152E',
  active: '#3DDC97',
  onActive: '#03170E',
  danger: '#FF8A80',
  onDanger: '#2B0603',
  warningBg: '#3A2E05',
  warningText: '#FFE08A',
  success: '#3DDC97',
  selected: '#1C2E4D',
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 };
export const radius = { md: 12, lg: 18 };
export const font = { small: 15, body: 18, large: 22, title: 28, huge: 56 };
export const touch = { min: 60, big: 72 };

export function useAppTheme(): { colors: Palette; dark: boolean } {
  const pref = useSettings((s) => s.theme);
  const system = useColorScheme();
  const isDark = pref === 'dark' || (pref === 'system' && system === 'dark');
  return { colors: isDark ? dark : light, dark: isDark };
}
