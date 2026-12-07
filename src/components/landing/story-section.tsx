import { StyleSheet, Text, View } from 'react-native';

import { Fonts, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { STORY_CHAPTER } from '@/data/landing-content';
import { useResponsiveWidth } from '@/hooks/use-responsive-width';
import { useTheme } from '@/hooks/use-theme';

export function StorySection() {
  const theme = useTheme();
  const width = useResponsiveWidth();
  const isWide = width >= 820;

  return (
    <View style={styles.sectionWrapper}>
      <View style={styles.container}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
            {STORY_CHAPTER.eyebrow}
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
            {STORY_CHAPTER.title}
          </Text>
        </View>

        <View
          style={[
            styles.manuscriptCard,
            {
              backgroundColor: theme.surfaceTinted,
              borderColor: theme.border,
              borderLeftColor: theme.accent,
            },
          ]}>
          <View style={styles.paragraphs}>
            {STORY_CHAPTER.paragraphs.map((paragraph, index) => (
              <Text
                key={index}
                style={[
                  styles.paragraphText,
                  {
                    color: theme.text,
                    fontFamily: Fonts.sans,
                  },
                ]}>
                {paragraph}
              </Text>
            ))}
          </View>

          <View
            style={[
              styles.quoteBox,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderStrong,
              },
            ]}>
            <Text
              style={[
                styles.quoteText,
                {
                  color: theme.primary,
                  fontFamily: Fonts.serif,
                },
              ]}>
              {STORY_CHAPTER.quote}
            </Text>
          </View>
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
  manuscriptCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    borderLeftWidth: 4,
    padding: Spacing.four,
    gap: Spacing.four,
  },
  paragraphs: {
    gap: Spacing.three,
  },
  paragraphText: {
    fontSize: 16,
    lineHeight: 27,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  quoteBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  quoteText: {
    fontSize: 19,
    lineHeight: 28,
    fontStyle: 'italic',
    fontWeight: '500',
  },
});
