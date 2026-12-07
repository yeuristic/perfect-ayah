import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Fonts, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { CONFUSED_LETTER_FAMILIES, HARAKAH_RULE_HIGHLIGHTS } from '@/data/landing-content';
import { useResponsiveWidth } from '@/hooks/use-responsive-width';
import { useTheme } from '@/hooks/use-theme';

export function LetterFamiliesSection() {
  const theme = useTheme();
  const width = useResponsiveWidth();
  const isWide = width >= 860;
  const isTwoCol = width >= 760;
  const isCompact = width < 480;

  const [selectedId, setSelectedId] = useState(CONFUSED_LETTER_FAMILIES[0].id);

  const activeFamily =
    CONFUSED_LETTER_FAMILIES.find((item) => item.id === selectedId) ?? CONFUSED_LETTER_FAMILIES[0];

  return (
    <View style={styles.sectionWrapper}>
      <View style={styles.container}>
        <View style={styles.headerBlock}>
          <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
            COMMONLY CONFUSED LETTERS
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
            Where non-Arabic ears merge distinct letters.
          </Text>
          <Text
            style={[
              styles.subtitle,
              {
                color: theme.textSecondary,
                fontFamily: Fonts.sans,
              },
            ]}>
            Select a letter family below to compare articulation points (makhraj) and see how
            vowel marks (harakat) can hide letter mix-ups inside verses you recite in prayer.
          </Text>
        </View>

        <View style={styles.tabRow}>
          {CONFUSED_LETTER_FAMILIES.map((family) => {
            const isSelected = family.id === activeFamily.id;
            return (
              <Pressable
                key={family.id}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                onPress={() => setSelectedId(family.id)}
                style={({ pressed }) => [
                  styles.tabPill,
                  {
                    backgroundColor: isSelected ? theme.primary : theme.surface,
                    borderColor: isSelected ? theme.primary : theme.borderStrong,
                  },
                  pressed && styles.pressed,
                ]}>
                <Text
                  style={[
                    styles.tabPillArabic,
                    {
                      color: isSelected ? theme.primaryText : theme.text,
                      fontFamily: Fonts.arabic,
                    },
                  ]}>
                  {family.shortTab}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View
          style={[
            styles.showcaseCard,
            {
              backgroundColor: theme.surface,
              borderColor: theme.border,
            },
          ]}>
          <View style={[styles.cardGrid, isWide && styles.cardGridWide]}>
            <View style={[styles.leftColumn, isWide && styles.leftColumnWide]}>
              <View style={styles.badgesRow}>
                <View style={[styles.familyBadge, { backgroundColor: theme.accentSoft }]}>
                  <Text
                    style={[
                      styles.familyBadgeText,
                      { color: theme.accent, fontFamily: Fonts.sans },
                    ]}>
                    {activeFamily.badge}
                  </Text>
                </View>

                <View style={[styles.familyBadge, { backgroundColor: theme.primarySoft }]}>
                  <Text
                    style={[
                      styles.familyBadgeText,
                      { color: theme.primary, fontFamily: Fonts.sans },
                    ]}>
                    {activeFamily.harakahScope}
                  </Text>
                </View>
              </View>

              <Text
                style={[
                  styles.familyTitle,
                  { color: theme.text, fontFamily: Fonts.serif },
                ]}>
                {activeFamily.title}
              </Text>

              <Text
                style={[
                  styles.familySummary,
                  { color: theme.textSecondary, fontFamily: Fonts.sans },
                ]}>
                {activeFamily.summary}
              </Text>

              <View style={styles.cuesList}>
                {activeFamily.letters.map((cue) => (
                  <View
                    key={cue.name}
                    style={[
                      styles.cueRow,
                      {
                        backgroundColor: theme.surfaceTinted,
                        borderColor: theme.border,
                      },
                    ]}>
                    <View
                      style={[
                        styles.glyphTile,
                        {
                          backgroundColor: theme.surface,
                          borderColor: theme.borderStrong,
                        },
                      ]}>
                      <Text
                        style={[
                          styles.glyphText,
                          { color: theme.primary, fontFamily: Fonts.arabic },
                        ]}>
                        {cue.letter}
                      </Text>
                    </View>
                    <View style={styles.cueBody}>
                      <Text
                        style={[
                          styles.cueName,
                          { color: theme.text, fontFamily: Fonts.sans },
                        ]}>
                        {cue.name}
                      </Text>
                      <Text
                        style={[
                          styles.cueMakhraj,
                          { color: theme.textSecondary, fontFamily: Fonts.sans },
                        ]}>
                        {cue.makhraj}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            <View style={[styles.rightColumn, isWide && styles.rightColumnWide]}>
              <View
                style={[
                  styles.versePanel,
                  {
                    backgroundColor: theme.primarySoft,
                    borderColor: theme.primary,
                  },
                ]}>
                <Text
                  style={[
                    styles.versePanelEyebrow,
                    { color: theme.primary, fontFamily: Fonts.sans },
                  ]}>
                  IN FAMILIAR SALAH · {activeFamily.exampleSurah.toUpperCase()}
                </Text>

                <Text
                  style={[
                    styles.verseArabic,
                    {
                      color: theme.text,
                      fontFamily: Fonts.arabic,
                      fontSize: isCompact ? 26 : 32,
                      lineHeight: isCompact ? 50 : 60,
                    },
                  ]}>
                  {activeFamily.arabicBefore}
                  <Text style={{ color: theme.primary, fontWeight: '700' }}>
                    {activeFamily.highlightedWord}
                  </Text>
                  {activeFamily.arabicAfter}
                </Text>

                <Text
                  style={[
                    styles.verseTransliteration,
                    { color: theme.textSecondary, fontFamily: Fonts.serif },
                  ]}>
                  {activeFamily.transliteration}
                </Text>

                <View
                  style={[
                    styles.meaningCard,
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.meaningLabel,
                      { color: theme.accent, fontFamily: Fonts.sans },
                    ]}>
                    WHY THE LETTER MATTERS
                  </Text>
                  <Text
                    style={[
                      styles.meaningText,
                      { color: theme.text, fontFamily: Fonts.sans },
                    ]}>
                    {activeFamily.meaningNote}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        <View
          style={[
            styles.harakahCard,
            {
              backgroundColor: theme.surfaceTinted,
              borderColor: theme.border,
            },
          ]}>
          <View style={styles.harakahHeader}>
            <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
              HARAKAH-AWARE VERIFICATION
            </Text>
            <Text
              style={[
                styles.harakahTitle,
                { color: theme.text, fontFamily: Fonts.serif },
              ]}>
              Why Harakah Changes Everything
            </Text>
            <Text
              style={[
                styles.harakahLead,
                { color: theme.textSecondary, fontFamily: Fonts.sans },
              ]}>
              Non-Arabic speakers often recognize emphatic versus light letters on Fathah (such as{' '}
              <Text style={{ fontFamily: Fonts.arabic, color: theme.text, fontSize: 18 }}>
                صَ
              </Text>{' '}
              vs{' '}
              <Text style={{ fontFamily: Fonts.arabic, color: theme.text, fontSize: 18 }}>
                ثَ / سَ / شَ
              </Text>
              ), yet lose the distinction on Kasrah, Dammah, or Sukun—so Perfect Ayah adapts
              distractors by harakah rather than treating every letter identically.
            </Text>
          </View>

          <View style={[styles.harakahGrid, isTwoCol && styles.harakahGridTwoCol]}>
            {HARAKAH_RULE_HIGHLIGHTS.map((rule) => (
              <View
                key={rule.letters}
                style={[
                  styles.harakahTile,
                  isTwoCol && styles.harakahTileTwoCol,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                ]}>
                <View style={styles.harakahTileTop}>
                  <Text
                    style={[
                      styles.harakahLetters,
                      { color: theme.primary, fontFamily: Fonts.arabic },
                    ]}>
                    {rule.letters}
                  </Text>
                  <View style={[styles.harakahPill, { backgroundColor: theme.accentSoft }]}>
                    <Text
                      style={[
                        styles.harakahPillText,
                        { color: theme.accent, fontFamily: Fonts.sans },
                      ]}>
                      {rule.harakah}
                    </Text>
                  </View>
                </View>
                <Text
                  style={[
                    styles.harakahNote,
                    { color: theme.textSecondary, fontFamily: Fonts.sans },
                  ]}>
                  {rule.note}
                </Text>
              </View>
            ))}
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
  headerBlock: {
    gap: 10,
    maxWidth: 720,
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
  tabRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tabPill: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  tabPillArabic: {
    fontSize: 18,
    lineHeight: 28,
    fontWeight: '600',
  },
  showcaseCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.four,
  },
  cardGrid: {
    gap: Spacing.four,
  },
  cardGridWide: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.five,
  },
  leftColumn: {
    gap: Spacing.three,
  },
  leftColumnWide: {
    flex: 1.15,
  },
  rightColumn: {
    width: '100%',
  },
  rightColumnWide: {
    flex: 0.85,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  familyBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  familyBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  familyTitle: {
    fontSize: 28,
    fontWeight: '600',
    lineHeight: 34,
  },
  familySummary: {
    fontSize: 15.5,
    lineHeight: 24,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  cuesList: {
    gap: 10,
  },
  cueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
  },
  glyphTile: {
    width: 48,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyphText: {
    fontSize: 26,
    lineHeight: 38,
    textAlign: 'center',
  },
  cueBody: {
    flex: 1,
    gap: 2,
  },
  cueName: {
    fontSize: 15,
    fontWeight: '700',
  },
  cueMakhraj: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  versePanel: {
    flex: 1,
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.four,
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  versePanelEyebrow: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  verseArabic: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  verseTransliteration: {
    fontSize: 15,
    fontStyle: 'italic',
  },
  meaningCard: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: Spacing.three,
    gap: 6,
  },
  meaningLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  meaningText: {
    fontSize: 14.5,
    lineHeight: 22,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  harakahCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  harakahHeader: {
    gap: 8,
    maxWidth: 780,
  },
  harakahTitle: {
    fontSize: 26,
    fontWeight: '600',
    lineHeight: 32,
  },
  harakahLead: {
    fontSize: 15.5,
    lineHeight: 24,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  harakahGrid: {
    gap: 12,
  },
  harakahGridTwoCol: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  harakahTile: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: Spacing.three,
    gap: 8,
  },
  harakahTileTwoCol: {
    width: '48.8%',
  },
  harakahTileTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  harakahLetters: {
    fontSize: 21,
    lineHeight: 32,
    fontWeight: '700',
  },
  harakahPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  harakahPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  harakahNote: {
    fontSize: 14,
    lineHeight: 21,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  pressed: {
    opacity: 0.8,
  },
});
