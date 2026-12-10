/**
 * Perfect Ayah design tokens — Warm Mushaf Parchment, Haram Emerald, and Antique Gold
 * in light mode; Tahajjud Obsidian Emerald and Candlelight Gold in dark mode.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    background: '#FAF7F2',
    backgroundElement: '#F2ECE1',
    backgroundSelected: '#E6F0EC',
    surface: '#FFFFFF',
    surfaceTinted: '#F2ECE1',
    primary: '#0F4C3A',
    primaryHover: '#0B3A2C',
    primarySoft: '#E6F0EC',
    primaryText: '#FAF7F2',
    accent: '#B8862D',
    accentSoft: '#F8F0DC',
    text: '#1A1E1C',
    textSecondary: '#525C57',
    textMuted: '#7D8781',
    border: '#E5DDD0',
    borderStrong: '#D4C7B2',
    success: '#166534',
    successSoft: '#E8F5ED',
    error: '#B43E3E',
    errorSoft: '#FBECEC',
  },
  dark: {
    background: '#0B1310',
    backgroundElement: '#15231E',
    backgroundSelected: '#19382C',
    surface: '#121E1A',
    surfaceTinted: '#182722',
    primary: '#34A07B',
    primaryHover: '#2A8666',
    primarySoft: '#143328',
    primaryText: '#07120E',
    accent: '#D9A94E',
    accentSoft: '#2A2315',
    text: '#F5F1E8',
    textSecondary: '#A8B5AE',
    textMuted: '#75857D',
    border: '#22352E',
    borderStrong: '#314A40',
    success: '#4ADE80',
    successSoft: '#132E20',
    error: '#E06C6C',
    errorSoft: '#2E1818',
  },
} as const;

export type ThemePalette = (typeof Colors)[keyof typeof Colors];
export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
    arabic: 'GeezaPro',
    uthmani: 'UthmanicHafsQF',
    uthmaniFallback: 'UthmanicHafs',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
    arabic: 'var(--font-arabic)',
    uthmani: 'var(--font-uthmani)',
    uthmaniFallback: 'var(--font-uthmani-fallback)',
  },
  default: {
    sans: 'sans-serif',
    serif: 'serif',
    rounded: 'sans-serif',
    mono: 'monospace',
    arabic: 'serif',
    uthmani: 'UthmanicHafsQF',
    uthmaniFallback: 'UthmanicHafs',
  },
});

export function getUthmaniFontFamily(source?: 'qf' | 'static'): string {
  return source === 'static' ? Fonts.uthmaniFallback : Fonts.uthmani;
}

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const Radii = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 1080;
