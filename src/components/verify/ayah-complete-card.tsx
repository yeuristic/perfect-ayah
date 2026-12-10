import { Ionicons } from '@expo/vector-icons';
import { Fragment } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AyahLetterLogEntry } from '@/components/verify/letter-quiz-step';
import { Fonts, getUthmaniFontFamily, Radii, Spacing } from '@/constants/theme';
import { toArabicIndicNumber } from '@/data/surah-catalog';
import { useResponsiveWidth } from '@/hooks/use-responsive-width';
import { useTheme } from '@/hooks/use-theme';
import { getArabicFontMultiplier, type ArabicFontScale } from '@/utils/app-settings';
import type { QuranTextSource } from '@/utils/quran-text';

export type VerifiedAyahRecord = {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  ayahText: string;
  textSource?: QuranTextSource;
  voiceVerified: boolean;
  voiceMistakeCount?: number;
  letterVerificationSkipped?: boolean;
  logs: AyahLetterLogEntry[];
};

type AyahCompleteCardProps = {
  record: VerifiedAyahRecord;
  totalAyahsVerified: number;
  isRandomMode: boolean;
  hasNextInSurah: boolean;
  arabicFontScale?: ArabicFontScale;
  onContinue: () => void;
  onFinishSession: () => void;
};

export function renderReviewedAyahText(
  ayahText: string,
  logs: AyahLetterLogEntry[],
  primaryColor: string,
  errorColor: string
) {
  if (logs.length === 0) return ayahText;

  const sorted = [...logs].sort(
    (a, b) => a.question.charIndexInAyah - b.question.charIndexInAyah
  );
  const segments: React.ReactNode[] = [];
  let cursor = 0;

  for (const entry of sorted) {
    const q = entry.question;
    if (q.charIndexInAyah > cursor) {
      segments.push(ayahText.substring(cursor, q.charIndexInAyah));
    }
    segments.push(
      <Text
        key={q.id}
        style={{
          color: entry.isCorrect ? primaryColor : errorColor,
          textDecorationLine: entry.isCorrect ? 'none' : 'underline',
          fontWeight: '700',
        }}>
        {q.correctAnswer}
      </Text>
    );
    cursor = q.charIndexInAyah + q.questionChar.length;
  }

  if (cursor < ayahText.length) {
    segments.push(ayahText.substring(cursor));
  }

  return segments.map((seg, i) => <Fragment key={i}>{seg}</Fragment>);
}

export function AyahCompleteCard({
  record,
  totalAyahsVerified,
  isRandomMode,
  hasNextInSurah,
  arabicFontScale = 'standard',
  onContinue,
  onFinishSession,
}: AyahCompleteCardProps) {
  const theme = useTheme();
  const width = useResponsiveWidth();
  const isCompact = width < 480;
  const fontMultiplier = getArabicFontMultiplier(arabicFontScale);

  const totalLetters = record.logs.length;
  const correctLetters = record.logs.filter((l) => l.isCorrect).length;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.card,
          { backgroundColor: theme.surface, borderColor: theme.accent },
        ]}>
        <View style={styles.headerRow}>
          <View style={[styles.doneBadge, { backgroundColor: theme.successSoft }]}>
            <Ionicons name="checkmark-circle" size={16} color={theme.success} />
            <Text style={[styles.doneBadgeText, { color: theme.success, fontFamily: Fonts.sans }]}>
              Ayah Verified
            </Text>
          </View>

          <Text style={[styles.sessionCounter, { color: theme.textMuted, fontFamily: Fonts.sans }]}>
            Session: {totalAyahsVerified} {totalAyahsVerified === 1 ? 'ayah' : 'ayahs'}
          </Text>
        </View>

        <Text style={[styles.title, { color: theme.text, fontFamily: Fonts.serif }]}>
          Surah {record.surahName} · Ayah {record.ayahNumber}
        </Text>

        <View
          style={[
            styles.ayahBox,
            { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
          ]}>
          <Text
            style={[
              styles.ayahArabic,
              {
                color: theme.text,
                fontFamily: getUthmaniFontFamily(record.textSource),
                fontSize: Math.round((isCompact ? 24 : 28) * fontMultiplier),
                lineHeight: Math.round((isCompact ? 48 : 56) * fontMultiplier),
              },
            ]}>
            {renderReviewedAyahText(record.ayahText, record.logs, theme.primary, theme.error)}
            <Text style={{ color: theme.primary, fontSize: 20 }}>
              {` ﴿${toArabicIndicNumber(record.ayahNumber)}﴾`}
            </Text>
          </Text>
        </View>

        <Text style={[styles.scoreLine, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
          {totalLetters > 0
            ? `Letter check: ${correctLetters} / ${totalLetters} accurate${
                record.voiceVerified
                  ? ' · Voice recitation passed'
                  : record.voiceMistakeCount && record.voiceMistakeCount > 0
                    ? ' · Voice mismatch noted'
                    : ''
              }`
            : record.letterVerificationSkipped
              ? record.voiceVerified
                ? 'Voice recitation verified · Letter verification skipped.'
                : 'Voice mismatch noted · Letter verification skipped.'
              : 'Voice recitation verified — no ambiguous letter pairs in this short ayah.'}
        </Text>

        <View style={styles.actionsColumn}>
          {(isRandomMode || hasNextInSurah) && (
            <Pressable
              onPress={onContinue}
              style={({ pressed }) => [
                styles.primaryBtn,
                { backgroundColor: theme.primary },
                pressed && styles.pressed,
              ]}>
              <Text
                style={[
                  styles.primaryBtnText,
                  { color: theme.primaryText, fontFamily: Fonts.sans },
                ]}>
                {isRandomMode ? 'Next Random Ayah →' : 'Continue to Next Ayah →'}
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={onFinishSession}
            style={({ pressed }) => [
              styles.secondaryBtn,
              { borderColor: theme.borderStrong, backgroundColor: theme.surfaceTinted },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.secondaryBtnText, { color: theme.text, fontFamily: Fonts.sans }]}>
              Finish Session
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1.5,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  doneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  doneBadgeText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  sessionCounter: {
    fontSize: 13,
    fontWeight: '600',
  },
  title: {
    fontSize: 26,
    fontWeight: '600',
    lineHeight: 32,
  },
  ayahBox: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.four,
  },
  ayahArabic: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  scoreLine: {
    fontSize: 14.5,
    lineHeight: 22,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  actionsColumn: {
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    paddingVertical: 15,
    paddingHorizontal: 20,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  secondaryBtn: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.8,
  },
});
