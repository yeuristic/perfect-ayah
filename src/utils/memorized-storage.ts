import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@perfect_ayah/memorized_surahs_v1';

export async function loadMemorizedSurahs(): Promise<number[] | null> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    const valid = parsed
      .map((n) => Number(n))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 114);
    return Array.from(new Set(valid)).sort((a, b) => a - b);
  } catch {
    return null;
  }
}

export async function saveMemorizedSurahs(surahNumbers: number[]): Promise<void> {
  const uniqueSorted = Array.from(
    new Set(surahNumbers.filter((n) => Number.isInteger(n) && n >= 1 && n <= 114))
  ).sort((a, b) => a - b);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(uniqueSorted));
}
