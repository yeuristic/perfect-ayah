import type { QariId } from '@/data/reciters';
import {
  fetchJsonFromQfProxy,
  getQfProxyBaseUrls,
  QF_CACHE_PREFIX,
  readTimedCache,
  writeTimedCache,
} from '@/utils/qf-proxy';

export type RecitationBundleId = 'juz-1-5' | 'juz-6-24' | 'juz-25-30';

export type RecitationBundleFile = {
  bundle: RecitationBundleId;
  surahRange: [number, number];
  baseUrls?: Partial<Record<QariId, string>>;
  surahs: Record<string, Partial<Record<QariId, string[]>>>;
};

export type AyahAudioItem = {
  ayahNumber: number;
  url: string;
};

interface QfRecitationResponse {
  surah: number;
  qariId: string;
  source?: string;
  urls: string[];
}

const bundleCache = new Map<RecitationBundleId, RecitationBundleFile | null>();
const pendingFetches = new Map<RecitationBundleId, Promise<RecitationBundleFile | null>>();

const surahAudioCache = new Map<string, string[]>();
const pendingSurahAudioFetches = new Map<string, Promise<string[] | null>>();

export function getRecitationBundleId(surahNumber: number): RecitationBundleId {
  if (surahNumber <= 4) return 'juz-1-5';
  if (surahNumber <= 40) return 'juz-6-24';
  return 'juz-25-30';
}

export async function loadRecitationBundle(
  bundleId: RecitationBundleId
): Promise<RecitationBundleFile | null> {
  if (bundleCache.has(bundleId)) {
    return bundleCache.get(bundleId) ?? null;
  }

  const existingPromise = pendingFetches.get(bundleId);
  if (existingPromise) {
    return existingPromise;
  }

  const fetchPromise = (async (): Promise<RecitationBundleFile | null> => {
    const response = await fetch(`/recitations/${bundleId}.json`);
    if (response.status === 404) {
      bundleCache.set(bundleId, null);
      return null;
    }
    if (!response.ok) {
      throw new Error(`Unable to load recitation bundle (${bundleId}).`);
    }

    const parsed = (await response.json()) as RecitationBundleFile;
    if (!parsed || typeof parsed !== 'object' || !parsed.surahs) {
      return null;
    }

    bundleCache.set(bundleId, parsed);
    return parsed;
  })().finally(() => {
    pendingFetches.delete(bundleId);
  });

  pendingFetches.set(bundleId, fetchPromise);
  return fetchPromise;
}

function isValidUrlList(raw: unknown): raw is string[] {
  return Array.isArray(raw) && raw.length > 0 && raw.every((item) => typeof item === 'string');
}

async function loadSurahRecitationFromProxy(
  surahNumber: number,
  qariId: QariId
): Promise<string[] | null> {
  const memKey = `${qariId}:${surahNumber}`;
  const cached = surahAudioCache.get(memKey);
  if (cached) return cached;

  const existingPromise = pendingSurahAudioFetches.get(memKey);
  if (existingPromise) return existingPromise;

  const fetchPromise = (async (): Promise<string[] | null> => {
    const storageKey = `${QF_CACHE_PREFIX}recitation:${qariId}:${surahNumber}`;
    const cachedUrls = await readTimedCache<string[]>(storageKey);
    if (isValidUrlList(cachedUrls)) {
      surahAudioCache.set(memKey, cachedUrls);
      return cachedUrls;
    }

    if (getQfProxyBaseUrls().length === 0) {
      return null;
    }

    try {
      const data = await fetchJsonFromQfProxy<QfRecitationResponse>(
        `/api/quran/recitations/${qariId}/surah/${surahNumber}`
      );
      if (isValidUrlList(data?.urls)) {
        await writeTimedCache(storageKey, data.urls);
        surahAudioCache.set(memKey, data.urls);
        return data.urls;
      }
      console.warn(
        `Invalid QF proxy recitation payload for ${qariId} Surah ${surahNumber}; using static fallback.`
      );
      return null;
    } catch (err) {
      console.warn(
        `QF proxy recitation fetch failed for ${qariId} Surah ${surahNumber}; using static fallback.`,
        err
      );
      return null;
    }
  })().finally(() => {
    pendingSurahAudioFetches.delete(memKey);
  });

  pendingSurahAudioFetches.set(memKey, fetchPromise);
  return fetchPromise;
}

function buildItemsFromUrlList(
  ayahNumbers: number[],
  rawList: string[],
  prefix = ''
): AyahAudioItem[] | null {
  const items: AyahAudioItem[] = [];
  for (const ayahNumber of ayahNumbers) {
    const raw = rawList[ayahNumber - 1];
    if (!raw) return null;
    const url =
      raw.startsWith('http://') || raw.startsWith('https://') ? raw : `${prefix}${raw}`;
    items.push({ ayahNumber, url });
  }
  return items;
}

export async function getAyahAudioUrls(
  surahNumber: number,
  ayahNumbers: number[],
  qariId: QariId
): Promise<AyahAudioItem[] | null> {
  if (ayahNumbers.length === 0) return [];

  const proxyUrls = await loadSurahRecitationFromProxy(surahNumber, qariId);
  if (proxyUrls) {
    const items = buildItemsFromUrlList(ayahNumbers, proxyUrls);
    if (items) return items;
  }

  const bundleId = getRecitationBundleId(surahNumber);
  const bundle = await loadRecitationBundle(bundleId);
  if (!bundle) return null;

  const surahEntry = bundle.surahs[String(surahNumber)];
  const rawList = surahEntry?.[qariId];
  if (!Array.isArray(rawList)) return null;

  const prefix = bundle.baseUrls?.[qariId] ?? '';
  return buildItemsFromUrlList(ayahNumbers, rawList, prefix);
}
