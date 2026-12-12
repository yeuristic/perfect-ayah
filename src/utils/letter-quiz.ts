export interface AyahLetterQuestion {
  id: string;
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  /** 0-based word index within UthmaniAyah.words */
  wordIndex: number;
  charIndexInAyah: number;
  fullAyahText: string;
  questionChar: string;
  options: string[];
  correctAnswer: string;
}

const ARABIC_BASE_LETTER_RE = /[\u0621-\u063A\u0641-\u064A\u0671]/;

const HARAKAT_CHARS = new Set([
  'َ',
  'ً',
  'ُ',
  'ٌ',
  'ِ',
  'ٍ',
  'ْ',
  'ۡ',
  'ّ',
  'ٰ',
  'ٓ',
  'ۥ',
  'ۦ',
  'ۧ',
  'ٗ',
  'ٖ',
  'ٞ',
  '۟',
  '۠',
  'ۢ',
  'ۣ',
  'ۜ',
  'ۭ',
  '\u065C',
  '\u06E4',
  '\u06E8',
  '\u06EA',
  '\u06EB',
  '\u06EC',
]);

const PRIMARY_VOWEL_CHARS = new Set([
  'َ',
  'ً',
  'ُ',
  'ٌ',
  'ِ',
  'ٍ',
  'ْ',
  'ۡ',
  'ٗ',
  'ٖ',
  'ٞ',
]);

const STANDALONE_WAQF_ORNAMENTS = new Set([
  'ۖ',
  'ۗ',
  'ۘ',
  'ۙ',
  'ۚ',
  'ۛ',
  '۞',
  '۩',
]);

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
  { letters: ['ط', 'ت'], harakat: ['ُ', 'ِ', 'ۡ', 'ْ'] }, // dammah, kasrah, sukun (Uthmani ۡ + standard ْ)
  { letters: ['ذ', 'ض', 'ظ', 'ز'], harakat: ['ِ', 'ُ'] }, // kasrah, dammah
  { letters: ['د', 'ز', 'ذ'], harakat: ['َ'] }, // fathah
  { letters: ['ض', 'ظ'], harakat: ['َ'] }, // fathah
  { letters: ['ذ', 'ض', 'ظ'], harakat: ['ۡ', 'ْ'] }, // sukun (Uthmani ۡ + standard ْ)
  { letters: ['ق', 'ك'], harakat: ['ُ', 'ِ', 'ۡ', 'ْ'] }, // dammah, kasrah, sukun (Uthmani ۡ + standard ْ)
  { letters: ['ف', 'و'], harakat: ['َ'] }, // fathah
  { letters: ['س', 'ش', 'ص', 'ز'], harakat: ['ۡ', 'ْ'] }, // sukun (Uthmani ۡ + standard ْ)
];

const GENERAL_SIMILAR_LETTERS_MAP = new Map<string, string[]>();
for (const group of GENERAL_SIMILAR_LETTER_GROUPS) {
  for (const ch of group) {
    GENERAL_SIMILAR_LETTERS_MAP.set(ch, group);
  }
}

function isHarakah(char: string | undefined): boolean {
  if (!char) return false;
  return HARAKAT_CHARS.has(char);
}

function isNonBaseClusterChar(char: string | undefined): boolean {
  if (!char) return false;
  return char === ' ' || char === '\u0640' || isHarakah(char) || STANDALONE_WAQF_ORNAMENTS.has(char);
}

/**
 * Consumes trailing combining marks for a base Arabic letter, plus `ـٰ` (tatweel + dagger alif,
 * e.g. ٱلْعَـٰلَمِينَ) or `ـَ` (tatweel + vowel, e.g. كـَلَّا in text_qpc_hafs),
 * without swallowing `ـٔ` (independent hamza) or `ـۧ` / `ـۨ`.
 */
function consumeHarakatCluster(text: string, startIdx: number): string {
  let harakatSequence = '';
  let idx = startIdx;

  while (idx < text.length) {
    const ch = text[idx]!;
    if (isHarakah(ch)) {
      harakatSequence += ch;
      idx++;
    } else if (
      ch === '\u0640' &&
      (text[idx + 1] === '\u0670' || PRIMARY_VOWEL_CHARS.has(text[idx + 1] ?? ''))
    ) {
      harakatSequence += ch + text[idx + 1]!;
      idx += 2;
    } else {
      break;
    }
  }

  return harakatSequence;
}

function extractPrimaryVowelHarakah(harakatSequence: string): string {
  for (let i = 0; i < harakatSequence.length; i++) {
    const ch = harakatSequence[i]!;
    if (!PRIMARY_VOWEL_CHARS.has(ch)) continue; // Skip shaddah, maddah, and non-vowel marks
    return normalizeHarakah(ch);
  }
  return '';
}

export type MaskedTextSegment = {
  text: string;
  isBlank: boolean;
};

export type ConfusedLetterRuleType = 'harakah-dependent' | 'general';

export interface AyahClusterInspection {
  charIndexInAyah: number;
  wordIndex: number;
  baseChar: string;
  normalizedBaseChar: string;
  harakatSequence: string;
  primaryHarakah: string;
  segment: string;
  ruleType: ConfusedLetterRuleType | null;
  ruleLabel: string | null;
  options: string[] | null;
  isMatched: boolean;
}

interface ConfusedLetterMatchResult {
  options: string[];
  ruleType: ConfusedLetterRuleType;
  ruleLabel: string;
}

function isTaMarbutahAtWaqf(text: string, afterClusterIndex: number): boolean {
  let idx = afterClusterIndex;
  while (idx < text.length && /\s/.test(text[idx]!)) {
    idx++;
  }
  if (idx >= text.length) return true;
  return STANDALONE_WAQF_ORNAMENTS.has(text[idx]!);
}

function resolveConfusedLetterMatch(
  baseChar: string,
  harakatSequence: string,
  options?: { excludeTaMarbutah?: boolean }
): ConfusedLetterMatchResult | null {
  if (baseChar === 'ة' && options?.excludeTaMarbutah) {
    return null;
  }
  const correctAnswerSegment = baseChar + harakatSequence;
  const normalizedBaseChar = normalizeChar(baseChar);
  const primaryHarakah = extractPrimaryVowelHarakah(harakatSequence);

  let appliedRule = false;
  let ruleType: ConfusedLetterRuleType | null = null;
  let ruleLabel: string | null = null;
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
        ruleType = 'harakah-dependent';
        ruleLabel = `${rule.letters.join('/')} (${rule.harakat.join(' ')})`;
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
    ruleType = 'general';
    ruleLabel = similarGroup.join('/');
  }

  if (!appliedRule || !ruleType || !ruleLabel) return null;
  const finalOptions = Array.from(optionsSet);
  if (finalOptions.length < 2) return null;
  return {
    options: finalOptions,
    ruleType,
    ruleLabel,
  };
}

function resolveConfusedLetterOptions(
  baseChar: string,
  harakatSequence: string,
  options?: { excludeTaMarbutah?: boolean }
): string[] | null {
  return resolveConfusedLetterMatch(baseChar, harakatSequence, options)?.options ?? null;
}

export function inspectAyahClusters(ayahText: string): AyahClusterInspection[] {
  const clusters: AyahClusterInspection[] = [];
  if (!ayahText) return clusters;

  const charToWordIndex = buildCharToWordIndexMap(ayahText);

  for (let i = 0; i < ayahText.length; i++) {
    const baseChar = ayahText[i];

    if (isNonBaseClusterChar(baseChar)) {
      continue;
    }

    const harakatSequence = consumeHarakatCluster(ayahText, i + 1);
    const excludeTaMarbutah =
      baseChar === 'ة' && isTaMarbutahAtWaqf(ayahText, i + 1 + harakatSequence.length);
    const match = resolveConfusedLetterMatch(baseChar, harakatSequence, { excludeTaMarbutah });

    clusters.push({
      charIndexInAyah: i,
      wordIndex: charToWordIndex[i] ?? 0,
      baseChar,
      normalizedBaseChar: normalizeChar(baseChar),
      harakatSequence,
      primaryHarakah: extractPrimaryVowelHarakah(harakatSequence),
      segment: baseChar + harakatSequence,
      ruleType: match?.ruleType ?? null,
      ruleLabel: match?.ruleLabel ?? null,
      options: match?.options ?? null,
      isMatched: match !== null,
    });

    i += harakatSequence.length;
  }

  return clusters;
}

export function maskWordConfusedLetters(wordText: string): MaskedTextSegment[] {
  if (!wordText) return [];

  const segments: MaskedTextSegment[] = [];
  let plainBuffer = '';

  const flushPlain = () => {
    if (plainBuffer.length > 0) {
      segments.push({ text: plainBuffer, isBlank: false });
      plainBuffer = '';
    }
  };

  for (let i = 0; i < wordText.length; i++) {
    const baseChar = wordText[i];

    if (isNonBaseClusterChar(baseChar)) {
      plainBuffer += baseChar;
      continue;
    }

    const harakatSequence = consumeHarakatCluster(wordText, i + 1);
    const numHarakatConsumed = harakatSequence.length;

    const candidateOptions = resolveConfusedLetterOptions(baseChar, harakatSequence);
    if (candidateOptions) {
      flushPlain();
      segments.push({ text: '_', isBlank: true });
    } else {
      plainBuffer += baseChar + harakatSequence;
    }

    i += numHarakatConsumed;
  }

  flushPlain();
  return segments;
}

function buildCharToWordIndexMap(ayahText: string): number[] {
  const charToWordIndex = new Array<number>(ayahText.length).fill(0);
  const tokenRe = /\S+/g;
  let currentWordIndex = -1;
  let match: RegExpExecArray | null;

  while ((match = tokenRe.exec(ayahText)) !== null) {
    const token = match[0];
    if (ARABIC_BASE_LETTER_RE.test(token)) {
      currentWordIndex++;
    }
    const assignedWordIndex = Math.max(0, currentWordIndex);
    const end = match.index + token.length;
    for (let pos = match.index; pos < end; pos++) {
      charToWordIndex[pos] = assignedWordIndex;
    }
  }

  return charToWordIndex;
}

export function generateAyahQuestions(
  surahNumber: number,
  surahName: string,
  ayahNumber: number,
  ayahText: string
): AyahLetterQuestion[] {
  const questions: AyahLetterQuestion[] = [];
  if (!ayahText) return questions;

  const charToWordIndex = buildCharToWordIndexMap(ayahText);

  for (let i = 0; i < ayahText.length; i++) {
    const baseChar = ayahText[i];

    if (isNonBaseClusterChar(baseChar)) {
      continue;
    }

    const harakatSequence = consumeHarakatCluster(ayahText, i + 1);
    const numHarakatConsumed = harakatSequence.length;
    const excludeTaMarbutah =
      baseChar === 'ة' && isTaMarbutahAtWaqf(ayahText, i + 1 + numHarakatConsumed);

    const finalOptions = resolveConfusedLetterOptions(baseChar, harakatSequence, {
      excludeTaMarbutah,
    });
    if (finalOptions) {
      const correctAnswerSegment = baseChar + harakatSequence;
      const shuffledOptions = [...finalOptions].sort(() => Math.random() - 0.5);
      questions.push({
        id: `${surahNumber}-${ayahNumber}-${i}`,
        surahNumber,
        surahName,
        ayahNumber,
        wordIndex: charToWordIndex[i] ?? 0,
        charIndexInAyah: i,
        fullAyahText: ayahText,
        questionChar: correctAnswerSegment,
        options: shuffledOptions.slice(0, 4),
        correctAnswer: correctAnswerSegment,
      });
    }

    i += numHarakatConsumed;
  }

  return questions;
}
