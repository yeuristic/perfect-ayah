import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_QARI_ID, isValidQariId, type QariId } from '@/data/reciters';

const STORAGE_KEY = '@perfect_ayah/selected_qari_v1';

export async function loadSelectedQari(): Promise<QariId> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (isValidQariId(raw)) {
      return raw;
    }
    return DEFAULT_QARI_ID;
  } catch {
    return DEFAULT_QARI_ID;
  }
}

export async function saveSelectedQari(qariId: QariId): Promise<void> {
  if (!isValidQariId(qariId)) return;
  await AsyncStorage.setItem(STORAGE_KEY, qariId);
}
