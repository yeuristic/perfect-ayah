import {
  fetchJsonFromQfProxy,
  getQfProxyBaseUrls,
  QF_CACHE_PREFIX,
  readTimedCache,
  writeTimedCache,
} from '@/utils/qf-proxy';

export interface UthmaniWord {
  surah: number;
  ayah: number;
  /** 1-based word index within the ayah, matching Tilawa's WordRef.word */
  word: number;
  text: string;
  key: string;
}

export interface WordTranslationSegment {
  /** 0-based inclusive start word index in UthmaniAyah.words */
  startWordIndex: number;
  /** 0-based inclusive end word index in UthmaniAyah.words */
  endWordIndex: number;
  /** English word-by-word translation */
  text: string;
}

export interface UthmaniAyah {
  surah: number;
  ayah: number;
  rawText: string;
  words: UthmaniWord[];
  wordTranslations?: WordTranslationSegment[];
}

export interface QfWordTranslationItem {
  text: string;
  span?: number;
}

export interface QfSurahVerseItem {
  ayah: number;
  textUthmani: string;
  wordTranslations?: QfWordTranslationItem[];
}

interface QfSurahResponse {
  surah: number;
  source?: string;
  verses: Array<{
    ayah: number;
    verseKey?: string;
    textUthmani: string;
    wordTranslations?: QfWordTranslationItem[];
  }>;
}

/**
 * 5 ayahs in static fallback quran-text/*.txt join two Uthmani words into one token
 * compared to Tilawa's ref-v3 word inventory (6,231 of 6,236 ayahs match 1:1).
 * Not needed for Quran Foundation API text, which already matches Tilawa's split.
 */
const MERGED_TOKEN_SPLITS: Record<string, Record<string, [string, string]>> = {
  '15:7': { 'لَّوۡمَا': ['لَّوۡ', 'مَا'] },
  '27:20': { 'مَالِيَ': ['مَا', 'لِيَ'] },
  '36:22': { 'وَمَالِيَ': ['وَمَا', 'لِيَ'] },
  '37:164': { 'وَمَامِنَّآ': ['وَمَا', 'مِنَّآ'] },
  '41:47': { 'مَامِنَّا': ['مَا', 'مِنَّا'] },
};

const ARABIC_BASE_LETTER_RE = /[\u0621-\u063A\u0641-\u064A\u0671]/;

const surahCache = new Map<number, UthmaniAyah[]>();
const pendingSurahFetches = new Map<number, Promise<UthmaniAyah[]>>();

export function wordKey(surah: number, ayah: number, word: number): string {
  return `${surah}:${ayah}:${word}`;
}

export function compareWordRef(
  a: { surah: number; ayah: number; word: number },
  b: { surah: number; ayah: number; word: number }
): number {
  if (a.surah !== b.surah) return a.surah - b.surah;
  if (a.ayah !== b.ayah) return a.ayah - b.ayah;
  return a.word - b.word;
}

function buildWords(surahNumber: number, ayahNumber: number, tokens: string[]): UthmaniWord[] {
  return tokens.map((text, wIdx) => {
    const wordNum = wIdx + 1;
    return {
      surah: surahNumber,
      ayah: ayahNumber,
      word: wordNum,
      text,
      key: wordKey(surahNumber, ayahNumber, wordNum),
    };
  });
}

/**
 * Parses Quran Foundation `text_uthmani` verses into Tilawa-aligned `UthmaniAyah[]`.
 * Standalone waqf/ornament tokens (e.g. ۖ, ۗ, ۚ, ۛ, ۜ, ۞, ۩) are preserved in `rawText`
 * for Mushaf display, and excluded from `words[]` so word indices align 1:1 with Tilawa.
 */
export function parseQfSurahVerses(
  surahNumber: number,
  verses: QfSurahVerseItem[]
): UthmaniAyah[] {
  return verses
    .slice()
    .sort((a, b) => a.ayah - b.ayah)
    .map((verse) => {
      const rawText = verse.textUthmani.trim();
      const wordTokens = rawText
        .split(/\s+/)
        .filter((token) => token.length > 0 && ARABIC_BASE_LETTER_RE.test(token));

      let wordTranslations: WordTranslationSegment[] | undefined;
      if (Array.isArray(verse.wordTranslations) && verse.wordTranslations.length > 0) {
        const segments: WordTranslationSegment[] = [];
        let cursor = 0;
        for (const item of verse.wordTranslations) {
          const span =
            typeof item?.span === 'number' && Number.isInteger(item.span) && item.span > 1
              ? item.span
              : 1;
          const text = typeof item?.text === 'string' ? item.text.trim() : '';
          if (text.length > 0) {
            segments.push({
              startWordIndex: cursor,
              endWordIndex: cursor + span - 1,
              text,
            });
          }
          cursor += span;
        }
        if (segments.length > 0) {
          wordTranslations = segments;
        }
      }

      return {
        surah: surahNumber,
        ayah: verse.ayah,
        rawText,
        words: buildWords(surahNumber, verse.ayah, wordTokens),
        wordTranslations,
      };
    });
}

function parseSurahText(surahNumber: number, rawText: string): UthmaniAyah[] {
  const lines = rawText
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return lines.map((line, idx) => {
    const ayahNumber = idx + 1;
    const ayahKey = `${surahNumber}:${ayahNumber}`;
    const splitMap = MERGED_TOKEN_SPLITS[ayahKey];
    const rawTokens = line.split(/\s+/).filter(Boolean);
    const normalizedTokens: string[] = [];

    for (const token of rawTokens) {
      if (splitMap && splitMap[token]) {
        normalizedTokens.push(splitMap[token][0], splitMap[token][1]);
      } else {
        normalizedTokens.push(token);
      }
    }

    return {
      surah: surahNumber,
      ayah: ayahNumber,
      rawText: line,
      words: buildWords(surahNumber, ayahNumber, normalizedTokens),
    };
  });
}

function isValidQfVerseList(raw: unknown): raw is QfSurahVerseItem[] {
  return (
    Array.isArray(raw) &&
    raw.length > 0 &&
    raw.every(
      (item) =>
        item &&
        typeof item === 'object' &&
        typeof (item as QfSurahVerseItem).ayah === 'number' &&
        Number.isInteger((item as QfSurahVerseItem).ayah) &&
        (item as QfSurahVerseItem).ayah >= 1 &&
        typeof (item as QfSurahVerseItem).textUthmani === 'string' &&
        (item as QfSurahVerseItem).textUthmani.trim().length > 0
    )
  );
}

async function loadStaticFallbackSurah(surahNumber: number): Promise<UthmaniAyah[]> {
  const response = await fetch(`/quran-text/${surahNumber}.txt`);
  if (!response.ok) {
    throw new Error(`Unable to load Surah ${surahNumber} text.`);
  }

  const rawText = await response.text();
  return parseSurahText(surahNumber, rawText);
}

export async function loadSurahAyahs(surahNumber: number): Promise<UthmaniAyah[]> {
  const cached = surahCache.get(surahNumber);
  if (cached) return cached;

  const existingPromise = pendingSurahFetches.get(surahNumber);
  if (existingPromise) return existingPromise;

  const fetchPromise = (async (): Promise<UthmaniAyah[]> => {
    const storageKey = `${QF_CACHE_PREFIX}surah_v2:${surahNumber}`;
    const cachedQfVerses = await readTimedCache<QfSurahVerseItem[]>(storageKey);
    if (isValidQfVerseList(cachedQfVerses)) {
      const parsed = parseQfSurahVerses(surahNumber, cachedQfVerses);
      surahCache.set(surahNumber, parsed);
      return parsed;
    }

    if (getQfProxyBaseUrls().length > 0) {
      try {
        const data = await fetchJsonFromQfProxy<QfSurahResponse>(
          `/api/quran/surah/${surahNumber}`
        );
        if (isValidQfVerseList(data?.verses)) {
          const compactVerses: QfSurahVerseItem[] = data.verses.map((v) => ({
            ayah: v.ayah,
            textUthmani: v.textUthmani.trim(),
            ...(Array.isArray(v.wordTranslations) && v.wordTranslations.length > 0
              ? { wordTranslations: v.wordTranslations }
              : {}),
          }));
          await writeTimedCache(storageKey, compactVerses);
          const parsed = parseQfSurahVerses(surahNumber, compactVerses);
          surahCache.set(surahNumber, parsed);
          return parsed;
        }
        console.warn(`Invalid QF proxy surah payload for Surah ${surahNumber}; using static fallback.`);
      } catch (err) {
        console.warn(
          `QF proxy text fetch failed for Surah ${surahNumber}; using static fallback.`,
          err
        );
      }
    }

    const fallback = await loadStaticFallbackSurah(surahNumber);
    surahCache.set(surahNumber, fallback);
    return fallback;
  })().finally(() => {
    pendingSurahFetches.delete(surahNumber);
  });

  pendingSurahFetches.set(surahNumber, fetchPromise);
  return fetchPromise;
}
