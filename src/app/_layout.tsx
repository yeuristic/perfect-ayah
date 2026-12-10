import { Ionicons } from '@expo/vector-icons';
import { useFonts } from 'expo-font';
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider,
  type ErrorBoundaryProps,
} from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Colors, Fonts, Radii, Spacing } from '@/constants/theme';
import { SettingsProvider } from '@/contexts/settings-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useResolvedColorScheme } from '@/hooks/use-theme';

SplashScreen.preventAutoHideAsync();

const CHUNK_RELOAD_KEY = 'perfect-ayah-chunk-reload-ts';
const CHUNK_RELOAD_COOLDOWN_MS = 15000;
const STALE_CHUNK_ERROR_RE =
  /AsyncRequireError|ChunkLoadError|Loading module|Loading chunk|did not finish registering|Requiring unknown module|Cannot import module|Failed to fetch dynamically imported module/i;

function isStaleChunkError(error: Error): boolean {
  return STALE_CHUNK_ERROR_RE.test(error.name) || STALE_CHUNK_ERROR_RE.test(error.message);
}

export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const scheme = useColorScheme();
  const palette = Colors[scheme === 'dark' ? 'dark' : 'light'];
  const [isReloading, setIsReloading] = useState(false);

  useEffect(() => {
    if (
      Platform.OS !== 'web' ||
      typeof window === 'undefined' ||
      !isStaleChunkError(error) ||
      navigator.onLine === false
    ) {
      return;
    }

    try {
      const lastTs = Number(window.sessionStorage.getItem(CHUNK_RELOAD_KEY) || '0');
      const now = Date.now();
      if (Number.isFinite(lastTs) && now - lastTs < CHUNK_RELOAD_COOLDOWN_MS) {
        return;
      }
      window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
    } catch {
      // Ignore storage access errors; fall through to reload once.
    }

    setIsReloading(true);
    window.location.reload();
  }, [error]);

  const handleAction = () => {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.location.reload();
      return;
    }
    void retry();
  };

  return (
    <View style={[styles.errorRoot, { backgroundColor: palette.background }]}>
      <View
        style={[
          styles.errorCard,
          { backgroundColor: palette.surface, borderColor: palette.border },
        ]}>
        <Text style={[styles.errorTitle, { color: palette.text, fontFamily: Fonts.serif }]}>
          {isReloading ? 'Updating Perfect Ayah...' : 'Something went wrong'}
        </Text>
        <Text
          style={[
            styles.errorBody,
            { color: palette.textSecondary, fontFamily: Fonts.sans },
          ]}>
          {isReloading
            ? 'Loading the latest version of the app.'
            : isStaleChunkError(error)
              ? 'A newer version of Perfect Ayah was deployed. Reload to load the latest files.'
              : error.message || 'An unexpected error occurred while loading this screen.'}
        </Text>
        {!isReloading && (
          <Pressable
            accessibilityRole="button"
            onPress={handleAction}
            style={({ pressed }) => [
              styles.errorButton,
              { backgroundColor: palette.primary },
              pressed && styles.errorButtonPressed,
            ]}>
            <Text
              style={[
                styles.errorButtonText,
                { color: palette.primaryText, fontFamily: Fonts.sans },
              ]}>
              {Platform.OS === 'web' ? 'Reload Page' : 'Try Again'}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

function RootNavigator() {
  const scheme = useResolvedColorScheme();

  return (
    <ThemeProvider value={scheme === 'dark' ? DarkTheme : DefaultTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }} />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(
    Platform.OS === 'web'
      ? { ...Ionicons.font }
      : {
          UthmanicHafs: require('@/assets/fonts/uthmanic_hafs_ver12.otf'),
          UthmanicHafsQF: require('@/assets/fonts/UthmanicHafs1Ver18.ttf'),
          ...Ionicons.font,
        }
  );

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  return (
    <SafeAreaProvider>
      <SettingsProvider>
        <RootNavigator />
      </SettingsProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  errorRoot: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
  },
  errorCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.four,
    gap: Spacing.two,
  },
  errorTitle: {
    fontSize: 22,
    fontWeight: '600',
  },
  errorBody: {
    fontSize: 15,
    lineHeight: 22,
  },
  errorButton: {
    marginTop: Spacing.two,
    borderRadius: Radii.md,
    paddingVertical: 12,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
  },
  errorButtonPressed: {
    opacity: 0.82,
  },
  errorButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
