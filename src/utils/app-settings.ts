import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_QARI_ID, isValidQariId, type QariId } from '@/data/reciters';
import type { TilawaTier } from '@/services/tilawa/types';
import { loadSelectedQari, saveSelectedQari } from '@/utils/reciter-storage';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ArabicFontScale = 'compact' | 'standard' | 'large';
export type DefaultVerifyMode = 'specific' | 'random';

export interface AppSettings {
  defaultQari: QariId;
  tilawaTier: TilawaTier;
  defaultVerifyMode: DefaultVerifyMode;
  showPreviousAyahCue: boolean;
  autoAdvanceLetterQuiz: boolean;
  skipLetterVerification: boolean;
  themePreference: ThemePreference;
  arabicFontScale: ArabicFontScale;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  defaultQari: DEFAULT_QARI_ID,
  tilawaTier: 'lite',
  defaultVerifyMode: 'specific',
  showPreviousAyahCue: true,
  autoAdvanceLetterQuiz: true,
  skipLetterVerification: false,
  themePreference: 'system',
  arabicFontScale: 'standard',
};

export const ARABIC_FONT_SCALE_FACTORS: Record<ArabicFontScale, number> = {
  compact: 0.88,
  standard: 1,
  large: 1.18,
};

export function getArabicFontMultiplier(scale: ArabicFontScale = 'standard'): number {
  return ARABIC_FONT_SCALE_FACTORS[scale] ?? 1;
}

const SETTINGS_STORAGE_KEY = '@perfect_ayah/app_settings_v1';

function isValidTilawaTier(value: unknown): value is TilawaTier {
  return value === 'lite' || value === 'full';
}

function isValidDefaultVerifyMode(value: unknown): value is DefaultVerifyMode {
  return value === 'specific' || value === 'random';
}

function isValidThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

function isValidArabicFontScale(value: unknown): value is ArabicFontScale {
  return value === 'compact' || value === 'standard' || value === 'large';
}

export async function loadAppSettings(): Promise<AppSettings> {
  try {
    const [raw, legacyQari] = await Promise.all([
      AsyncStorage.getItem(SETTINGS_STORAGE_KEY),
      loadSelectedQari(),
    ]);

    if (!raw) {
      return {
        ...DEFAULT_APP_SETTINGS,
        defaultQari: legacyQari,
      };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return {
        ...DEFAULT_APP_SETTINGS,
        defaultQari: legacyQari,
      };
    }

    const record = parsed as Record<string, unknown>;
    return {
      defaultQari: isValidQariId(record.defaultQari) ? record.defaultQari : legacyQari,
      tilawaTier: isValidTilawaTier(record.tilawaTier)
        ? record.tilawaTier
        : DEFAULT_APP_SETTINGS.tilawaTier,
      defaultVerifyMode: isValidDefaultVerifyMode(record.defaultVerifyMode)
        ? record.defaultVerifyMode
        : DEFAULT_APP_SETTINGS.defaultVerifyMode,
      showPreviousAyahCue:
        typeof record.showPreviousAyahCue === 'boolean'
          ? record.showPreviousAyahCue
          : DEFAULT_APP_SETTINGS.showPreviousAyahCue,
      autoAdvanceLetterQuiz:
        typeof record.autoAdvanceLetterQuiz === 'boolean'
          ? record.autoAdvanceLetterQuiz
          : DEFAULT_APP_SETTINGS.autoAdvanceLetterQuiz,
      skipLetterVerification:
        typeof record.skipLetterVerification === 'boolean'
          ? record.skipLetterVerification
          : DEFAULT_APP_SETTINGS.skipLetterVerification,
      themePreference: isValidThemePreference(record.themePreference)
        ? record.themePreference
        : DEFAULT_APP_SETTINGS.themePreference,
      arabicFontScale: isValidArabicFontScale(record.arabicFontScale)
        ? record.arabicFontScale
        : DEFAULT_APP_SETTINGS.arabicFontScale,
    };
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  await Promise.all([
    AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings)),
    saveSelectedQari(settings.defaultQari),
  ]);
}

export async function clearWebOfflineCache(): Promise<number> {
  if (typeof caches === 'undefined') {
    return 0;
  }

  const keys = await caches.keys();
  const appCacheKeys = keys.filter((key) => key.startsWith('perfect-ayah-cache-'));
  await Promise.all(appCacheKeys.map((key) => caches.delete(key)));
  return appCacheKeys.length;
}
