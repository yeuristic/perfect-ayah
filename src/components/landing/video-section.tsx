import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ExternalLink } from '@/components/external-link';
import { YouTubeEmbed } from '@/components/landing/youtube-embed';
import { Fonts, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { LANDING_VIDEO } from '@/data/landing-content';
import { useResponsiveWidth } from '@/hooks/use-responsive-width';
import { useTheme } from '@/hooks/use-theme';

/**
 * Renders the Mushaf-framed story and walkthrough YouTube video section on the landing page.
 */
export function VideoSection() {
  const theme = useTheme();
  const width = useResponsiveWidth();
  const isWide = width >= 820;
  const isCompact = width < 480;

  return (
    <View style={styles.sectionWrapper}>
      <View style={styles.container}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
            {LANDING_VIDEO.eyebrow}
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
            {LANDING_VIDEO.title}
          </Text>
          <Text
            style={[
              styles.subtitle,
              {
                color: theme.textSecondary,
                fontFamily: Fonts.sans,
              },
            ]}>
            {LANDING_VIDEO.subtitle}
          </Text>
        </View>

        <View
          style={[
            styles.mushafCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.accent,
            },
          ]}>
          <View
            style={[
              styles.mushafInner,
              {
                backgroundColor: theme.surfaceTinted,
                borderColor: theme.border,
                padding: isCompact ? Spacing.two : Spacing.three,
              },
            ]}>
            <YouTubeEmbed videoId={LANDING_VIDEO.youtubeId} title={LANDING_VIDEO.title} />

            <View style={styles.footerRow}>
              <View style={styles.captionGroup}>
                <Ionicons name="play-circle-outline" size={18} color={theme.accent} />
                <Text
                  style={[
                    styles.captionText,
                    { color: theme.textSecondary, fontFamily: Fonts.sans },
                  ]}>
                  {LANDING_VIDEO.caption}
                </Text>
              </View>

              <ExternalLink href={LANDING_VIDEO.youtubeUrl} asChild>
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={LANDING_VIDEO.watchOnYoutubeLabel}
                  style={({ pressed }) => [
                    styles.youtubeButton,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.borderStrong,
                    },
                    pressed && styles.pressed,
                  ]}>
                  <Ionicons name="logo-youtube" size={16} color={theme.primary} />
                  <Text
                    style={[
                      styles.youtubeButtonText,
                      { color: theme.primary, fontFamily: Fonts.sans },
                    ]}>
                    {LANDING_VIDEO.watchOnYoutubeLabel}
                  </Text>
                  <Ionicons name="open-outline" size={14} color={theme.primary} />
                </Pressable>
              </ExternalLink>
            </View>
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
  subtitle: {
    fontSize: 16,
    lineHeight: 25,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  mushafCard: {
    borderRadius: Radii.xl,
    borderWidth: 1.5,
    padding: 8,
    shadowColor: '#0F4C3A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.06,
    shadowRadius: 24,
    elevation: 3,
  },
  mushafInner: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    gap: Spacing.three,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    paddingHorizontal: 4,
  },
  captionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  captionText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  youtubeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  youtubeButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.8,
  },
});
