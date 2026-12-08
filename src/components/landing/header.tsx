import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Fonts, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { usePwaInstall } from '@/hooks/use-pwa-install';
import { useResponsiveWidth } from '@/hooks/use-responsive-width';
import { useTheme } from '@/hooks/use-theme';

export type LandingSectionKey = 'story' | 'letters' | 'audit' | 'howItWorks';

type HeaderProps = {
  onNavigate: (section: LandingSectionKey) => void;
};

export function Header({ onNavigate }: HeaderProps) {
  const theme = useTheme();
  const router = useRouter();
  const { canInstall, promptInstall } = usePwaInstall();
  const width = useResponsiveWidth();
  const isWide = width >= 820;

  return (
    <View
      style={[
        styles.wrapper,
        {
          borderBottomColor: theme.border,
          backgroundColor: theme.background,
        },
      ]}>
      <View style={styles.inner}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Perfect Ayah home"
          onPress={() => onNavigate('story')}
          style={({ pressed }) => [styles.brandGroup, pressed && styles.pressed]}>
          <View
            style={[
              styles.monogram,
              {
                backgroundColor: theme.primary,
                borderColor: theme.accent,
              },
            ]}>
            <Text
              style={[
                styles.monogramGlyph,
                {
                  color: theme.primaryText,
                  fontFamily: Fonts.arabic,
                },
              ]}>
              ض
            </Text>
          </View>
          <View>
            <Text
              style={[
                styles.wordmark,
                {
                  color: theme.text,
                  fontFamily: Fonts.serif,
                },
              ]}>
              Perfect Ayah
            </Text>
            {isWide && (
              <Text
                style={[
                  styles.tagline,
                  {
                    color: theme.textMuted,
                    fontFamily: Fonts.sans,
                  },
                ]}>
                Quranic Letter Verification for Ajam
              </Text>
            )}
          </View>
        </Pressable>

        <View style={styles.navActions}>
          {isWide && (
            <View style={styles.navLinks}>
              <Pressable
                onPress={() => onNavigate('story')}
                style={({ pressed }) => [styles.navLink, pressed && styles.pressed]}>
                <Text style={[styles.navLinkText, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
                  The Story
                </Text>
              </Pressable>
              <Pressable
                onPress={() => onNavigate('letters')}
                style={({ pressed }) => [styles.navLink, pressed && styles.pressed]}>
                <Text style={[styles.navLinkText, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
                  Confused Letters
                </Text>
              </Pressable>
              <Pressable
                onPress={() => onNavigate('howItWorks')}
                style={({ pressed }) => [styles.navLink, pressed && styles.pressed]}>
                <Text style={[styles.navLinkText, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
                  How It Works
                </Text>
              </Pressable>
            </View>
          )}

          {canInstall && (
            <Pressable
              accessibilityRole="button"
              onPress={() => void promptInstall()}
              style={({ pressed }) => [
                styles.installPill,
                { borderColor: theme.borderStrong, backgroundColor: theme.surface },
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.installPillText, { color: theme.primary, fontFamily: Fonts.sans }]}>
                Install App
              </Text>
            </Pressable>
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open settings"
            onPress={() => router.push('/settings')}
            style={({ pressed }) => [
              styles.settingsBtn,
              { borderColor: theme.borderStrong, backgroundColor: theme.surface },
              pressed && styles.pressed,
            ]}>
            <Ionicons name="settings-outline" size={18} color={theme.text} />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/verify')}
            style={({ pressed }) => [
              styles.ctaButton,
              {
                backgroundColor: theme.primary,
              },
              pressed && styles.pressed,
            ]}>
            <Text
              style={[
                styles.ctaButtonText,
                {
                  color: theme.primaryText,
                  fontFamily: Fonts.sans,
                },
              ]}>
              {isWide ? 'Open App' : 'Verify Now'}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.three,
  },
  brandGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  monogram: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monogramGlyph: {
    fontSize: 22,
    lineHeight: 32,
    textAlign: 'center',
  },
  wordmark: {
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  tagline: {
    fontSize: 12,
    marginTop: 1,
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  settingsBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.four,
  },
  navLink: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  navLinkText: {
    fontSize: 14,
    fontWeight: '500',
  },
  ctaButton: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: Radii.pill,
  },
  ctaButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  installPill: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  installPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.78,
  },
});
