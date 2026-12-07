import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Fonts, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { MINI_AUDIT_QUESTIONS, UPCOMING_SURAH_PREVIEWS } from '@/data/landing-content';
import { useResponsiveWidth } from '@/hooks/use-responsive-width';
import { useTheme } from '@/hooks/use-theme';

export function MiniAuditSection() {
  const theme = useTheme();
  const router = useRouter();
  const width = useResponsiveWidth();
  const isWide = width >= 820;
  const isCompact = width < 480;

  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);

  const totalQuestions = MINI_AUDIT_QUESTIONS.length;
  const currentQuestion = MINI_AUDIT_QUESTIONS[questionIndex];
  const hasAnswered = selectedChoice !== null;
  const selectedChoiceObj = currentQuestion.choices.find((c) => c.value === selectedChoice);
  const isSelectedCorrect = Boolean(selectedChoiceObj?.isCorrect);

  const handleSelectChoice = (value: string, isCorrect: boolean) => {
    if (hasAnswered) return;
    setSelectedChoice(value);
    if (isCorrect) {
      setScore((prev) => prev + 1);
    }
  };

  const handleNext = () => {
    if (questionIndex + 1 < totalQuestions) {
      setQuestionIndex((prev) => prev + 1);
      setSelectedChoice(null);
    } else {
      setIsCompleted(true);
    }
  };

  const handleRetake = () => {
    setQuestionIndex(0);
    setSelectedChoice(null);
    setScore(0);
    setIsCompleted(false);
  };

  const getScoreMessage = () => {
    if (score === totalQuestions) {
      return 'Every tested letter in these familiar verses is locked in clearly. Keep verifying more daily surahs to protect your Salah.';
    }
    if (score >= 2) {
      return 'Strong foundation—and you spotted how easily one sound-alike letter can slip by in verses we recite every day.';
    }
    return 'This is exactly why verification helps: familiar verses memorized by ear often hide subtle letter swaps until we inspect them up close.';
  };

  return (
    <View style={styles.sectionWrapper}>
      <View style={styles.container}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
            INTERACTIVE VERIFICATION
          </Text>
          <Text
            style={[
              styles.title,
              {
                color: theme.text,
                fontFamily: Fonts.serif,
                fontSize: isWide ? 38 : 30,
                lineHeight: isWide ? 44 : 36,
              },
            ]}>
            Test your own memorization in 30 seconds.
          </Text>
          <Text
            style={[
              styles.subtitle,
              { color: theme.textSecondary, fontFamily: Fonts.sans },
            ]}>
            Try 3 quick questions from everyday prayer surahs—and see how Perfect Ayah catches
            look-alike and sound-alike letters.
          </Text>
        </View>

        <View
          style={[
            styles.quizCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.accent,
            },
          ]}>
          {isCompleted ? (
            <View style={styles.resultContainer}>
              <View style={[styles.resultScoreBadge, { backgroundColor: theme.primarySoft }]}>
                <Text
                  style={[
                    styles.resultScoreText,
                    { color: theme.primary, fontFamily: Fonts.sans },
                  ]}>
                  {score} / {totalQuestions} Letters Verified
                </Text>
              </View>

              <Text
                style={[
                  styles.resultHeadline,
                  { color: theme.text, fontFamily: Fonts.serif },
                ]}>
                {score === totalQuestions
                  ? 'Sharp ear and clear recall.'
                  : 'Small letter checks make a lasting difference.'}
              </Text>

              <Text
                style={[
                  styles.resultBody,
                  { color: theme.textSecondary, fontFamily: Fonts.sans },
                ]}>
                {getScoreMessage()}
              </Text>

              <View
                style={[
                  styles.surahPreviewBox,
                  {
                    backgroundColor: theme.surfaceTinted,
                    borderColor: theme.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.surahPreviewTitle,
                    { color: theme.accent, fontFamily: Fonts.sans },
                  ]}>
                  SURAHS IN THE FULL VERIFICATION ROADMAP
                </Text>
                <View style={styles.surahChips}>
                  {UPCOMING_SURAH_PREVIEWS.map((surah) => (
                    <View
                      key={surah}
                      style={[
                        styles.surahChip,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.borderStrong,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.surahChipText,
                          { color: theme.text, fontFamily: Fonts.sans },
                        ]}>
                        {surah}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              <View style={styles.resultActionsRow}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/verify')}
                  style={({ pressed }) => [
                    styles.primaryButton,
                    { backgroundColor: theme.primary },
                    pressed && styles.pressed,
                  ]}>
                  <Text
                    style={[
                      styles.primaryButtonText,
                      { color: theme.primaryText, fontFamily: Fonts.sans },
                    ]}>
                    Launch Full Verification →
                  </Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  onPress={handleRetake}
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    { borderColor: theme.borderStrong, backgroundColor: theme.surfaceTinted },
                    pressed && styles.pressed,
                  ]}>
                  <Text
                    style={[
                      styles.secondaryButtonText,
                      { color: theme.text, fontFamily: Fonts.sans },
                    ]}>
                    Retake 3-Ayah Preview
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View style={styles.quizBody}>
              <View style={styles.quizTopBar}>
                <View style={styles.progressGroup}>
                  <Text
                    style={[
                      styles.progressLabel,
                      { color: theme.textMuted, fontFamily: Fonts.sans },
                    ]}>
                    Question {questionIndex + 1} of {totalQuestions}
                  </Text>
                  <View style={styles.progressDots}>
                    {MINI_AUDIT_QUESTIONS.map((q, idx) => {
                      const isDone = idx < questionIndex || (idx === questionIndex && hasAnswered);
                      const isCurrent = idx === questionIndex;
                      return (
                        <View
                          key={q.id}
                          style={[
                            styles.progressDot,
                            {
                              backgroundColor: isDone
                                ? theme.primary
                                : isCurrent
                                  ? theme.accent
                                  : theme.borderStrong,
                              width: isCurrent ? 22 : 8,
                            },
                          ]}
                        />
                      );
                    })}
                  </View>
                </View>

                <View style={styles.badgesRow}>
                  <View style={[styles.metaPill, { backgroundColor: theme.primarySoft }]}>
                    <Text
                      style={[
                        styles.metaPillText,
                        { color: theme.primary, fontFamily: Fonts.sans },
                      ]}>
                      {currentQuestion.surahRef}
                    </Text>
                  </View>
                  <View style={[styles.metaPill, { backgroundColor: theme.accentSoft }]}>
                    <Text
                      style={[
                        styles.metaPillText,
                        { color: theme.accent, fontFamily: Fonts.arabic },
                      ]}>
                      {currentQuestion.familyLabel}
                    </Text>
                  </View>
                </View>
              </View>

              <Text
                style={[
                  styles.questionPrompt,
                  { color: theme.text, fontFamily: Fonts.sans },
                ]}>
                {currentQuestion.prompt}
              </Text>

              <View
                style={[
                  styles.versePromptBox,
                  {
                    backgroundColor: theme.surfaceTinted,
                    borderColor: theme.border,
                  },
                ]}>
                {hasAnswered ? (
                  <Text
                    style={[
                      styles.verseArabic,
                      {
                        color: theme.text,
                        fontFamily: Fonts.arabic,
                        fontSize: isCompact ? 28 : 34,
                        lineHeight: isCompact ? 54 : 64,
                      },
                    ]}>
                    {currentQuestion.revealedParts.before}
                    <Text
                      style={{
                        color: isSelectedCorrect ? theme.success : theme.error,
                        backgroundColor: isSelectedCorrect ? theme.successSoft : theme.errorSoft,
                        fontWeight: '700',
                      }}>
                      {currentQuestion.revealedParts.highlight}
                    </Text>
                    {currentQuestion.revealedParts.after}
                    <Text style={[styles.ayahEndMark, { color: theme.primary }]}>
                      {` ﴿${currentQuestion.ayahNumberArabic}﴾`}
                    </Text>
                  </Text>
                ) : (
                  <Text
                    style={[
                      styles.verseArabic,
                      {
                        color: theme.text,
                        fontFamily: Fonts.arabic,
                        fontSize: isCompact ? 28 : 34,
                        lineHeight: isCompact ? 54 : 64,
                      },
                    ]}>
                    {currentQuestion.blankParts.before}
                    <Text
                      style={[
                        styles.blankSlot,
                        {
                          color: theme.accent,
                          backgroundColor: theme.accentSoft,
                        },
                      ]}>
                      {' _ '}
                    </Text>
                    {currentQuestion.blankParts.after}
                    <Text style={[styles.ayahEndMark, { color: theme.primary }]}>
                      {` ﴿${currentQuestion.ayahNumberArabic}﴾`}
                    </Text>
                  </Text>
                )}

                {hasAnswered && (
                  <Text
                    style={[
                      styles.transliteration,
                      { color: theme.textSecondary, fontFamily: Fonts.serif },
                    ]}>
                    {currentQuestion.transliteration}
                  </Text>
                )}
              </View>

              <View style={styles.choicesGrid}>
                {currentQuestion.choices.map((choice) => {
                  const isPicked = selectedChoice === choice.value;
                  let cardBg: string = theme.background;
                  let cardBorder: string = theme.borderStrong;
                  let glyphColor: string = theme.text;

                  if (hasAnswered) {
                    if (choice.isCorrect && isPicked) {
                      cardBg = theme.successSoft;
                      cardBorder = theme.success;
                      glyphColor = theme.success;
                    } else if (isPicked && !choice.isCorrect) {
                      cardBg = theme.errorSoft;
                      cardBorder = theme.error;
                      glyphColor = theme.error;
                    } else if (choice.isCorrect) {
                      cardBg = theme.successSoft;
                      cardBorder = theme.success;
                      glyphColor = theme.success;
                    } else {
                      cardBg = theme.surfaceTinted;
                      cardBorder = theme.border;
                      glyphColor = theme.textMuted;
                    }
                  }

                  return (
                    <Pressable
                      key={choice.value}
                      disabled={hasAnswered}
                      accessibilityRole="button"
                      accessibilityLabel={`Choose ${choice.value}`}
                      onPress={() => handleSelectChoice(choice.value, choice.isCorrect)}
                      style={({ pressed }) => [
                        styles.choiceButton,
                        {
                          backgroundColor: cardBg,
                          borderColor: cardBorder,
                        },
                        pressed && !hasAnswered && styles.pressed,
                      ]}>
                      <Text
                        style={[
                          styles.choiceGlyph,
                          { color: glyphColor, fontFamily: Fonts.arabic },
                        ]}>
                        {choice.value}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {hasAnswered && (
                <View
                  style={[
                    styles.feedbackBox,
                    {
                      backgroundColor: isSelectedCorrect ? theme.successSoft : theme.errorSoft,
                      borderColor: isSelectedCorrect ? theme.success : theme.error,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.feedbackTitle,
                      {
                        color: isSelectedCorrect ? theme.success : theme.error,
                        fontFamily: Fonts.sans,
                      },
                    ]}>
                    {isSelectedCorrect
                      ? 'Verified — your ear caught the right letter.'
                      : 'Not quite — here is the letter in this verse.'}
                  </Text>

                  {!isSelectedCorrect && (
                    <Text
                      style={[
                        styles.feedbackCorrectLine,
                        { color: theme.text, fontFamily: Fonts.sans },
                      ]}>
                      Correct letter:{' '}
                      <Text
                        style={{
                          fontFamily: Fonts.arabic,
                          fontSize: 22,
                          color: theme.success,
                          fontWeight: '700',
                        }}>
                        {currentQuestion.correctDisplay}
                      </Text>
                    </Text>
                  )}

                  <Text
                    style={[
                      styles.feedbackExplanation,
                      { color: theme.text, fontFamily: Fonts.sans },
                    ]}>
                    {currentQuestion.explanation}
                  </Text>
                  <Text
                    style={[
                      styles.feedbackTip,
                      { color: theme.textSecondary, fontFamily: Fonts.sans },
                    ]}>
                    <Text style={{ fontWeight: '700', color: theme.text }}>Makhraj cue: </Text>
                    {currentQuestion.makhrajTip}
                  </Text>

                  <View style={styles.nextButtonWrap}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={handleNext}
                      style={({ pressed }) => [
                        styles.primaryButton,
                        { backgroundColor: theme.primary },
                        pressed && styles.pressed,
                      ]}>
                      <Text
                        style={[
                          styles.primaryButtonText,
                          { color: theme.primaryText, fontFamily: Fonts.sans },
                        ]}>
                        {questionIndex + 1 < totalQuestions ? 'Next Verse →' : 'See Verification Result'}
                      </Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionWrapper: {
    width: '100%',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.five,
  },
  container: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.four,
  },
  sectionHeader: {
    gap: 10,
    maxWidth: 700,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  title: {
    fontWeight: '600',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 16,
    lineHeight: 25,
  },
  quizCard: {
    borderRadius: Radii.xl,
    borderWidth: 1.5,
    padding: Spacing.four,
  },
  quizBody: {
    gap: Spacing.three,
  },
  quizTopBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  progressGroup: {
    gap: 6,
  },
  progressLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  progressDots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  progressDot: {
    height: 8,
    borderRadius: 99,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metaPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  metaPillText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  questionPrompt: {
    fontSize: 17,
    fontWeight: '600',
    lineHeight: 25,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  versePromptBox: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.four,
    gap: 10,
  },
  verseArabic: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  blankSlot: {
    fontWeight: '700',
  },
  ayahEndMark: {
    fontSize: 22,
    fontWeight: '700',
  },
  transliteration: {
    fontSize: 15,
    fontStyle: 'italic',
    textAlign: 'left',
    writingDirection: 'ltr',
  },
  choicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 12,
  },
  choiceButton: {
    width: '48%',
    minHeight: 80,
    borderRadius: 16,
    borderWidth: 1.5,
    paddingVertical: 10,
    paddingHorizontal: Spacing.three,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceGlyph: {
    fontSize: 38,
    lineHeight: 58,
    textAlign: 'center',
  },
  feedbackBox: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: 10,
  },
  feedbackTitle: {
    fontSize: 15,
    fontWeight: '700',
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  feedbackCorrectLine: {
    fontSize: 14.5,
    fontWeight: '600',
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  feedbackExplanation: {
    fontSize: 15,
    lineHeight: 23,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  feedbackTip: {
    fontSize: 14,
    lineHeight: 21,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  nextButtonWrap: {
    alignItems: 'flex-start',
    marginTop: 4,
  },
  primaryButton: {
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: Radii.pill,
  },
  primaryButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  resultActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
  },
  secondaryButton: {
    paddingHorizontal: 22,
    paddingVertical: 13,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  secondaryButtonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  resultContainer: {
    alignItems: 'center',
    paddingVertical: Spacing.three,
    gap: Spacing.three,
  },
  resultScoreBadge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: Radii.pill,
  },
  resultScoreText: {
    fontSize: 13,
    fontWeight: '700',
  },
  resultHeadline: {
    fontSize: 28,
    fontWeight: '600',
    textAlign: 'center',
    lineHeight: 34,
  },
  resultBody: {
    fontSize: 16,
    lineHeight: 25,
    textAlign: 'center',
    maxWidth: 600,
  },
  surahPreviewBox: {
    width: '100%',
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: Spacing.three,
    alignItems: 'center',
    gap: 12,
  },
  surahPreviewTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  surahChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  surahChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  surahChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.8,
  },
});
