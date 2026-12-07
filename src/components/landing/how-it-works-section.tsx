import { StyleSheet, Text, View } from 'react-native';

import { Fonts, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { HOW_IT_WORKS_STEPS } from '@/data/landing-content';
import { useResponsiveWidth } from '@/hooks/use-responsive-width';
import { useTheme } from '@/hooks/use-theme';

export function HowItWorksSection() {
  const theme = useTheme();
  const width = useResponsiveWidth();
  const isWide = width >= 860;

  return (
    <View style={styles.sectionWrapper}>
      <View style={styles.container}>
        <View style={styles.headerBlock}>
          <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
            HOW PERFECT AYAH WORKS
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
            Verify what you already memorized — don&apos;t start from zero.
          </Text>
        </View>

        <View style={[styles.stepsGrid, isWide && styles.stepsGridWide]}>
          {HOW_IT_WORKS_STEPS.map((step) => (
            <View
              key={step.number}
              style={[
                styles.stepCard,
                isWide && styles.stepCardWide,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}>
              <Text
                style={[
                  styles.stepNumber,
                  { color: theme.accent, fontFamily: Fonts.serif },
                ]}>
                {step.number}
              </Text>
              <Text
                style={[
                  styles.stepTitle,
                  { color: theme.text, fontFamily: Fonts.serif },
                ]}>
                {step.title}
              </Text>
              <Text
                style={[
                  styles.stepDescription,
                  { color: theme.textSecondary, fontFamily: Fonts.sans },
                ]}>
                {step.description}
              </Text>
              <View style={[styles.highlightPill, { backgroundColor: theme.primarySoft }]}>
                <Text
                  style={[
                    styles.highlightText,
                    { color: theme.primary, fontFamily: Fonts.sans },
                  ]}>
                  {step.highlight}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionWrapper: {
    width: '100%',
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.five,
    paddingBottom: Spacing.four,
  },
  container: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.four,
  },
  headerBlock: {
    gap: 10,
    maxWidth: 740,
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
  stepsGrid: {
    gap: Spacing.three,
  },
  stepsGridWide: {
    flexDirection: 'row',
  },
  stepCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.four,
    gap: 12,
    justifyContent: 'space-between',
  },
  stepCardWide: {
    flex: 1,
  },
  stepNumber: {
    fontSize: 32,
    fontWeight: '600',
    lineHeight: 36,
  },
  stepTitle: {
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 28,
  },
  stepDescription: {
    fontSize: 15,
    lineHeight: 23,
    flex: 1,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  highlightPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  highlightText: {
    fontSize: 12,
    fontWeight: '700',
    writingDirection: 'ltr',
    textAlign: 'left',
  },
});
