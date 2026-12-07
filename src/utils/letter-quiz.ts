export interface AyahLetterQuestion {
  id: string;
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  charIndexInAyah: number;
  fullAyahText: string;
  questionChar: string;
  options: string[];
  correctAnswer: string;
}

const HARAKAT_CHARS = ['َ', 'ً', 'ُ', 'ٌ', 'ِ', 'ٍ', 'ْ', 'ۡ', 'ّ', 'ٰ', 'ۥ', 'ۦ', 'ۧ', 'ٗ', 'ٖ', 'ٞ'];

const SAME_HURUF_MAP = new Map<string, string>([
  ['أ', 'ء'],
  ['ؤ', 'ء'],
  ['إ', 'ء'],
  ['ئ', 'ء'],
  ['ة', 'ت'],
  ['ى', 'ي'],
  ['ٗ', 'َ'],
  ['ً', 'َ'],
  ['ٖ', 'ِ'],
  ['ٍ', 'ِ'],
  ['ٞ', 'ُ'],
  ['ٌ', 'ُ'],
]);

function normalizeChar(char: string): string {
  return SAME_HURUF_MAP.get(char) ?? char;
}

function normalizeHarakah(harakah: string): string {
  return SAME_HURUF_MAP.get(harakah) ?? harakah;
}

const GENERAL_SIMILAR_LETTER_GROUPS: string[][] = [
  ['ء', 'ع'],
  ['ث', 'س', 'ش', 'ص'],
  ['ح', 'ه'],
  ['خ', 'غ'],
];

const HARAKAH_DEPENDENT_SIMILAR_GROUPS: Array<{
  letters: string[];
  harakat: string[];
}> = [
  { letters: ['ط', 'ت'], harakat: ['ُ', 'ِ', 'ۡ', 'ْ'] },
  { letters: ['ذ', 'ض', 'ظ', 'ز'], harakat: ['ِ', 'ُ'] },
  { letters: ['د', 'ز', 'ذ'], harakat: ['َ'] },
  { letters: ['ض', 'ظ'], harakat: ['َ'] },
  { letters: ['ذ', 'ض', 'ظ'], harakat: ['ۡ', 'ْ'] },
  { letters: ['ق', 'ك'], harakat: ['ُ', 'ِ', 'ۡ', 'ْ'] },
  { letters: ['ف', 'و'], harakat: ['َ'] },
];

const GENERAL_SIMILAR_LETTERS_MAP = new Map<string, string[]>();
for (const group of GENERAL_SIMILAR_LETTER_GROUPS) {
  for (const ch of group) {
    GENERAL_SIMILAR_LETTERS_MAP.set(ch, group);
  }
}

function isHarakah(char: string | undefined): boolean {
  if (!char) return false;
  return HARAKAT_CHARS.includes(char);
}

function extractPrimaryVowelHarakah(harakatSequence: string): string {
  for (let i = 0; i < harakatSequence.length; i++) {
    const ch = harakatSequence[i];
    if (ch === 'ّ') continue; // Skip shaddah so ضَّ or صِّ resolves its actual vowel
    return normalizeHarakah(ch);
  }
  return '';
}

export function generateAyahQuestions(
  surahNumber: number,
  surahName: string,
  ayahNumber: number,
  ayahText: string
): AyahLetterQuestion[] {
  const questions: AyahLetterQuestion[] = [];
  if (!ayahText) return questions;

  for (let i = 0; i < ayahText.length; i++) {
    const baseChar = ayahText[i];

    if (isHarakah(baseChar) || baseChar === ' ') {
      continue;
    }

    let harakatSequence = '';
    let numHarakatConsumed = 0;
    let tempIdx = i + 1;

    while (tempIdx < ayahText.length && isHarakah(ayahText[tempIdx])) {
      harakatSequence += ayahText[tempIdx];
      numHarakatConsumed++;
      tempIdx++;
    }

    const correctAnswerSegment = baseChar + harakatSequence;
    const normalizedBaseChar = normalizeChar(baseChar);
    const primaryHarakah = extractPrimaryVowelHarakah(harakatSequence);

    let appliedRule = false;
    const optionsSet = new Set<string>([correctAnswerSegment]);

    for (const rule of HARAKAH_DEPENDENT_SIMILAR_GROUPS) {
      if (rule.letters.includes(normalizedBaseChar)) {
        const matchesHarakah =
          rule.harakat.length === 0 ||
          (primaryHarakah !== '' && rule.harakat.includes(primaryHarakah)) ||
          (primaryHarakah === '' && rule.harakat.includes('ۡ'));

        if (matchesHarakah) {
          for (const optChar of rule.letters) {
            if (optChar !== normalizedBaseChar) {
              optionsSet.add(optChar + harakatSequence);
            }
          }
          appliedRule = true;
          break;
        }
      }
    }

    if (!appliedRule && GENERAL_SIMILAR_LETTERS_MAP.has(normalizedBaseChar)) {
      const similarGroup = GENERAL_SIMILAR_LETTERS_MAP.get(normalizedBaseChar)!;
      for (const optChar of similarGroup) {
        if (normalizeChar(optChar) !== normalizedBaseChar) {
          optionsSet.add(optChar + harakatSequence);
        }
      }
      appliedRule = true;
    }

    if (appliedRule) {
      const finalOptions = Array.from(optionsSet);
      if (finalOptions.length >= 2) {
        finalOptions.sort(() => Math.random() - 0.5);
        questions.push({
          id: `${surahNumber}-${ayahNumber}-${i}`,
          surahNumber,
          surahName,
          ayahNumber,
          charIndexInAyah: i,
          fullAyahText: ayahText,
          questionChar: correctAnswerSegment,
          options: finalOptions.slice(0, 4),
          correctAnswer: correctAnswerSegment,
        });
      }
    }

    i += numHarakatConsumed;
  }

  return questions;
}
