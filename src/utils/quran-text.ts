export interface UthmaniWord {
  surah: number;
  ayah: number;
  /** 1-based word index within the ayah, matching Tilawa's WordRef.word */
  word: number;
  text: string;
  key: string;
}

export interface UthmaniAyah {
  surah: number;
  ayah: number;
  rawText: string;
  words: UthmaniWord[];
}

/**
 * 5 ayahs in quran-text/*.txt join two Uthmani words into one token
 * compared to Tilawa's ref-v3 word inventory (6,231 of 6,236 ayahs match 1:1).
 */
const MERGED_TOKEN_SPLITS: Record<string, Record<string, [string, string]>> = {
  '15:7': { 'لَّوۡمَا': ['لَّوۡ', 'مَا'] },
  '27:20': { 'مَالِيَ': ['مَا', 'لِيَ'] },
  '36:22': { 'وَمَالِيَ': ['وَمَا', 'لِيَ'] },
  '37:164': { 'وَمَامِنَّآ': ['وَمَا', 'مِنَّآ'] },
  '41:47': { 'مَامِنَّا': ['مَا', 'مِنَّا'] },
};

const surahCache = new Map<number, UthmaniAyah[]>();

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

    const words: UthmaniWord[] = normalizedTokens.map((text, wIdx) => {
      const wordNum = wIdx + 1;
      return {
        surah: surahNumber,
        ayah: ayahNumber,
        word: wordNum,
        text,
        key: wordKey(surahNumber, ayahNumber, wordNum),
      };
    });

    return {
      surah: surahNumber,
      ayah: ayahNumber,
      rawText: line,
      words,
    };
  });
}

export async function loadSurahAyahs(surahNumber: number): Promise<UthmaniAyah[]> {
  const cached = surahCache.get(surahNumber);
  if (cached) return cached;

  const response = await fetch(`/quran-text/${surahNumber}.txt`);
  if (!response.ok) {
    throw new Error(`Unable to load Surah ${surahNumber} text.`);
  }

  const rawText = await response.text();
  const parsed = parseSurahText(surahNumber, rawText);
  surahCache.set(surahNumber, parsed);
  return parsed;
}
