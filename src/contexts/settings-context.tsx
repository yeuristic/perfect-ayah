import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

import {
  DEFAULT_APP_SETTINGS,
  loadAppSettings,
  saveAppSettings,
  type AppSettings,
} from '@/utils/app-settings';
import { loadMemorizedSurahs, saveMemorizedSurahs } from '@/utils/memorized-storage';

export interface SettingsContextValue {
  settings: AppSettings;
  isLoaded: boolean;
  memorizedSurahs: number[] | null;
  updateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  resetSettings: () => Promise<void>;
  saveMemorizedSurahsList: (surahs: number[]) => Promise<void>;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

const FALLBACK_CONTEXT: SettingsContextValue = {
  settings: DEFAULT_APP_SETTINGS,
  isLoaded: false,
  memorizedSurahs: null,
  updateSettings: async () => {},
  resetSettings: async () => {},
  saveMemorizedSurahsList: async () => {},
};

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [memorizedSurahs, setMemorizedSurahs] = useState<number[] | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadAppSettings(), loadMemorizedSurahs()])
      .then(([loadedSettings, loadedSurahs]) => {
        if (!cancelled) {
          setSettings(loadedSettings);
          setMemorizedSurahs(loadedSurahs);
          setIsLoaded(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setIsLoaded(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<AppSettings>) => {
      const next: AppSettings = { ...settings, ...patch };
      setSettings(next);
      await saveAppSettings(next);
    },
    [settings]
  );

  const resetSettings = useCallback(async () => {
    const next: AppSettings = { ...DEFAULT_APP_SETTINGS };
    setSettings(next);
    await saveAppSettings(next);
  }, []);

  const saveMemorizedSurahsList = useCallback(async (surahs: number[]) => {
    const uniqueSorted = Array.from(
      new Set(surahs.filter((n) => Number.isInteger(n) && n >= 1 && n <= 114))
    ).sort((a, b) => a - b);
    await saveMemorizedSurahs(uniqueSorted);
    setMemorizedSurahs(uniqueSorted);
  }, []);

  return (
    <SettingsContext.Provider
      value={{
        settings,
        isLoaded,
        memorizedSurahs,
        updateSettings,
        resetSettings,
        saveMemorizedSurahsList,
      }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useOptionalSettings(): SettingsContextValue | null {
  return useContext(SettingsContext);
}

export function useSettings(): SettingsContextValue {
  return useContext(SettingsContext) ?? FALLBACK_CONTEXT;
}
