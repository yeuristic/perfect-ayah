import AsyncStorage from '@react-native-async-storage/async-storage';

export const QF_CACHE_PREFIX = '@perfect_ayah/qf_cache_v1:';
export const QF_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface TimedCacheEnvelope<T> {
  expiresAt: number;
  data: T;
}

export function getQfProxyBaseUrls(): string[] {
  const candidates = [
    process.env.EXPO_PUBLIC_QF_PROXY_URL,
    process.env.EXPO_PUBLIC_QF_FALLBACK_PROXY_URL,
  ];
  const normalized: string[] = [];

  for (const raw of candidates) {
    const trimmed = typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
    if (trimmed && !normalized.includes(trimmed)) {
      normalized.push(trimmed);
    }
  }

  return normalized;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs: number): Promise<T> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    });

    if (!response.ok) {
      throw new Error(`QF proxy request failed (${response.status}) for ${url}`);
    }

    return (await response.json()) as T;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function fetchJsonFromQfProxy<T>(path: string, timeoutMs = 8000): Promise<T> {
  const baseUrls = getQfProxyBaseUrls();
  if (baseUrls.length === 0) {
    throw new Error('No QF proxy URL configured.');
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  let lastError: unknown = null;

  for (const baseUrl of baseUrls) {
    try {
      return await fetchJsonWithTimeout<T>(`${baseUrl}${normalizedPath}`, timeoutMs);
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error('All QF proxy endpoints failed.');
}

export async function readTimedCache<T>(storageKey: string): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(storageKey);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<TimedCacheEnvelope<T>> | null;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.expiresAt !== 'number' ||
      Date.now() >= parsed.expiresAt ||
      parsed.data === undefined
    ) {
      await AsyncStorage.removeItem(storageKey).catch(() => {});
      return null;
    }

    return parsed.data;
  } catch {
    return null;
  }
}

async function pruneExpiredQfCacheEntries(): Promise<void> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    const qfKeys = keys.filter((k) => k.startsWith(QF_CACHE_PREFIX));
    if (qfKeys.length === 0) return;

    const now = Date.now();
    const expiredKeys: string[] = [];
    for (const key of qfKeys) {
      try {
        const raw = await AsyncStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw) as { expiresAt?: unknown } | null;
        if (!parsed || typeof parsed.expiresAt !== 'number' || now >= parsed.expiresAt) {
          expiredKeys.push(key);
        }
      } catch {
        expiredKeys.push(key);
      }
    }

    if (expiredKeys.length > 0) {
      await AsyncStorage.multiRemove(expiredKeys);
    }
  } catch {
    // Best-effort pruning only
  }
}

export async function writeTimedCache<T>(
  storageKey: string,
  data: T,
  ttlMs: number = QF_CACHE_TTL_MS
): Promise<void> {
  const payload = JSON.stringify({
    expiresAt: Date.now() + ttlMs,
    data,
  } satisfies TimedCacheEnvelope<T>);

  try {
    await AsyncStorage.setItem(storageKey, payload);
  } catch {
    await pruneExpiredQfCacheEntries();
    try {
      await AsyncStorage.setItem(storageKey, payload);
    } catch {
      // Silently ignore storage quota / availability errors
    }
  }
}
