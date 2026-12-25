import { Appearance, Platform } from 'react-native';

import { settings } from '@/lib/settings';

const DARK = {
  bg: '#07070F',
  surface: '#10101C',
  surface2: '#181828',
  card: 'rgba(255,255,255,0.05)',
  cardHi: 'rgba(255,255,255,0.09)',
  border: 'rgba(255,255,255,0.08)',
  borderStrong: 'rgba(255,255,255,0.16)',
  text: '#F4F4FB',
  sub: '#A3A3BF',
  faint: '#63637E',
  accent: '#8B5CF6',
  accent2: '#EC4899',
  success: '#2EE6A6',
  danger: '#FF5470',
};

const LIGHT: typeof DARK = {
  bg: '#F5F5FA',
  surface: '#FFFFFF',
  surface2: '#ECECF4',
  card: 'rgba(20,20,43,0.04)',
  cardHi: 'rgba(20,20,43,0.08)',
  border: 'rgba(20,20,43,0.09)',
  borderStrong: 'rgba(20,20,43,0.16)',
  text: '#14142B',
  sub: '#55556F',
  faint: '#8F8FA6',
  accent: '#7C4DEB',
  accent2: '#DB2777',
  success: '#0FA37F',
  danger: '#E11D48',
};

/**
 * The active color scheme, fixed for this run of the app. "System" follows
 * the phone's setting at launch; changing the preference reloads the app.
 */
export const isDark = settings.theme === 'system' ? Appearance.getColorScheme() !== 'light' : settings.theme === 'dark';

export const C = isDark ? DARK : LIGHT;

export const Brand = ['#8B5CF6', '#EC4899'] as const;

export const R = { sm: 12, md: 18, lg: 24, xl: 32 } as const;

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const Mono = Platform.select({ ios: 'Menlo', default: 'monospace' });
