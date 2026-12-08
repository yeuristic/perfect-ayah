/**
 * Learn more about light and dark modes:
 * https://docs.expo.dev/guides/color-schemes/
 */

import { Colors } from '@/constants/theme';
import { useOptionalSettings } from '@/contexts/settings-context';
import { useColorScheme } from '@/hooks/use-color-scheme';

export function useResolvedColorScheme(): 'light' | 'dark' {
  const systemScheme = useColorScheme();
  const settingsCtx = useOptionalSettings();
  const pref = settingsCtx?.settings.themePreference ?? 'system';

  if (pref === 'light' || pref === 'dark') {
    return pref;
  }

  return systemScheme === 'dark' ? 'dark' : 'light';
}

export function useTheme() {
  const resolved = useResolvedColorScheme();
  return Colors[resolved];
}
