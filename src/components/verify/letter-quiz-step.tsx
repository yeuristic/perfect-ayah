import { Ionicons } from '@expo/vector-icons';
import { Fragment, type ComponentRef, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Fonts, getUthmaniFontFamily, Radii, Spacing } from '@/constants/theme';
import { toArabicIndicNumber } from '@/data/surah-catalog';
import { useResponsiveWidth } from '@/hooks/use-responsive-width';
import { useTheme } from '@/hooks/use-theme';
import { getArabicFontMultiplier, type ArabicFontScale } from '@/utils/app-settings';
import type { AyahLetterQuestion } from '@/utils/letter-quiz';
import type { QuranTextSource, WordTranslationSegment } from '@/utils/quran-text';

export type AyahLetterLogEntry = {
  question: AyahLetterQuestion;
  userAnswer: string;
  isCorrect: boolean;
};

export type CompletedLetterQuizAyah = {
  ayahNumber: number;
  ayahText: string;
  textSource?: QuranTextSource;
  logs: AyahLetterLogEntry[];
  wordTranslations?: WordTranslationSegment[];
};

type LetterQuizStepProps = {
  surahName: string;
  ayahNumber: number;
  ayahText: string;
  textSource?: QuranTextSource;
  totalWords?: number;
  wordTranslations?: WordTranslationSegment[];
  completedAyahs?: CompletedLetterQuizAyah[];
  questions: AyahLetterQuestion[];
  voiceVerified: boolean;
  voiceMistakeCount?: number;
  batchIndex?: number;
  batchTotal?: number;
  autoAdvance?: boolean;
  arabicFontScale?: ArabicFontScale;
  onCompleteAyah: (logs: AyahLetterLogEntry[]) => void;
  onFinishEarly?: () => void;
};

export function LetterQuizStep({
  surahName,
  ayahNumber,
  ayahText,
  textSource,
  totalWords,
  wordTranslations,
  completedAyahs = [],
  questions,
  voiceVerified,
  voiceMistakeCount = 0,
  batchIndex = 0,
  batchTotal = 1,
  autoAdvance = true,
  arabicFontScale = 'standard',
  onCompleteAyah,
  onFinishEarly,
}: LetterQuizStepProps) {
  const theme = useTheme();
  const width = useResponsiveWidth();
  const isCompact = width < 480;
  const fontMultiplier = getArabicFontMultiplier(arabicFontScale);
  const uthmaniFont = getUthmaniFontFamily(textSource);

  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [answerStatus, setAnswerStatus] = useState<'correct' | 'incorrect' | null>(null);
  const [logs, setLogs] = useState<AyahLetterLogEntry[]>([]);
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completedScrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);

  useEffect(() => {
    return () => {
      if (autoAdvanceTimerRef.current) {
        clearTimeout(autoAdvanceTimerRef.current);
      }
    };
  }, []);

  const currentQuestion = questions[questionIndex];

  if (!currentQuestion) {
    return null;
  }

  const firstUnansweredWordIndex =
    answerStatus === null
      ? currentQuestion.wordIndex
      : questionIndex + 1 < questions.length
        ? questions[questionIndex + 1]!.wordIndex
        : (totalWords ?? Number.MAX_SAFE_INTEGER);

  const missedWordIndices = new Set(
    logs.filter((l) => !l.isCorrect).map((l) => l.question.wordIndex)
  );
  const revealedTranslationSegments = (wordTranslations ?? []).filter(
    (seg) => seg.endWordIndex < firstUnansweredWordIndex
  );
  const hasMistakeInRevealed = revealedTranslationSegments.some((seg) => {
    for (let wIdx = seg.startWordIndex; wIdx <= seg.endWordIndex; wIdx++) {
      if (missedWordIndices.has(wIdx)) return true;
    }
    return false;
  });

  const advanceWithLogs = (nextLogs: AyahLetterLogEntry[]) => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }

    if (questionIndex + 1 < questions.length) {
      setQuestionIndex((prev) => prev + 1);
      setSelectedOption(null);
      setAnswerStatus(null);
    } else {
      onCompleteAyah(nextLogs);
    }
  };

  const handleSelectOption = (option: string) => {
    if (answerStatus !== null) return;

    const isCorrect = option === currentQuestion.correctAnswer;
    const entry: AyahLetterLogEntry = {
      question: currentQuestion,
      userAnswer: option,
      isCorrect,
    };
    const nextLogs = [...logs, entry];

    setSelectedOption(option);
    setAnswerStatus(isCorrect ? 'correct' : 'incorrect');
    setLogs(nextLogs);

    if (isCorrect && autoAdvance) {
      autoAdvanceTimerRef.current = setTimeout(() => {
        advanceWithLogs(nextLogs);
      }, 650);
    }
  };

  const renderMushafSegments = () => {
    const segments: React.ReactNode[] = [];
    let cursor = 0;

    questions.forEach((q, idx) => {
      if (q.charIndexInAyah > cursor) {
        segments.push(ayahText.substring(cursor, q.charIndexInAyah));
      }

      if (idx === questionIndex) {
        if (answerStatus !== null) {
          const isRight = answerStatus === 'correct';
          segments.push(
            <Text
              key={`active-${q.id}`}
              style={{
                color: isRight ? theme.success : theme.error,
                backgroundColor: isRight ? theme.successSoft : theme.errorSoft,
                fontWeight: '700',
              }}>
              {q.correctAnswer}
            </Text>
          );
        } else {
          segments.push(
            <Text
              key={`blank-${q.id}`}
              style={{
                color: theme.accent,
                backgroundColor: theme.accentSoft,
                fontWeight: '700',
              }}>
              {' _ '}
            </Text>
          );
        }
      } else if (idx < questionIndex) {
        const prevLog = logs[idx];
        const prevCorrect = prevLog ? prevLog.isCorrect : true;
        segments.push(
          <Text
            key={`prev-${q.id}`}
            style={{
              color: prevCorrect ? theme.primary : theme.error,
              textDecorationLine: prevCorrect ? 'none' : 'underline',
              fontWeight: '700',
            }}>
            {q.correctAnswer}
          </Text>
        );
      } else {
        segments.push(
          <Text key={`future-${q.id}`} style={{ color: theme.textMuted }}>
            {'_'}
          </Text>
        );
      }

      cursor = q.charIndexInAyah + q.questionChar.length;
    });

    if (cursor < ayahText.length) {
      segments.push(ayahText.substring(cursor));
    }

    return segments.map((seg, i) => <Fragment key={i}>{seg}</Fragment>);
  };

  const renderCompletedArabic = (completedText: string, completedLogs: AyahLetterLogEntry[]) => {
    const sortedLogs = [...completedLogs].sort(
      (a, b) => a.question.charIndexInAyah - b.question.charIndexInAyah
    );
    const segments: React.ReactNode[] = [];
    let cursor = 0;

    for (const entry of sortedLogs) {
      const q = entry.question;
      if (q.charIndexInAyah < cursor) continue;
      if (q.charIndexInAyah > cursor) {
        segments.push(completedText.substring(cursor, q.charIndexInAyah));
      }
      segments.push(
        <Text
          key={`done-${q.id}`}
          style={{
            color: entry.isCorrect ? theme.primary : theme.error,
            textDecorationLine: entry.isCorrect ? 'none' : 'underline',
            fontWeight: '700',
          }}>
          {q.correctAnswer}
        </Text>
      );
      cursor = q.charIndexInAyah + q.questionChar.length;
    }

    if (cursor < completedText.length) {
      segments.push(completedText.substring(cursor));
    }

    return segments.map((seg, i) => <Fragment key={i}>{seg}</Fragment>);
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <View style={[styles.stepBadge, { backgroundColor: theme.primarySoft }]}>
          <Text style={[styles.stepBadgeText, { color: theme.primary, fontFamily: Fonts.sans }]}>
            STEP 2 OF 2 · LETTER VERIFICATION
          </Text>
        </View>

        {voiceVerified ? (
          <View style={[styles.voiceOkBadge, { backgroundColor: theme.successSoft }]}>
            <Ionicons name="checkmark-circle" size={14} color={theme.success} />
            <Text style={[styles.voiceOkText, { color: theme.success, fontFamily: Fonts.sans }]}>
              Voice Verified
            </Text>
          </View>
        ) : voiceMistakeCount > 0 ? (
          <View style={[styles.voiceOkBadge, { backgroundColor: theme.accentSoft }]}>
            <Ionicons name="alert-circle-outline" size={14} color={theme.accent} />
            <Text style={[styles.voiceOkText, { color: theme.accent, fontFamily: Fonts.sans }]}>
              Voice mismatch noted
            </Text>
          </View>
        ) : null}
      </View>

      <View
        style={[
          styles.mushafCard,
          { backgroundColor: theme.surface, borderColor: theme.accent },
        ]}>
        <View style={styles.cardHeader}>
          <Text style={[styles.surahTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
            {surahName} · Ayah {ayahNumber}
          </Text>
          <View style={[styles.progressPill, { backgroundColor: theme.accentSoft }]}>
            <Text style={[styles.progressPillText, { color: theme.accent, fontFamily: Fonts.sans }]}>
              {batchTotal > 1
                ? `Ayah ${batchIndex + 1}/${batchTotal} · Letter ${questionIndex + 1}/${questions.length}`
                : `Letter ${questionIndex + 1} of ${questions.length}`}
            </Text>
          </View>
        </View>

        {completedAyahs.length > 0 && (
          <View
            style={[
              styles.completedAyahsBox,
              { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
            ]}>
            <ScrollView
              ref={completedScrollRef}
              nestedScrollEnabled
              showsVerticalScrollIndicator
              contentContainerStyle={styles.completedAyahsList}
              onContentSizeChange={() =>
                completedScrollRef.current?.scrollToEnd({ animated: false })
              }>
              {completedAyahs.map((item, idx) => {
                const itemMissedWords = new Set(
                  item.logs.filter((l) => !l.isCorrect).map((l) => l.question.wordIndex)
                );

                return (
                  <View
                    key={item.ayahNumber}
                    style={[
                      styles.completedAyahRow,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: theme.border,
                        paddingTop: 10,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.completedArabic,
                        {
                          color: theme.textSecondary,
                          fontFamily: getUthmaniFontFamily(item.textSource ?? textSource),
                          fontSize: Math.round((isCompact ? 20 : 23) * fontMultiplier),
                          lineHeight: Math.round((isCompact ? 38 : 44) * fontMultiplier),
                        },
                      ]}>
                      {renderCompletedArabic(item.ayahText, item.logs)}
                      <Text style={{ color: theme.primary, fontSize: 16, fontWeight: '700' }}>
                        {` ﴿${toArabicIndicNumber(item.ayahNumber)}﴾`}
                      </Text>
                    </Text>

                    {item.wordTranslations && item.wordTranslations.length > 0 && (
                      <Text
                        style={[
                          styles.completedTranslationText,
                          { color: theme.textSecondary, fontFamily: Fonts.sans },
                        ]}>
                        {item.wordTranslations.map((seg, segIdx) => {
                          let hasMistake = false;
                          for (let wIdx = seg.startWordIndex; wIdx <= seg.endWordIndex; wIdx++) {
                            if (itemMissedWords.has(wIdx)) {
                              hasMistake = true;
                              break;
                            }
                          }

                          return (
                            <Fragment key={`${item.ayahNumber}-${seg.startWordIndex}-${segIdx}`}>
                              {segIdx > 0 && ' '}
                              <Text
                                style={
                                  hasMistake
                                    ? {
                                        fontWeight: '700',
                                        color: theme.error,
                                        backgroundColor: theme.errorSoft,
                                      }
                                    : undefined
                                }>
                                {seg.text}
                              </Text>
                            </Fragment>
                          );
                        })}
                      </Text>
                    )}
                  </View>
                );
              })}
            </ScrollView>
          </View>
        )}

        <View
          style={[
            styles.ayahBox,
            { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
          ]}>
          <Text
            style={[
              styles.mushafArabic,
              {
                color: theme.text,
                fontFamily: uthmaniFont,
                fontSize: Math.round((isCompact ? 26 : 30) * fontMultiplier),
                lineHeight: Math.round((isCompact ? 50 : 58) * fontMultiplier),
              },
            ]}>
            {renderMushafSegments()}
            <Text style={[styles.ayahEndMark, { color: theme.primary }]}>
              {` ﴿${toArabicIndicNumber(ayahNumber)}﴾`}
            </Text>
          </Text>
        </View>

        {wordTranslations && wordTranslations.length > 0 && (
          <View
            style={[
              styles.translationBox,
              { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
            ]}>
            {revealedTranslationSegments.length > 0 ? (
              <>
                <Text
                  style={[
                    styles.translationText,
                    { color: theme.textSecondary, fontFamily: Fonts.sans },
                  ]}>
                  {revealedTranslationSegments.map((seg, segIdx) => {
                    let hasMistake = false;
                    for (let wIdx = seg.startWordIndex; wIdx <= seg.endWordIndex; wIdx++) {
                      if (missedWordIndices.has(wIdx)) {
                        hasMistake = true;
                        break;
                      }
                    }

                    return (
                      <Fragment key={`${seg.startWordIndex}-${segIdx}`}>
                        {segIdx > 0 && ' '}
                        <Text
                          style={
                            hasMistake
                              ? {
                                  fontWeight: '700',
                                  color: theme.error,
                                  backgroundColor: theme.errorSoft,
                                }
                              : undefined
                          }>
                          {seg.text}
                        </Text>
                      </Fragment>
                    );
                  })}
                </Text>
                {hasMistakeInRevealed && (
                  <Text
                    style={[
                      styles.translationNote,
                      { color: theme.error, fontFamily: Fonts.sans },
                    ]}>
                    You altered the meaning of the red-highlighted text by using a different Arabic letter.
                  </Text>
                )}
              </>
            ) : (
              <Text
                style={[
                  styles.translationPlaceholder,
                  { color: theme.textMuted, fontFamily: Fonts.sans },
                ]}>
                Meaning reveals word-by-word after you finish each word.
              </Text>
            )}
          </View>
        )}

        <Text style={[styles.instruction, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
          Tap the missing letter + harakah that fits the highlighted blank.
        </Text>
      </View>

      <View style={styles.optionsGrid}>
        {currentQuestion.options.map((option) => {
          const isPicked = selectedOption === option;
          const isRightOption = option === currentQuestion.correctAnswer;

          let bg: string = theme.surface;
          let border: string = theme.borderStrong;
          let textColor: string = theme.text;

          if (answerStatus !== null) {
            if (isRightOption) {
              bg = theme.successSoft;
              border = theme.success;
              textColor = theme.success;
            } else if (isPicked) {
              bg = theme.errorSoft;
              border = theme.error;
              textColor = theme.error;
            } else {
              bg = theme.surfaceTinted;
              border = theme.border;
              textColor = theme.textMuted;
            }
          }

          return (
            <Pressable
              key={option}
              disabled={answerStatus !== null}
              accessibilityRole="button"
              accessibilityLabel={`Choose ${option}`}
              onPress={() => handleSelectOption(option)}
              style={({ pressed }) => [
                styles.optionBtn,
                { backgroundColor: bg, borderColor: border },
                pressed && answerStatus === null && styles.pressed,
              ]}>
              <Text
                style={[
                  styles.optionGlyph,
                  { color: textColor, fontFamily: uthmaniFont },
                ]}>
                {option}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {answerStatus !== null && (
        <View
          style={[
            styles.feedbackBanner,
            {
              backgroundColor: answerStatus === 'correct' ? theme.successSoft : theme.errorSoft,
              borderColor: answerStatus === 'correct' ? theme.success : theme.error,
            },
          ]}>
          <View style={styles.feedbackTextCol}>
            <Text
              style={[
                styles.feedbackTitle,
                {
                  color: answerStatus === 'correct' ? theme.success : theme.error,
                  fontFamily: Fonts.sans,
                },
              ]}>
              {answerStatus === 'correct'
                ? 'Verified — right letter and harakah.'
                : 'Not quite — check the exact letter below.'}
            </Text>
            {answerStatus === 'incorrect' && (
              <Text
                style={[
                  styles.feedbackCorrectLine,
                  { color: theme.text, fontFamily: Fonts.sans },
                ]}>
                Correct letter:{' '}
                <Text
                  style={{
                    fontFamily: uthmaniFont,
                    fontSize: 24,
                    color: theme.success,
                    fontWeight: '700',
                  }}>
                  {currentQuestion.correctAnswer}
                </Text>
              </Text>
            )}
          </View>

          <Pressable
            onPress={() => advanceWithLogs(logs)}
            style={({ pressed }) => [
              styles.nextBtn,
              { backgroundColor: theme.primary },
              pressed && styles.pressed,
            ]}>
            <Text
              style={[
                styles.nextBtnText,
                { color: theme.primaryText, fontFamily: Fonts.sans },
              ]}>
              {questionIndex + 1 < questions.length
                ? 'Next →'
                : batchIndex + 1 < batchTotal
                  ? 'Next Ayah →'
                  : 'Complete Ayah →'}
            </Text>
          </Pressable>
        </View>
      )}

      {onFinishEarly && batchTotal > 1 && (
        <Pressable
          accessibilityRole="button"
          onPress={onFinishEarly}
          style={({ pressed }) => [styles.finishEarlyLink, pressed && styles.pressed]}>
          <Text
            style={[
              styles.finishEarlyText,
              { color: theme.textMuted, fontFamily: Fonts.sans },
            ]}>
            Finish &amp; View Summary
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  topRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  stepBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  voiceOkBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  voiceOkText: {
    fontSize: 12,
    fontWeight: '700',
  },
  mushafCard: {
    borderRadius: Radii.xl,
    borderWidth: 1.5,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  cardHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  surahTitle: {
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 28,
  },
  progressPill: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  progressPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  ayahBox: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.four,
  },
  mushafArabic: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  ayahEndMark: {
    fontSize: 20,
    fontWeight: '700',
  },
  instruction: {
    fontSize: 13.5,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  optionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  optionBtn: {
    width: '48%',
    minHeight: 82,
    borderRadius: 16,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  optionGlyph: {
    fontSize: 38,
    lineHeight: 58,
    textAlign: 'center',
  },
  feedbackBanner: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  feedbackTextCol: {
    flex: 1,
    minWidth: 190,
    gap: 4,
  },
  feedbackTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  feedbackCorrectLine: {
    fontSize: 14,
    fontWeight: '600',
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  nextBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: Radii.pill,
  },
  nextBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  finishEarlyLink: {
    alignSelf: 'center',
    paddingVertical: 6,
  },
  finishEarlyText: {
    fontSize: 13.5,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.8,
  },
  translationBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  translationText: {
    fontSize: 14,
    lineHeight: 22,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  translationNote: {
    fontSize: 11.5,
    lineHeight: 16,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  translationPlaceholder: {
    fontSize: 13,
    lineHeight: 19,
    fontStyle: 'italic',
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  completedAyahsBox: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    maxHeight: 220,
    overflow: 'hidden',
  },
  completedAyahsList: {
    paddingHorizontal: Spacing.three,
    paddingVertical: 10,
    gap: 10,
  },
  completedAyahRow: {
    gap: 6,
  },
  completedArabic: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  completedTranslationText: {
    fontSize: 12.5,
    lineHeight: 19,
    textAlign: 'left',
    writingDirection: 'ltr',
  },
});
