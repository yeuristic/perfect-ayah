import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { LandingSectionKey } from '@/components/landing/header';
import { Fonts, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { HERO_FEATURE_VERSE } from '@/data/landing-content';
import { useResponsiveWidth } from '@/hooks/use-responsive-width';
import { useTheme } from '@/hooks/use-theme';

type HeroSectionProps = {
  onNavigate: (section: LandingSectionKey) => void;
};

export function HeroSection({ onNavigate }: HeroSectionProps) {
  const theme = useTheme();
  const router = useRouter();
  const width = useResponsiveWidth();
  const isWide = width >= 860;
  const isCompact = width < 480;

  return (
    <View style={styles.sectionWrapper}>
      <View style={[styles.container, isWide && styles.containerWide]}>
        <View style={[styles.copyColumn, isWide && styles.copyColumnWide]}>
          <View
            style={[
              styles.eyebrowPill,
              {
                backgroundColor: theme.accentSoft,
                borderColor: theme.borderStrong,
              },
            ]}>
            <View style={[styles.eyebrowDot, { backgroundColor: theme.accent }]} />
            <Text
              style={[
                styles.eyebrowText,
                {
                  color: theme.accent,
                  fontFamily: Fonts.sans,
                },
              ]}>
              FOR NON-ARABIC SPEAKING MUSLIMS · AJAM
            </Text>
          </View>

          <Text
            style={[
              styles.headline,
              {
                color: theme.text,
                fontFamily: Fonts.serif,
                fontSize: isWide ? 52 : isCompact ? 34 : 42,
                lineHeight: isWide ? 58 : isCompact ? 40 : 48,
              },
            ]}>
            One letter changes the meaning of an ayah.
          </Text>

          <Text
            style={[
              styles.subtitle,
              {
                color: theme.textSecondary,
                fontFamily: Fonts.sans,
              },
            ]}>
            Perfect Ayah verifies the Quran surahs you already memorized for daily Salah—helping you
            catch subtle mix-ups between sound-alike letters like{' '}
            <Text style={{ fontFamily: Fonts.arabic, color: theme.text, fontSize: 20 }}>
              {'\u2067ض / ظ\u2069'}
            </Text>
            ,{' '}
            <Text style={{ fontFamily: Fonts.arabic, color: theme.text, fontSize: 20 }}>
              {'\u2067ث / س / ش / ص\u2069'}
            </Text>
            , and{' '}
            <Text style={{ fontFamily: Fonts.arabic, color: theme.text, fontSize: 20 }}>
              {'\u2067ء / ع\u2069'}
            </Text>
            .
          </Text>

          <View style={styles.ctaRow}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/verify')}
              style={({ pressed }) => [
                styles.primaryCta,
                { backgroundColor: theme.primary },
                pressed && styles.pressed,
              ]}>
              <Text
                style={[
                  styles.primaryCtaText,
                  { color: theme.primaryText, fontFamily: Fonts.sans },
                ]}>
                Start Verification
              </Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              onPress={() => onNavigate('audit')}
              style={({ pressed }) => [
                styles.secondaryCta,
                {
                  borderColor: theme.borderStrong,
                  backgroundColor: theme.surface,
                },
                pressed && styles.pressed,
              ]}>
              <Text
                style={[
                  styles.secondaryCtaText,
                  { color: theme.text, fontFamily: Fonts.sans },
                ]}>
                Try 3-Ayah Preview
              </Text>
            </Pressable>
          </View>

          <View style={styles.trustRow}>
            <Text style={[styles.trustText, { color: theme.textMuted, fontFamily: Fonts.sans }]}>
              Zero Arabic fluency required · Built for daily Salah surahs
            </Text>
          </View>
        </View>

        <View style={[styles.showcaseColumn, isWide && styles.showcaseColumnWide]}>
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
                styles.mushafInnerBorder,
                {
                  borderColor: theme.border,
                },
              ]}>
              <View style={styles.mushafHeader}>
                <Text
                  style={[
                    styles.surahLabel,
                    { color: theme.accent, fontFamily: Fonts.sans },
                  ]}>
                  {HERO_FEATURE_VERSE.surahLabel}
                </Text>
                <View style={[styles.focusBadge, { backgroundColor: theme.primarySoft }]}>
                  <Text
                    style={[
                      styles.focusBadgeText,
                      { color: theme.primary, fontFamily: Fonts.sans },
                    ]}>
                    Daily Prayer Verification
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.arabicFrame,
                  {
                    backgroundColor: theme.surfaceTinted,
                    borderColor: theme.border,
                  },
                ]}>
                <Text
                  style={[
                    styles.arabicVerse,
                    {
                      color: theme.text,
                      fontFamily: Fonts.arabic,
                      fontSize: isCompact ? 26 : 30,
                      lineHeight: isCompact ? 50 : 58,
                    },
                  ]}>
                  {HERO_FEATURE_VERSE.arabicBefore}
                  <Text style={{ color: theme.primary, fontWeight: '700' }}>
                    {HERO_FEATURE_VERSE.highlightedWord}
                  </Text>
                </Text>
                <Text
                  style={[
                    styles.transliteration,
                    { color: theme.textSecondary, fontFamily: Fonts.serif },
                  ]}>
                  {HERO_FEATURE_VERSE.transliteration}
                </Text>
              </View>

              <View style={styles.pairGrid}>
                {HERO_FEATURE_VERSE.pairComparison.map((item) => (
                  <View
                    key={item.name}
                    style={[
                      styles.pairTile,
                      {
                        backgroundColor: item.isTarget ? theme.primarySoft : theme.background,
                        borderColor: item.isTarget ? theme.primary : theme.border,
                      },
                    ]}>
                    <View style={styles.pairTileHeader}>
                      <Text
                        style={[
                          styles.pairGlyph,
                          {
                            color: item.isTarget ? theme.primary : theme.text,
                            fontFamily: Fonts.arabic,
                          },
                        ]}>
                        {item.letter}
                      </Text>
                      <View style={styles.pairMeta}>
                        <Text
                          style={[
                            styles.pairName,
                            { color: theme.text, fontFamily: Fonts.sans },
                          ]}>
                          {item.name}
                        </Text>
                        <Text
                          style={[
                            styles.pairTag,
                            {
                              color: item.isTarget ? theme.primary : theme.textMuted,
                              fontFamily: Fonts.sans,
                            },
                          ]}>
                          {item.isTarget ? 'Intended Letter' : 'Common Mix-up'}
                        </Text>
                      </View>
                    </View>
                    <Text
                      style={[
                        styles.pairCue,
                        { color: theme.textSecondary, fontFamily: Fonts.sans },
                      ]}>
                      {item.cue}
                    </Text>
                  </View>
                ))}
              </View>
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
    paddingTop: Spacing.five,
    paddingBottom: Spacing.five,
  },
  container: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.five,
  },
  containerWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.five,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
  },
  copyColumn: {
    gap: Spacing.three,
  },
  copyColumnWide: {
    flex: 1.08,
  },
  showcaseColumn: {
    width: '100%',
  },
  showcaseColumnWide: {
    flex: 0.92,
  },
  eyebrowPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  eyebrowDot: {
    width: 6,
    height: 6,
    borderRadius: 99,
  },
  eyebrowText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  headline: {
    fontWeight: '600',
    letterSpacing: -0.8,
  },
  subtitle: {
    fontSize: 17,
    lineHeight: 27,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  ctaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 4,
  },
  primaryCta: {
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: Radii.pill,
  },
  primaryCtaText: {
    fontSize: 15,
    fontWeight: '600',
  },
  secondaryCta: {
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  secondaryCtaText: {
    fontSize: 15,
    fontWeight: '600',
  },
  trustRow: {
    marginTop: 2,
  },
  trustText: {
    fontSize: 13,
    fontWeight: '500',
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
  mushafInnerBorder: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  mushafHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  surahLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.1,
  },
  focusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  focusBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  arabicFrame: {
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.four,
    gap: 10,
  },
  arabicVerse: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  transliteration: {
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'left',
  },
  pairGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  pairTile: {
    flex: 1,
    minWidth: 165,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
    gap: 8,
  },
  pairTileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  pairGlyph: {
    fontSize: 30,
    lineHeight: 44,
    width: 34,
    textAlign: 'center',
  },
  pairMeta: {
    flex: 1,
  },
  pairName: {
    fontSize: 15,
    fontWeight: '700',
  },
  pairTag: {
    fontSize: 11,
    fontWeight: '600',
  },
  pairCue: {
    fontSize: 12.5,
    lineHeight: 18,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  pressed: {
    opacity: 0.8,
  },
});
