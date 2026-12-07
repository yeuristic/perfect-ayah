import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import type { LandingSectionKey } from '@/components/landing/header';
import { Fonts, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { MISSION_CONCLUSION } from '@/data/landing-content';
import { useTheme } from '@/hooks/use-theme';

type ConclusionSectionProps = {
  onNavigate: (section: LandingSectionKey) => void;
};

export function ConclusionSection({ onNavigate }: ConclusionSectionProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const isWide = width >= 860;
  const isCompact = width < 480;

  return (
    <View style={styles.sectionWrapper}>
      <View style={styles.container}>
        <View
          style={[
            styles.manuscriptOuter,
            {
              backgroundColor: theme.surface,
              borderColor: theme.accent,
            },
          ]}>
          <View
            style={[
              styles.manuscriptInner,
              {
                borderColor: theme.border,
              },
            ]}>
            <View style={styles.headerBlock}>
              <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
                {MISSION_CONCLUSION.eyebrow}
              </Text>
              <Text
                style={[
                  styles.title,
                  {
                    color: theme.text,
                    fontFamily: Fonts.serif,
                    fontSize: isWide ? 36 : 28,
                    lineHeight: isWide ? 42 : 34,
                  },
                ]}>
                {MISSION_CONCLUSION.title}
              </Text>
            </View>

            <View
              style={[
                styles.ayahFrame,
                {
                  backgroundColor: theme.surfaceTinted,
                  borderColor: theme.border,
                },
              ]}>
              <Text
                style={[
                  styles.ayahArabic,
                  {
                    color: theme.primary,
                    fontFamily: Fonts.arabic,
                    fontSize: isCompact ? 26 : 32,
                    lineHeight: isCompact ? 52 : 62,
                  },
                ]}>
                {MISSION_CONCLUSION.ayahArabic}
              </Text>
              <Text
                style={[
                  styles.ayahTranslation,
                  { color: theme.text, fontFamily: Fonts.serif },
                ]}>
                {MISSION_CONCLUSION.ayahTranslation}
              </Text>
              <Text
                style={[
                  styles.ayahRef,
                  { color: theme.accent, fontFamily: Fonts.sans },
                ]}>
                {MISSION_CONCLUSION.ayahRef}
              </Text>
            </View>

            <View style={styles.paragraphsBlock}>
              {MISSION_CONCLUSION.paragraphs.map((paragraph, index) => (
                <Text
                  key={index}
                  style={[
                    styles.paragraph,
                    { color: theme.textSecondary, fontFamily: Fonts.sans },
                  ]}>
                  {paragraph}
                </Text>
              ))}
            </View>
          </View>
        </View>

        <View
          style={[
            styles.closingBanner,
            {
              backgroundColor: theme.primary,
              borderColor: theme.accent,
            },
          ]}>
          <View style={styles.closingCopy}>
            <Text
              style={[
                styles.closingEyebrow,
                { color: theme.accent, fontFamily: Fonts.sans },
              ]}>
              BUILT FOR DAILY SALAH
            </Text>
            <Text
              style={[
                styles.closingTitle,
                {
                  color: theme.primaryText,
                  fontFamily: Fonts.serif,
                  fontSize: isWide ? 32 : 26,
                  lineHeight: isWide ? 38 : 32,
                },
              ]}>
              Protect the clarity of every raka‘ah.
            </Text>
            <Text
              style={[
                styles.closingBody,
                { color: theme.primaryText, fontFamily: Fonts.sans },
              ]}>
              Check the letters in the surahs you already know by heart—before subtle mix-ups
              settle into lifelong habits.
            </Text>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => onNavigate('audit')}
            style={({ pressed }) => [
              styles.closingButton,
              {
                backgroundColor: theme.accent,
              },
              pressed && styles.pressed,
            ]}>
            <Text
              style={[
                styles.closingButtonText,
                { color: '#14110A', fontFamily: Fonts.sans },
              ]}>
              Try the 3-Ayah Verification ↑
            </Text>
          </Pressable>
        </View>

        <View style={[styles.footer, { borderTopColor: theme.border }]}>
          <Text style={[styles.footerBrand, { color: theme.text, fontFamily: Fonts.serif }]}>
            Perfect Ayah
          </Text>
          <Text
            style={[
              styles.footerNote,
              { color: theme.textMuted, fontFamily: Fonts.sans },
            ]}>
            Inspired at Masjid al-Haram · Built to help non-Arabic speaking Muslims verify their
            daily prayer recitation.
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionWrapper: {
    width: '100%',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.six,
  },
  container: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.five,
  },
  manuscriptOuter: {
    borderRadius: Radii.xl,
    borderWidth: 1.5,
    padding: 8,
  },
  manuscriptInner: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.four,
    gap: Spacing.four,
    alignItems: 'center',
  },
  headerBlock: {
    gap: 10,
    alignItems: 'center',
    maxWidth: 700,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.1,
    textAlign: 'center',
  },
  title: {
    fontWeight: '600',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  ayahFrame: {
    width: '100%',
    maxWidth: 760,
    borderRadius: Radii.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.four,
    alignItems: 'center',
    gap: 10,
  },
  ayahArabic: {
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  ayahTranslation: {
    fontSize: 17,
    lineHeight: 26,
    fontStyle: 'italic',
    textAlign: 'center',
  },
  ayahRef: {
    fontSize: 12.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  paragraphsBlock: {
    width: '100%',
    maxWidth: 740,
    gap: Spacing.three,
  },
  paragraph: {
    fontSize: 16,
    lineHeight: 27,
    textAlign: 'center',
  },
  closingBanner: {
    borderRadius: Radii.xl,
    borderWidth: 1.5,
    padding: Spacing.four,
    gap: Spacing.four,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  closingCopy: {
    flex: 1,
    minWidth: 260,
    gap: 8,
  },
  closingEyebrow: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1,
  },
  closingTitle: {
    fontWeight: '600',
  },
  closingBody: {
    fontSize: 15,
    lineHeight: 23,
    opacity: 0.9,
    maxWidth: 580,
  },
  closingButton: {
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: Radii.pill,
  },
  closingButtonText: {
    fontSize: 15,
    fontWeight: '700',
  },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.four,
    gap: 6,
  },
  footerBrand: {
    fontSize: 18,
    fontWeight: '600',
  },
  footerNote: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  pressed: {
    opacity: 0.82,
  },
});
