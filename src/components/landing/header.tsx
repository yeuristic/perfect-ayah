import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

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
  const [showInstallModal, setShowInstallModal] = useState(false);

  const handleOpenAppPress = () => {
    if (!isWide && canInstall) {
      setShowInstallModal(true);
      return;
    }
    router.push('/verify');
  };

  const handleConfirmInstall = () => {
    setShowInstallModal(false);
    void promptInstall();
  };

  const handleOpenAppInstead = () => {
    setShowInstallModal(false);
    router.push('/verify');
  };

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

          {isWide && canInstall && (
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
            onPress={handleOpenAppPress}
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
              Open App
            </Text>
          </Pressable>
        </View>
      </View>

      <Modal
        visible={showInstallModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowInstallModal(false)}>
        <View style={styles.modalOverlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close install dialog"
            onPress={() => setShowInstallModal(false)}
            style={styles.modalBackdrop}
          />
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderStrong,
              },
            ]}>
            <View style={styles.modalHeader}>
              <View style={[styles.modalIconBadge, { backgroundColor: theme.primarySoft }]}>
                <Ionicons name="download-outline" size={20} color={theme.primary} />
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close dialog"
                onPress={() => setShowInstallModal(false)}
                style={({ pressed }) => [styles.modalCloseBtn, pressed && styles.pressed]}>
                <Ionicons name="close" size={20} color={theme.textMuted} />
              </Pressable>
            </View>

            <Text style={[styles.modalTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
              Install Perfect Ayah?
            </Text>
            <Text
              style={[
                styles.modalDescription,
                { color: theme.textSecondary, fontFamily: Fonts.sans },
              ]}>
              Add Perfect Ayah to your home screen for quicker access and a full-screen experience—or
              continue directly in your browser.
            </Text>

            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                onPress={handleConfirmInstall}
                style={({ pressed }) => [
                  styles.modalPrimaryBtn,
                  { backgroundColor: theme.primary },
                  pressed && styles.pressed,
                ]}>
                <Text
                  style={[
                    styles.modalPrimaryBtnText,
                    { color: theme.primaryText, fontFamily: Fonts.sans },
                  ]}>
                  Install App
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={handleOpenAppInstead}
                style={({ pressed }) => [
                  styles.modalSecondaryBtn,
                  {
                    backgroundColor: theme.surfaceTinted,
                    borderColor: theme.borderStrong,
                  },
                  pressed && styles.pressed,
                ]}>
                <Text
                  style={[
                    styles.modalSecondaryBtnText,
                    { color: theme.text, fontFamily: Fonts.sans },
                  ]}>
                  Open App
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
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
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.three,
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '600',
  },
  modalDescription: {
    fontSize: 14.5,
    lineHeight: 22,
  },
  modalActions: {
    gap: 10,
    marginTop: 4,
  },
  modalPrimaryBtn: {
    borderRadius: Radii.pill,
    paddingVertical: 13,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  modalPrimaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  modalSecondaryBtn: {
    borderRadius: Radii.pill,
    borderWidth: 1,
    paddingVertical: 13,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  modalSecondaryBtnText: {
    fontSize: 15,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.78,
  },
});
