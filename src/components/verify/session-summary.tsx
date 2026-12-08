import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import {
  renderReviewedAyahText,
  type VerifiedAyahRecord,
} from '@/components/verify/ayah-complete-card';
import { Fonts, Radii, Spacing } from '@/constants/theme';
import { toArabicIndicNumber } from '@/data/surah-catalog';
import { useTheme } from '@/hooks/use-theme';
import { getArabicFontMultiplier, type ArabicFontScale } from '@/utils/app-settings';

type SessionSummaryProps = {
  records: VerifiedAyahRecord[];
  arabicFontScale?: ArabicFontScale;
  continueLabel?: string;
  onContinue?: () => void;
  onStartNewSession: () => void;
  onGoHome: () => void;
};

export function SessionSummary({
  records,
  arabicFontScale = 'standard',
  continueLabel,
  onContinue,
  onStartNewSession,
  onGoHome,
}: SessionSummaryProps) {
  const theme = useTheme();
  const fontMultiplier = getArabicFontMultiplier(arabicFontScale);

  const totalAyahs = records.length;
  const totalLetters = records.reduce((sum, r) => sum + r.logs.length, 0);
  const correctLetters = records.reduce(
    (sum, r) => sum + r.logs.filter((l) => l.isCorrect).length,
    0
  );
  const accuracy = totalLetters > 0 ? Math.round((correctLetters / totalLetters) * 100) : 100;

  return (
    <View style={styles.container}>
      <View
        style={[
          styles.heroCard,
          { backgroundColor: theme.surface, borderColor: theme.accent },
        ]}>
        <View style={[styles.iconCircle, { backgroundColor: theme.primarySoft }]}>
          <Ionicons name="checkmark-done" size={28} color={theme.primary} />
        </View>

        <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
          VERIFICATION SESSION COMPLETE
        </Text>
        <Text style={[styles.title, { color: theme.text, fontFamily: Fonts.serif }]}>
          {totalAyahs} {totalAyahs === 1 ? 'Ayah' : 'Ayahs'} Verified
        </Text>

        <View style={styles.statsRow}>
          <View
            style={[
              styles.statTile,
              { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
            ]}>
            <Text style={[styles.statValue, { color: theme.primary, fontFamily: Fonts.serif }]}>
              {accuracy}%
            </Text>
            <Text style={[styles.statLabel, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
              Letter Accuracy
            </Text>
          </View>

          <View
            style={[
              styles.statTile,
              { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
            ]}>
            <Text style={[styles.statValue, { color: theme.primary, fontFamily: Fonts.serif }]}>
              {correctLetters} / {totalLetters}
            </Text>
            <Text style={[styles.statLabel, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
              Letters Checked
            </Text>
          </View>
        </View>

        <View style={styles.actionsRow}>
          {continueLabel && onContinue ? (
            <>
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
                  {continueLabel}
                </Text>
              </Pressable>

              <Pressable
                onPress={onStartNewSession}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  { borderColor: theme.borderStrong, backgroundColor: theme.surfaceTinted },
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.secondaryBtnText, { color: theme.text, fontFamily: Fonts.sans }]}>
                  New Verification Session
                </Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              onPress={onStartNewSession}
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
                New Verification Session
              </Text>
            </Pressable>
          )}

          <Pressable
            onPress={onGoHome}
            style={({ pressed }) => [
              styles.secondaryBtn,
              { borderColor: theme.borderStrong, backgroundColor: theme.surfaceTinted },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.secondaryBtnText, { color: theme.text, fontFamily: Fonts.sans }]}>
              Back to Home
            </Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.reviewList}>
        <Text style={[styles.reviewHeading, { color: theme.text, fontFamily: Fonts.serif }]}>
          Ayah Review
        </Text>
        {records.map((rec, idx) => {
          const missedCount = rec.logs.filter((l) => !l.isCorrect).length;
          return (
            <View
              key={`${rec.surahNumber}-${rec.ayahNumber}-${idx}`}
              style={[
                styles.reviewCard,
                { backgroundColor: theme.surface, borderColor: theme.border },
              ]}>
              <View style={styles.reviewHeader}>
                <Text style={[styles.reviewRef, { color: theme.primary, fontFamily: Fonts.sans }]}>
                  {rec.surahName} · Ayah {rec.ayahNumber}
                </Text>
                <View style={styles.reviewBadgesRow}>
                  {Boolean(rec.voiceMistakeCount && rec.voiceMistakeCount > 0) && (
                    <View
                      style={[
                        styles.reviewBadge,
                        { backgroundColor: theme.accentSoft },
                      ]}>
                      <Text
                        style={[
                          styles.reviewBadgeText,
                          { color: theme.accent, fontFamily: Fonts.sans },
                        ]}>
                        Voice mismatch
                      </Text>
                    </View>
                  )}
                  <View
                    style={[
                      styles.reviewBadge,
                      {
                        backgroundColor: missedCount === 0 ? theme.successSoft : theme.errorSoft,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.reviewBadgeText,
                        {
                          color: missedCount === 0 ? theme.success : theme.error,
                          fontFamily: Fonts.sans,
                        },
                      ]}>
                      {missedCount === 0 ? 'Perfect' : `${missedCount} to review`}
                    </Text>
                  </View>
                </View>
              </View>

              <Text
                style={[
                  styles.reviewArabic,
                  {
                    color: theme.text,
                    fontFamily: Fonts.uthmani,
                    fontSize: Math.round(24 * fontMultiplier),
                    lineHeight: Math.round(46 * fontMultiplier),
                  },
                ]}>
                {renderReviewedAyahText(rec.ayahText, rec.logs, theme.primary, theme.error)}
                <Text style={{ color: theme.primary, fontSize: 18 }}>
                  {` ﴿${toArabicIndicNumber(rec.ayahNumber)}﴾`}
                </Text>
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.four,
  },
  heroCard: {
    borderRadius: Radii.xl,
    borderWidth: 1.5,
    padding: Spacing.four,
    alignItems: 'center',
    gap: Spacing.three,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    fontSize: 30,
    fontWeight: '600',
    lineHeight: 36,
    textAlign: 'center',
  },
  statsRow: {
    width: '100%',
    flexDirection: 'row',
    gap: 12,
  },
  statTile: {
    flex: 1,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 4,
  },
  statValue: {
    fontSize: 26,
    fontWeight: '600',
  },
  statLabel: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  actionsRow: {
    width: '100%',
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: Radii.pill,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    paddingVertical: 13,
    paddingHorizontal: 20,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  reviewList: {
    gap: 12,
  },
  reviewHeading: {
    fontSize: 22,
    fontWeight: '600',
  },
  reviewCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: 10,
  },
  reviewHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  reviewBadgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  reviewRef: {
    fontSize: 14,
    fontWeight: '700',
  },
  reviewBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  reviewBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  reviewArabic: {
    fontSize: 24,
    lineHeight: 46,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  pressed: {
    opacity: 0.8,
  },
});
