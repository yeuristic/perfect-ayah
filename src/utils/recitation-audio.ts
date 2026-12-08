import type { QariId } from '@/data/reciters';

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

const bundleCache = new Map<RecitationBundleId, RecitationBundleFile | null>();
const pendingFetches = new Map<RecitationBundleId, Promise<RecitationBundleFile | null>>();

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

export async function getAyahAudioUrls(
  surahNumber: number,
  ayahNumbers: number[],
  qariId: QariId
): Promise<AyahAudioItem[] | null> {
  if (ayahNumbers.length === 0) return [];

  const bundleId = getRecitationBundleId(surahNumber);
  const bundle = await loadRecitationBundle(bundleId);
  if (!bundle) return null;

  const surahEntry = bundle.surahs[String(surahNumber)];
  const rawList = surahEntry?.[qariId];
  if (!Array.isArray(rawList)) return null;

  const prefix = bundle.baseUrls?.[qariId] ?? '';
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
