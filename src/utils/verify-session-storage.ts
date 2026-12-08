import type { VerifiedAyahRecord } from '@/components/verify/ayah-complete-card';

const VERIFY_SESSION_STORAGE_KEY = 'perfect_ayah_verify_session_v1';

export type PendingBatchAyah = {
  surah: number;
  ayah: number;
  voiceVerified: boolean;
  voiceMistakeCount: number;
};

export type StoredVerifySession = {
  records: VerifiedAyahRecord[];
  seenRandomKeys: string[];
  activeVoiceVerified?: {
    surah: number;
    ayah: number;
    voiceVerified: boolean;
  };
  pendingBatchAyahs?: PendingBatchAyah[];
};

export function loadVerifySession(): StoredVerifySession | null {
  if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') {
    return null;
  }

  try {
    const raw = window.sessionStorage.getItem(VERIFY_SESSION_STORAGE_KEY);
    if (!raw) return null;

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const candidate = parsed as Record<string, unknown>;
    if (!Array.isArray(candidate.records) || !Array.isArray(candidate.seenRandomKeys)) {
      return null;
    }

    return {
      records: candidate.records as VerifiedAyahRecord[],
      seenRandomKeys: candidate.seenRandomKeys.filter(
        (item): item is string => typeof item === 'string'
      ),
      activeVoiceVerified:
        candidate.activeVoiceVerified &&
        typeof candidate.activeVoiceVerified === 'object' &&
        typeof (candidate.activeVoiceVerified as Record<string, unknown>).surah === 'number' &&
        typeof (candidate.activeVoiceVerified as Record<string, unknown>).ayah === 'number' &&
        typeof (candidate.activeVoiceVerified as Record<string, unknown>).voiceVerified ===
          'boolean'
          ? (candidate.activeVoiceVerified as StoredVerifySession['activeVoiceVerified'])
          : undefined,
      pendingBatchAyahs: Array.isArray(candidate.pendingBatchAyahs)
        ? candidate.pendingBatchAyahs.filter(
            (item): item is PendingBatchAyah =>
              Boolean(item) &&
              typeof item === 'object' &&
              typeof (item as Record<string, unknown>).surah === 'number' &&
              typeof (item as Record<string, unknown>).ayah === 'number' &&
              typeof (item as Record<string, unknown>).voiceVerified === 'boolean' &&
              typeof (item as Record<string, unknown>).voiceMistakeCount === 'number'
          )
        : undefined,
    };
  } catch {
    return null;
  }
}

export function saveVerifySession(session: StoredVerifySession): void {
  if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.setItem(VERIFY_SESSION_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore sessionStorage quota/privacy mode errors
  }
}

export function clearVerifySession(): void {
  if (typeof window === 'undefined' || typeof window.sessionStorage === 'undefined') {
    return;
  }

  try {
    window.sessionStorage.removeItem(VERIFY_SESSION_STORAGE_KEY);
  } catch {
    // Ignore sessionStorage errors
  }
}
