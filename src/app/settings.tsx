import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MemorizedSurahPicker } from '@/components/verify/memorized-surah-picker';
import { Fonts, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { useSettings } from '@/contexts/settings-context';
import { QARI_CATALOG, type QariId } from '@/data/reciters';
import { useRecitationPlayer } from '@/hooks/use-recitation-player';
import { useTheme } from '@/hooks/use-theme';
import { tilawaEngine } from '@/services/tilawa/tilawaEngine';
import type { TilawaModelTier } from '@/services/tilawa/types';
import {
  clearWebOfflineCache,
  getArabicFontMultiplier,
  type ArabicFontScale,
  type DefaultVerifyMode,
  type ThemePreference,
} from '@/utils/app-settings';

const APPEARANCE_OPTIONS: Array<{ value: ThemePreference; label: string }> = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

const SCRIPT_SIZE_OPTIONS: Array<{ value: ArabicFontScale; label: string }> = [
  { value: 'compact', label: 'Compact' },
  { value: 'standard', label: 'Standard' },
  { value: 'large', label: 'Large' },
];

const DEFAULT_MODE_OPTIONS: Array<{ value: DefaultVerifyMode; label: string }> = [
  { value: 'specific', label: 'Choose Surah & Ayah' },
  { value: 'random', label: 'Random (Memorized)' },
];

const TILAWA_TIER_OPTIONS: Array<{
  value: TilawaModelTier;
  title: string;
  badge?: string;
  description: string;
}> = [
  {
    value: 'lite',
    title: 'Lite (~25 MB)',
    badge: 'Recommended',
    description: 'Fast one-time download, cached offline in your browser for quick daily checks.',
  },
  {
    value: 'full',
    title: 'Full (~68 MB)',
    description: 'Higher accuracy for longer or complex verses; larger one-time offline download.',
  },
];

export default function SettingsScreen() {
  const theme = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { settings, isLoaded, memorizedSurahs, updateSettings, resetSettings, saveMemorizedSurahsList } =
    useSettings();
  const recitationPlayer = useRecitationPlayer();

  const [previewingQari, setPreviewingQari] = useState<QariId | null>(null);
  const [isEditingMemorized, setIsEditingMemorized] = useState(false);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [downloadedTiers, setDownloadedTiers] = useState<TilawaModelTier[]>([]);

  useEffect(() => {
    if (!tilawaEngine.isSupported) return;
    let cancelled = false;
    void tilawaEngine
      .getDownloadedTiers()
      .then((tiers) => {
        if (!cancelled) {
          setDownloadedTiers(tiers);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const fontMultiplier = getArabicFontMultiplier(settings.arabicFontScale);
  const previewFontSize = Math.round(25 * fontMultiplier);
  const previewLineHeight = Math.round(48 * fontMultiplier);

  const handleBack = () => {
    recitationPlayer.stop();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/verify');
    }
  };

  const handleTogglePreviewQari = (qariId: QariId) => {
    const isActiveRow =
      previewingQari === qariId &&
      (recitationPlayer.status === 'loading' || recitationPlayer.status === 'playing');

    if (isActiveRow) {
      recitationPlayer.stop();
      setPreviewingQari(null);
      return;
    }

    setPreviewingQari(qariId);
    void recitationPlayer.playAyahs(1, [1], qariId);
  };

  const handleClearCache = async () => {
    setCacheNotice(null);
    try {
      const cleared = await clearWebOfflineCache();
      setCacheNotice(
        cleared > 0
          ? 'Cleared cached text and recitation JSON bundles. Tilawa AI model weights were preserved.'
          : 'No offline text or recitation cache buckets to clear. Tilawa AI model weights remain intact.'
      );
    } catch {
      setCacheNotice('Unable to clear browser cache in this environment.');
    }
  };

  const handleConfirmReset = async () => {
    recitationPlayer.stop();
    setPreviewingQari(null);
    await resetSettings();
    setConfirmingReset(false);
    setResetNotice('Settings restored to defaults.');
  };

  return (
    <View
      style={[
        styles.root,
        {
          backgroundColor: theme.background,
          paddingTop: insets.top,
        },
      ]}>
      <Head>
        <title>Settings — Perfect Ayah</title>
      </Head>

      <View
        style={[
          styles.header,
          { backgroundColor: theme.background, borderBottomColor: theme.border },
        ]}>
        <View style={styles.headerInner}>
          <Pressable
            accessibilityRole="button"
            onPress={handleBack}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}>
            <Ionicons name="arrow-back" size={18} color={theme.text} />
            <Text style={[styles.backText, { color: theme.text, fontFamily: Fonts.sans }]}>
              Back
            </Text>
          </Pressable>

          <Text style={[styles.headerTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
            Settings
          </Text>

          <View style={[styles.savedPill, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.savedPillText, { color: theme.primary, fontFamily: Fonts.sans }]}>
              Saved locally
            </Text>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + Spacing.five },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.contentWrap}>
          {!isLoaded ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={theme.primary} />
            </View>
          ) : (
            <>
              {/* Section 1: Default Qari */}
              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
                    RECITATION AUDIO
                  </Text>
                  <Text style={[styles.sectionTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
                    Default Qari (Previous Ayah Cue)
                  </Text>
                  <Text
                    style={[
                      styles.sectionDesc,
                      { color: theme.textSecondary, fontFamily: Fonts.sans },
                    ]}>
                    Choose your preferred reciter for previous-ayah audio cues. Tap Preview to hear
                    Al-Fatihah Ayah 1.
                  </Text>
                </View>

                <View style={styles.qariList}>
                  {QARI_CATALOG.map((qari) => {
                    const selected = settings.defaultQari === qari.id;
                    const isThisPreview = previewingQari === qari.id;
                    const isThisLoading = isThisPreview && recitationPlayer.status === 'loading';
                    const isThisPlaying = isThisPreview && recitationPlayer.status === 'playing';

                    return (
                      <View
                        key={qari.id}
                        style={[
                          styles.qariRow,
                          {
                            backgroundColor: selected ? theme.primarySoft : theme.surfaceTinted,
                            borderColor: selected ? theme.primary : theme.border,
                          },
                        ]}>
                        <Pressable
                          accessibilityRole="radio"
                          accessibilityState={{ selected }}
                          onPress={() => {
                            setResetNotice(null);
                            void updateSettings({ defaultQari: qari.id });
                          }}
                          style={({ pressed }) => [styles.qariSelectArea, pressed && styles.pressed]}>
                          <Ionicons
                            name={selected ? 'radio-button-on' : 'radio-button-off'}
                            size={20}
                            color={selected ? theme.primary : theme.textMuted}
                          />
                          <View style={styles.qariInfoCol}>
                            <View style={styles.qariNameRow}>
                              <Text
                                style={[
                                  styles.qariName,
                                  { color: theme.text, fontFamily: Fonts.sans },
                                ]}>
                                {qari.name}
                              </Text>
                              <View
                                style={[
                                  styles.styleBadge,
                                  {
                                    backgroundColor: selected ? theme.surface : theme.accentSoft,
                                  },
                                ]}>
                                <Text
                                  style={[
                                    styles.styleBadgeText,
                                    {
                                      color: selected ? theme.primary : theme.accent,
                                      fontFamily: Fonts.sans,
                                    },
                                  ]}>
                                  {qari.style}
                                </Text>
                              </View>
                            </View>
                            <Text
                              style={[
                                styles.qariDesc,
                                { color: theme.textSecondary, fontFamily: Fonts.sans },
                              ]}>
                              {qari.description}
                            </Text>
                          </View>
                        </Pressable>

                        <Pressable
                          disabled={!recitationPlayer.isSupported}
                          accessibilityRole="button"
                          accessibilityLabel={`Preview ${qari.name}`}
                          onPress={() => handleTogglePreviewQari(qari.id)}
                          style={({ pressed }) => [
                            styles.previewBtn,
                            {
                              backgroundColor: isThisPlaying ? theme.primary : theme.surface,
                              borderColor: isThisPlaying ? theme.primary : theme.borderStrong,
                              opacity: recitationPlayer.isSupported ? 1 : 0.5,
                            },
                            pressed && recitationPlayer.isSupported && styles.pressed,
                          ]}>
                          {isThisLoading ? (
                            <ActivityIndicator size="small" color={theme.primary} />
                          ) : (
                            <Ionicons
                              name={isThisPlaying ? 'stop' : 'play'}
                              size={13}
                              color={isThisPlaying ? theme.primaryText : theme.primary}
                            />
                          )}
                          <Text
                            style={[
                              styles.previewBtnText,
                              {
                                color: isThisPlaying ? theme.primaryText : theme.primary,
                                fontFamily: Fonts.sans,
                              },
                            ]}>
                            {isThisLoading ? 'Loading' : isThisPlaying ? 'Stop' : 'Preview'}
                          </Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>

                {recitationPlayer.errorMessage && (
                  <Text
                    style={[styles.inlineError, { color: theme.error, fontFamily: Fonts.sans }]}>
                    {recitationPlayer.errorMessage}
                  </Text>
                )}
              </View>

              {/* Section 2: Offline Voice Model (Tilawa AI) */}
              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
                    OFFLINE VOICE AI
                  </Text>
                  <Text style={[styles.sectionTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
                    Tilawa Recognition Model
                  </Text>
                  <Text
                    style={[
                      styles.sectionDesc,
                      { color: theme.textSecondary, fontFamily: Fonts.sans },
                    ]}>
                    Runs 100% on your device via WebAssembly. Downloaded once and cached offline.
                  </Text>
                </View>

                <View style={styles.tierCardsCol}>
                  {TILAWA_TIER_OPTIONS.map((opt) => {
                    const active = settings.tilawaTier === opt.value;
                    const isDownloaded = downloadedTiers.includes(opt.value);
                    return (
                      <Pressable
                        key={opt.value}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: active }}
                        onPress={() => {
                          setResetNotice(null);
                          void updateSettings({ tilawaTier: opt.value });
                        }}
                        style={({ pressed }) => [
                          styles.tierOptionCard,
                          {
                            backgroundColor: active ? theme.primarySoft : theme.surfaceTinted,
                            borderColor: active ? theme.primary : theme.border,
                          },
                          pressed && styles.pressed,
                        ]}>
                        <Ionicons
                          name={active ? 'radio-button-on' : 'radio-button-off'}
                          size={20}
                          color={active ? theme.primary : theme.textMuted}
                        />
                        <View style={styles.tierOptionTextCol}>
                          <View style={styles.tierTitleRow}>
                            <Text
                              style={[
                                styles.tierTitle,
                                { color: theme.text, fontFamily: Fonts.sans },
                              ]}>
                              {opt.title}
                            </Text>
                            {opt.badge && (
                              <View
                                style={[
                                  styles.recommendedBadge,
                                  { backgroundColor: theme.accentSoft },
                                ]}>
                                <Text
                                  style={[
                                    styles.recommendedBadgeText,
                                    { color: theme.accent, fontFamily: Fonts.sans },
                                  ]}>
                                  {opt.badge}
                                </Text>
                              </View>
                            )}
                            {isDownloaded && (
                              <View
                                style={[
                                  styles.recommendedBadge,
                                  { backgroundColor: theme.successSoft },
                                ]}>
                                <Text
                                  style={[
                                    styles.recommendedBadgeText,
                                    { color: theme.success, fontFamily: Fonts.sans },
                                  ]}>
                                  Downloaded
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text
                            style={[
                              styles.tierDesc,
                              { color: theme.textSecondary, fontFamily: Fonts.sans },
                            ]}>
                            {opt.description}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              {/* Section 3: Verification Preferences */}
              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
                    FLOW &amp; STRICTNESS
                  </Text>
                  <Text style={[styles.sectionTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
                    Verification Preferences
                  </Text>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: theme.text, fontFamily: Fonts.sans }]}>
                    Default Verification Mode
                  </Text>
                  <View
                    style={[
                      styles.segmentedBar,
                      { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
                    ]}>
                    {DEFAULT_MODE_OPTIONS.map((opt) => {
                      const active = settings.defaultVerifyMode === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          onPress={() => {
                            setResetNotice(null);
                            void updateSettings({ defaultVerifyMode: opt.value });
                          }}
                          style={({ pressed }) => [
                            styles.segmentedTab,
                            active && {
                              backgroundColor: theme.surface,
                              borderColor: theme.borderStrong,
                              borderWidth: 1,
                            },
                            pressed && styles.pressed,
                          ]}>
                          <Text
                            style={[
                              styles.segmentedTabText,
                              {
                                color: active ? theme.primary : theme.textSecondary,
                                fontFamily: Fonts.sans,
                              },
                            ]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={[styles.divider, { backgroundColor: theme.border }]} />

                <View style={styles.switchRow}>
                  <View style={styles.switchTextCol}>
                    <Text
                      style={[styles.switchTitle, { color: theme.text, fontFamily: Fonts.sans }]}>
                      Show Previous Ayah Cue Automatically
                    </Text>
                    <Text
                      style={[
                        styles.switchDesc,
                        { color: theme.textSecondary, fontFamily: Fonts.sans },
                      ]}>
                      Turn off to hide the previous ayah behind a tap-to-reveal button during Step 1
                      for a stricter pure-memory test.
                    </Text>
                  </View>
                  <Switch
                    value={settings.showPreviousAyahCue}
                    onValueChange={(value) => {
                      setResetNotice(null);
                      void updateSettings({ showPreviousAyahCue: value });
                    }}
                    trackColor={{ false: theme.borderStrong, true: theme.primary }}
                    thumbColor={theme.surface}
                  />
                </View>

                <View style={[styles.divider, { backgroundColor: theme.border }]} />

                <View style={styles.switchRow}>
                  <View style={styles.switchTextCol}>
                    <Text
                      style={[styles.switchTitle, { color: theme.text, fontFamily: Fonts.sans }]}>
                      Auto-Advance Correct Letters
                    </Text>
                    <Text
                      style={[
                        styles.switchDesc,
                        { color: theme.textSecondary, fontFamily: Fonts.sans },
                      ]}>
                      When enabled, Step 2 moves to the next blank shortly after a correct tap. Turn
                      off to advance manually with Next.
                    </Text>
                  </View>
                  <Switch
                    value={settings.autoAdvanceLetterQuiz}
                    onValueChange={(value) => {
                      setResetNotice(null);
                      void updateSettings({ autoAdvanceLetterQuiz: value });
                    }}
                    trackColor={{ false: theme.borderStrong, true: theme.primary }}
                    thumbColor={theme.surface}
                  />
                </View>

                <View style={[styles.divider, { backgroundColor: theme.border }]} />

                <View style={styles.switchRow}>
                  <View style={styles.switchTextCol}>
                    <Text
                      style={[styles.switchTitle, { color: theme.text, fontFamily: Fonts.sans }]}>
                      Skip Letter Verification
                    </Text>
                    <Text
                      style={[
                        styles.switchDesc,
                        { color: theme.textSecondary, fontFamily: Fonts.sans },
                      ]}>
                      When enabled, verification finishes right after Voice Recitation without
                      opening Step 2 (Letter Verification).
                    </Text>
                  </View>
                  <Switch
                    value={settings.skipLetterVerification}
                    onValueChange={(value) => {
                      setResetNotice(null);
                      void updateSettings({ skipLetterVerification: value });
                    }}
                    trackColor={{ false: theme.borderStrong, true: theme.primary }}
                    thumbColor={theme.surface}
                  />
                </View>
              </View>

              {/* Section 4: Appearance & Arabic Script */}
              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
                    DISPLAY
                  </Text>
                  <Text style={[styles.sectionTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
                    Appearance &amp; Arabic Script
                  </Text>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: theme.text, fontFamily: Fonts.sans }]}>
                    Appearance
                  </Text>
                  <View
                    style={[
                      styles.segmentedBar,
                      { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
                    ]}>
                    {APPEARANCE_OPTIONS.map((opt) => {
                      const active = settings.themePreference === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          onPress={() => {
                            setResetNotice(null);
                            void updateSettings({ themePreference: opt.value });
                          }}
                          style={({ pressed }) => [
                            styles.segmentedTab,
                            active && {
                              backgroundColor: theme.surface,
                              borderColor: theme.borderStrong,
                              borderWidth: 1,
                            },
                            pressed && styles.pressed,
                          ]}>
                          <Text
                            style={[
                              styles.segmentedTabText,
                              {
                                color: active ? theme.primary : theme.textSecondary,
                                fontFamily: Fonts.sans,
                              },
                            ]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={[styles.fieldLabel, { color: theme.text, fontFamily: Fonts.sans }]}>
                    Arabic Script Size
                  </Text>
                  <View
                    style={[
                      styles.segmentedBar,
                      { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
                    ]}>
                    {SCRIPT_SIZE_OPTIONS.map((opt) => {
                      const active = settings.arabicFontScale === opt.value;
                      return (
                        <Pressable
                          key={opt.value}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          onPress={() => {
                            setResetNotice(null);
                            void updateSettings({ arabicFontScale: opt.value });
                          }}
                          style={({ pressed }) => [
                            styles.segmentedTab,
                            active && {
                              backgroundColor: theme.surface,
                              borderColor: theme.borderStrong,
                              borderWidth: 1,
                            },
                            pressed && styles.pressed,
                          ]}>
                          <Text
                            style={[
                              styles.segmentedTabText,
                              {
                                color: active ? theme.primary : theme.textSecondary,
                                fontFamily: Fonts.sans,
                              },
                            ]}>
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View
                  style={[
                    styles.arabicPreviewBox,
                    { backgroundColor: theme.surfaceTinted, borderColor: theme.borderStrong },
                  ]}>
                  <Text
                    style={[
                      styles.arabicPreviewText,
                      {
                        color: theme.text,
                        fontFamily: Fonts.uthmani,
                        fontSize: previewFontSize,
                        lineHeight: previewLineHeight,
                      },
                    ]}>
                    غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ
                    <Text style={{ color: theme.primary }}>{' ﴿٧﴾'}</Text>
                  </Text>
                </View>
              </View>

              {/* Section 5: Memorized Surahs & Local Data */}
              <View
                style={[
                  styles.sectionCard,
                  { backgroundColor: theme.surface, borderColor: theme.border },
                ]}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
                    STORAGE &amp; CACHE
                  </Text>
                  <Text style={[styles.sectionTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
                    Memorized Surahs &amp; Local Data
                  </Text>
                </View>

                <View
                  style={[
                    styles.memorizedSummaryRow,
                    { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
                  ]}>
                  <View style={styles.memorizedSummaryText}>
                    <Text
                      style={[styles.switchTitle, { color: theme.text, fontFamily: Fonts.sans }]}>
                      {memorizedSurahs && memorizedSurahs.length > 0
                        ? `${memorizedSurahs.length} memorized ${memorizedSurahs.length === 1 ? 'surah' : 'surahs'} saved`
                        : 'Not configured yet'}
                    </Text>
                    <Text
                      style={[
                        styles.switchDesc,
                        { color: theme.textSecondary, fontFamily: Fonts.sans },
                      ]}>
                      Used by Random Verification mode and stored locally on this device.
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => setIsEditingMemorized((prev) => !prev)}
                    style={({ pressed }) => [
                      styles.smallActionBtn,
                      { backgroundColor: theme.surface, borderColor: theme.borderStrong },
                      pressed && styles.pressed,
                    ]}>
                    <Ionicons
                      name={isEditingMemorized ? 'chevron-up' : 'create-outline'}
                      size={15}
                      color={theme.primary}
                    />
                    <Text
                      style={[
                        styles.smallActionBtnText,
                        { color: theme.primary, fontFamily: Fonts.sans },
                      ]}>
                      {isEditingMemorized ? 'Close' : 'Edit Surahs'}
                    </Text>
                  </Pressable>
                </View>

                {isEditingMemorized && (
                  <View
                    style={[
                      styles.inlinePickerWrap,
                      { borderColor: theme.borderStrong, backgroundColor: theme.background },
                    ]}>
                    <MemorizedSurahPicker
                      initialSelection={memorizedSurahs ?? [1, 112, 113, 114]}
                      submitLabel="Save Memorized Surahs"
                      onCancel={() => setIsEditingMemorized(false)}
                      onSave={async (numbers) => {
                        await saveMemorizedSurahsList(numbers);
                        setIsEditingMemorized(false);
                      }}
                    />
                  </View>
                )}

                {Platform.OS === 'web' && (
                  <View style={styles.dataActionBlock}>
                    <Pressable
                      onPress={() => void handleClearCache()}
                      style={({ pressed }) => [
                        styles.secondaryFullBtn,
                        { backgroundColor: theme.surfaceTinted, borderColor: theme.borderStrong },
                        pressed && styles.pressed,
                      ]}>
                      <Ionicons name="trash-outline" size={16} color={theme.text} />
                      <Text
                        style={[
                          styles.secondaryFullBtnText,
                          { color: theme.text, fontFamily: Fonts.sans },
                        ]}>
                        Clear Offline Text &amp; Recitation Cache
                      </Text>
                    </Pressable>
                    {cacheNotice && (
                      <Text
                        style={[
                          styles.noticeText,
                          { color: theme.textSecondary, fontFamily: Fonts.sans },
                        ]}>
                        {cacheNotice}
                      </Text>
                    )}
                  </View>
                )}

                <View style={styles.dataActionBlock}>
                  {!confirmingReset ? (
                    <Pressable
                      onPress={() => {
                        setResetNotice(null);
                        setConfirmingReset(true);
                      }}
                      style={({ pressed }) => [
                        styles.resetBtn,
                        { backgroundColor: theme.errorSoft, borderColor: theme.error },
                        pressed && styles.pressed,
                      ]}>
                      <Ionicons name="refresh-outline" size={16} color={theme.error} />
                      <Text
                        style={[
                          styles.resetBtnText,
                          { color: theme.error, fontFamily: Fonts.sans },
                        ]}>
                        Reset Settings to Defaults
                      </Text>
                    </Pressable>
                  ) : (
                    <View
                      style={[
                        styles.confirmResetBox,
                        { backgroundColor: theme.errorSoft, borderColor: theme.error },
                      ]}>
                      <Text
                        style={[
                          styles.confirmResetLabel,
                          { color: theme.error, fontFamily: Fonts.sans },
                        ]}>
                        Restore default Qari, Tilawa tier, appearance, and verification options?
                      </Text>
                      <View style={styles.confirmResetActions}>
                        <Pressable
                          onPress={() => setConfirmingReset(false)}
                          style={({ pressed }) => [
                            styles.cancelResetBtn,
                            { backgroundColor: theme.surface, borderColor: theme.borderStrong },
                            pressed && styles.pressed,
                          ]}>
                          <Text
                            style={[
                              styles.cancelResetText,
                              { color: theme.text, fontFamily: Fonts.sans },
                            ]}>
                            Cancel
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => void handleConfirmReset()}
                          style={({ pressed }) => [
                            styles.confirmResetBtn,
                            { backgroundColor: theme.error },
                            pressed && styles.pressed,
                          ]}>
                          <Text
                            style={[
                              styles.confirmResetText,
                              { color: '#FFFFFF', fontFamily: Fonts.sans },
                            ]}>
                            Confirm Reset
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  )}

                  {resetNotice && (
                    <Text
                      style={[
                        styles.noticeText,
                        { color: theme.success, fontFamily: Fonts.sans },
                      ]}>
                      {resetNotice}
                    </Text>
                  )}
                </View>
              </View>
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    width: '100%',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: Spacing.three,
    paddingVertical: 12,
  },
  headerInner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingRight: 8,
  },
  backText: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
  },
  savedPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  savedPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.four,
  },
  contentWrap: {
    width: '100%',
    maxWidth: 740,
    alignSelf: 'center',
    gap: Spacing.three,
  },
  centerBox: {
    paddingVertical: Spacing.six,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  sectionHeader: {
    gap: 4,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 28,
  },
  sectionDesc: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  qariList: {
    gap: 10,
  },
  qariRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 12,
  },
  qariSelectArea: {
    flex: 1,
    minWidth: 210,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  qariInfoCol: {
    flex: 1,
    gap: 3,
  },
  qariNameRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
  },
  qariName: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  styleBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  styleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  qariDesc: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  previewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  previewBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  inlineError: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '500',
  },
  tierCardsCol: {
    gap: 10,
  },
  tierOptionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 12,
  },
  tierOptionTextCol: {
    flex: 1,
    gap: 3,
  },
  tierTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  tierTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  recommendedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: Radii.pill,
  },
  recommendedBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  tierDesc: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  segmentedBar: {
    flexDirection: 'row',
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 4,
    gap: 6,
  },
  segmentedTab: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: Radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedTabText: {
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    width: '100%',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
  },
  switchTextCol: {
    flex: 1,
    gap: 3,
  },
  switchTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  switchDesc: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  arabicPreviewBox: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
  },
  arabicPreviewText: {
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  memorizedSummaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 12,
  },
  memorizedSummaryText: {
    flex: 1,
    minWidth: 190,
    gap: 2,
  },
  smallActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  smallActionBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  inlinePickerWrap: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: Spacing.three,
  },
  dataActionBlock: {
    gap: 8,
  },
  secondaryFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  secondaryFullBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  resetBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  confirmResetBox: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  confirmResetLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 19,
  },
  confirmResetActions: {
    flexDirection: 'row',
    gap: 8,
  },
  cancelResetBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  cancelResetText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  confirmResetBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    alignItems: 'center',
  },
  confirmResetText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  noticeText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.8,
  },
});
