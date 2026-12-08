import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { MemorizedSurahPicker } from '@/components/verify/memorized-surah-picker';
import { Fonts, Radii, Spacing } from '@/constants/theme';
import { getQariById, type QariId } from '@/data/reciters';
import { getSurahByNumber, SURAH_CATALOG } from '@/data/surah-catalog';
import { useTheme } from '@/hooks/use-theme';
import type { EngineStatus } from '@/hooks/use-tilawa-ayah-check';
import type { TilawaTier } from '@/services/tilawa/types';

export type VerifyMode = 'specific' | 'random';

type ModeSetupProps = {
  mode: VerifyMode;
  onChangeMode: (mode: VerifyMode) => void;
  pickerSurahNumber?: number | null;
  onChangePickerSurahNumber?: (surahNumber: number | null) => void;
  isEditingMemorized?: boolean;
  onChangeEditingMemorized?: (editing: boolean) => void;
  memorizedSurahs: number[] | null;
  onSaveMemorizedSurahs: (surahNumbers: number[]) => Promise<void>;
  tier: TilawaTier;
  selectedQari: QariId;
  onOpenSettings: () => void;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  isSupported?: boolean;
  aiStatus?: EngineStatus;
  isActiveTierReady?: boolean;
  isActiveTierDownloaded?: boolean;
  onDownloadActiveTier?: () => void;
  onStartSpecific: (surahNumber: number, ayahNumber: number) => void;
  onStartRandom: (overrideList?: number[]) => void;
};

export function ModeSetup({
  mode,
  onChangeMode,
  pickerSurahNumber: controlledPickerSurah,
  onChangePickerSurahNumber,
  isEditingMemorized: controlledEditingMemorized,
  onChangeEditingMemorized,
  memorizedSurahs,
  onSaveMemorizedSurahs,
  tier,
  selectedQari,
  onOpenSettings,
  canInstallPwa,
  onInstallPwa,
  isSupported = true,
  aiStatus = 'idle',
  isActiveTierReady = false,
  isActiveTierDownloaded = true,
  onDownloadActiveTier,
  onStartSpecific,
  onStartRandom,
}: ModeSetupProps) {
  const theme = useTheme();
  const [filterScope, setFilterScope] = useState<'popular' | 'all'>('popular');
  const [searchQuery, setSearchQuery] = useState('');
  const [internalEditingMemorized, setInternalEditingMemorized] = useState(false);
  const [internalPickerSurah, setInternalPickerSurah] = useState<number | null>(null);
  const [ayahSearch, setAyahSearch] = useState('');

  const isEditingMemorized =
    controlledEditingMemorized !== undefined
      ? controlledEditingMemorized
      : internalEditingMemorized;
  const setIsEditingMemorized = (editing: boolean) => {
    if (controlledEditingMemorized === undefined) {
      setInternalEditingMemorized(editing);
    }
    onChangeEditingMemorized?.(editing);
  };

  const pickerSurahNumber =
    controlledPickerSurah !== undefined ? controlledPickerSurah : internalPickerSurah;
  const setPickerSurahNumber = (surahNum: number | null) => {
    if (controlledPickerSurah === undefined) {
      setInternalPickerSurah(surahNum);
    }
    onChangePickerSurahNumber?.(surahNum);
  };

  const activeQariInfo = getQariById(selectedQari);
  const pickerSurah = pickerSurahNumber !== null ? getSurahByNumber(pickerSurahNumber) : undefined;

  const visibleSurahs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const base =
      q.length > 0 || filterScope === 'all'
        ? SURAH_CATALOG
        : SURAH_CATALOG.filter((s) => s.juzAmma);

    if (!q) return base;
    return base.filter(
      (s) =>
        String(s.surahNumber) === q ||
        s.name.toLowerCase().includes(q) ||
        s.meaning.toLowerCase().includes(q)
    );
  }, [filterScope, searchQuery]);

  const filteredAyahNumbers = useMemo(() => {
    if (!pickerSurah) return [];
    const all = Array.from({ length: pickerSurah.verses }, (_, idx) => idx + 1);
    const trimmed = ayahSearch.trim().replace(/\D/g, '');
    if (!trimmed) return all;
    return all.filter((num) => String(num).includes(trimmed));
  }, [ayahSearch, pickerSurah]);

  const closeAyahPicker = () => {
    setPickerSurahNumber(null);
    setAyahSearch('');
  };

  const needsInitialMemorizedSetup =
    mode === 'random' && (!memorizedSurahs || memorizedSurahs.length === 0 || isEditingMemorized);

  return (
    <View style={styles.container}>
      {canInstallPwa && (
        <View
          style={[
            styles.installBanner,
            { backgroundColor: theme.accentSoft, borderColor: theme.accent },
          ]}>
          <View style={styles.installTextGroup}>
            <Text style={[styles.installTitle, { color: theme.text, fontFamily: Fonts.sans }]}>
              Install Perfect Ayah as an App
            </Text>
            <Text
              style={[
                styles.installSubtitle,
                { color: theme.textSecondary, fontFamily: Fonts.sans },
              ]}>
              Add to your home screen for offline PWA access and quick daily Salah verification.
            </Text>
          </View>
          <Pressable
            onPress={onInstallPwa}
            style={({ pressed }) => [
              styles.installButton,
              { backgroundColor: theme.primary },
              pressed && styles.pressed,
            ]}>
            <Text
              style={[
                styles.installButtonText,
                { color: theme.primaryText, fontFamily: Fonts.sans },
              ]}>
              Install PWA
            </Text>
          </Pressable>
        </View>
      )}

      <View
        style={[
          styles.modeTabs,
          { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
        ]}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: mode === 'specific' }}
          onPress={() => {
            setIsEditingMemorized(false);
            onChangeMode('specific');
          }}
          style={({ pressed }) => [
            styles.modeTab,
            mode === 'specific' && {
              backgroundColor: theme.surface,
              borderColor: theme.borderStrong,
              borderWidth: 1,
            },
            pressed && styles.pressed,
          ]}>
          <Ionicons
            name="book-outline"
            size={16}
            color={mode === 'specific' ? theme.primary : theme.textSecondary}
          />
          <Text
            style={[
              styles.modeTabText,
              {
                color: mode === 'specific' ? theme.primary : theme.textSecondary,
                fontFamily: Fonts.sans,
              },
            ]}>
            Choose Surah & Ayah
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: mode === 'random' }}
          onPress={() => {
            closeAyahPicker();
            onChangeMode('random');
          }}
          style={({ pressed }) => [
            styles.modeTab,
            mode === 'random' && {
              backgroundColor: theme.surface,
              borderColor: theme.borderStrong,
              borderWidth: 1,
            },
            pressed && styles.pressed,
          ]}>
          <Ionicons
            name="shuffle-outline"
            size={16}
            color={mode === 'random' ? theme.primary : theme.textSecondary}
          />
          <Text
            style={[
              styles.modeTabText,
              {
                color: mode === 'random' ? theme.primary : theme.textSecondary,
                fontFamily: Fonts.sans,
              },
            ]}>
            Random (Memorized)
          </Text>
        </Pressable>
      </View>

      {mode === 'specific' ? (
        <View style={styles.specificPanel}>
          <View style={styles.filterRow}>
            <Pressable
              onPress={() => setFilterScope('popular')}
              style={({ pressed }) => [
                styles.filterPill,
                {
                  backgroundColor: filterScope === 'popular' ? theme.primarySoft : theme.surface,
                  borderColor: filterScope === 'popular' ? theme.primary : theme.borderStrong,
                },
                pressed && styles.pressed,
              ]}>
              <Text
                style={[
                  styles.filterPillText,
                  {
                    color: filterScope === 'popular' ? theme.primary : theme.textSecondary,
                    fontFamily: Fonts.sans,
                  },
                ]}>
                Salah &amp; Juz &apos;Amma
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setFilterScope('all')}
              style={({ pressed }) => [
                styles.filterPill,
                {
                  backgroundColor: filterScope === 'all' ? theme.primarySoft : theme.surface,
                  borderColor: filterScope === 'all' ? theme.primary : theme.borderStrong,
                },
                pressed && styles.pressed,
              ]}>
              <Text
                style={[
                  styles.filterPillText,
                  {
                    color: filterScope === 'all' ? theme.primary : theme.textSecondary,
                    fontFamily: Fonts.sans,
                  },
                ]}>
                All 114 Surahs
              </Text>
            </Pressable>
          </View>

          <View
            style={[
              styles.searchBox,
              { backgroundColor: theme.surface, borderColor: theme.borderStrong },
            ]}>
            <Ionicons name="search" size={16} color={theme.textMuted} />
            <TextInput
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search surah name, meaning, or number..."
              placeholderTextColor={theme.textMuted}
              style={[styles.searchInput, { color: theme.text, fontFamily: Fonts.sans }]}
            />
            {searchQuery.length > 0 && (
              <Pressable onPress={() => setSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color={theme.textMuted} />
              </Pressable>
            )}
          </View>

          <View style={styles.surahList}>
            {visibleSurahs.map((surah) => (
              <Pressable
                key={surah.surahNumber}
                accessibilityRole="button"
                accessibilityLabel={`Choose starting ayah for ${surah.name}`}
                onPress={() => {
                  setPickerSurahNumber(surah.surahNumber);
                  setAyahSearch('');
                }}
                style={({ pressed }) => [
                  styles.surahItem,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  },
                  pressed && styles.pressed,
                ]}>
                <View
                  style={[
                    styles.surahNumberBox,
                    { backgroundColor: theme.surfaceTinted },
                  ]}>
                  <Text
                    style={[
                      styles.surahNumberText,
                      { color: theme.primary, fontFamily: Fonts.sans },
                    ]}>
                    {surah.surahNumber}
                  </Text>
                </View>
                <View style={styles.surahTextCol}>
                  <Text style={[styles.surahItemName, { color: theme.text, fontFamily: Fonts.sans }]}>
                    {surah.name}
                  </Text>
                  <Text
                    style={[
                      styles.surahItemSub,
                      { color: theme.textSecondary, fontFamily: Fonts.sans },
                    ]}>
                    {surah.meaning} · {surah.verses} verses
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={theme.textMuted} />
              </Pressable>
            ))}
          </View>
        </View>
      ) : needsInitialMemorizedSetup ? (
        <MemorizedSurahPicker
          initialSelection={memorizedSurahs ?? [1, 112, 113, 114]}
          submitLabel="Save & Start Random Verification"
          onCancel={
            memorizedSurahs && memorizedSurahs.length > 0
              ? () => setIsEditingMemorized(false)
              : undefined
          }
          onSave={async (numbers) => {
            await onSaveMemorizedSurahs(numbers);
            setIsEditingMemorized(false);
            onStartRandom(numbers);
          }}
        />
      ) : (
        <View
          style={[
            styles.randomSummaryCard,
            { backgroundColor: theme.surface, borderColor: theme.accent },
          ]}>
          <View style={styles.randomHeader}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
                RANDOM FROM MEMORIZED SURAHS
              </Text>
              <Text style={[styles.selectedSurahTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
                {memorizedSurahs?.length ?? 0} Memorized{' '}
                {memorizedSurahs?.length === 1 ? 'Surah' : 'Surahs'} Ready
              </Text>
              <Text
                style={[
                  styles.selectedSurahMeta,
                  { color: theme.textSecondary, fontFamily: Fonts.sans },
                ]}>
                Saved locally on this device. Each round picks a random ayah from your memorized
                list—recite it first, then verify its letters.
              </Text>
            </View>
          </View>

          <View style={styles.memorizedChipsWrap}>
            {(memorizedSurahs ?? []).map((num) => {
              const info = getSurahByNumber(num);
              return (
                <View
                  key={num}
                  style={[
                    styles.memorizedChip,
                    { backgroundColor: theme.surfaceTinted, borderColor: theme.borderStrong },
                  ]}>
                  <Text
                    style={[
                      styles.memorizedChipText,
                      { color: theme.text, fontFamily: Fonts.sans },
                    ]}>
                    {num}. {info?.name ?? `Surah ${num}`}
                  </Text>
                </View>
              );
            })}
          </View>

          <View style={styles.randomActionsRow}>
            <Pressable
              onPress={() => setIsEditingMemorized(true)}
              style={({ pressed }) => [
                styles.editListBtn,
                { borderColor: theme.borderStrong, backgroundColor: theme.surfaceTinted },
                pressed && styles.pressed,
              ]}>
              <Ionicons name="create-outline" size={16} color={theme.text} />
              <Text style={[styles.editListBtnText, { color: theme.text, fontFamily: Fonts.sans }]}>
                Edit Surahs
              </Text>
            </Pressable>

            <Pressable
              onPress={() => onStartRandom()}
              style={({ pressed }) => [
                styles.primaryCta,
                { flex: 1, backgroundColor: theme.primary },
                pressed && styles.pressed,
              ]}>
              <Ionicons name="shuffle" size={18} color={theme.primaryText} />
              <Text
                style={[
                  styles.primaryCtaText,
                  { color: theme.primaryText, fontFamily: Fonts.sans },
                ]}>
                Start Random Verification
              </Text>
            </Pressable>
          </View>
        </View>
      )}

      <View
        style={[
          styles.settingsSummaryCard,
          { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
        ]}>
        <View style={styles.settingsSummaryText}>
          <Text style={[styles.settingsSummaryTitle, { color: theme.text, fontFamily: Fonts.sans }]}>
            Verification Settings
          </Text>
          <Text
            style={[
              styles.settingsSummaryMeta,
              { color: theme.textSecondary, fontFamily: Fonts.sans },
            ]}>
            Qari: {activeQariInfo.shortName} ({activeQariInfo.style}) · Offline Voice AI:{' '}
            {tier === 'lite' ? 'Lite' : 'Full'}
          </Text>
          {isSupported && (
            <View style={styles.aiStatusRow}>
              {isActiveTierReady ? (
                <>
                  <Ionicons name="checkmark-circle" size={14} color={theme.success} />
                  <Text
                    style={[
                      styles.aiStatusText,
                      { color: theme.success, fontFamily: Fonts.sans },
                    ]}>
                    Offline AI ready for instant verification
                  </Text>
                </>
              ) : aiStatus === 'loading' ? (
                <>
                  <ActivityIndicator size="small" color={theme.primary} />
                  <Text
                    style={[
                      styles.aiStatusText,
                      { color: theme.primary, fontFamily: Fonts.sans },
                    ]}>
                    Loading offline AI model...
                  </Text>
                </>
              ) : !isActiveTierDownloaded && onDownloadActiveTier ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={onDownloadActiveTier}
                  style={({ pressed }) => [
                    styles.downloadTierChip,
                    { backgroundColor: theme.accentSoft, borderColor: theme.accent },
                    pressed && styles.pressed,
                  ]}>
                  <Ionicons name="cloud-download-outline" size={13} color={theme.accent} />
                  <Text
                    style={[
                      styles.downloadTierChipText,
                      { color: theme.accent, fontFamily: Fonts.sans },
                    ]}>
                    Download {tier === 'lite' ? 'Lite' : 'Full'} model now
                  </Text>
                </Pressable>
              ) : null}
            </View>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={onOpenSettings}
          style={({ pressed }) => [
            styles.configureBtn,
            { backgroundColor: theme.surface, borderColor: theme.borderStrong },
            pressed && styles.pressed,
          ]}>
          <Ionicons name="settings-outline" size={15} color={theme.primary} />
          <Text style={[styles.configureBtnText, { color: theme.primary, fontFamily: Fonts.sans }]}>
            Configure
          </Text>
        </Pressable>
      </View>

      <Modal
        visible={Boolean(pickerSurah)}
        transparent
        animationType="fade"
        onRequestClose={closeAyahPicker}>
        <View style={styles.modalOverlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close ayah picker"
            onPress={closeAyahPicker}
            style={styles.modalBackdrop}
          />
          {pickerSurah && (
            <View
              style={[
                styles.modalCard,
                { backgroundColor: theme.surface, borderColor: theme.borderStrong },
              ]}>
              <View style={styles.modalHeader}>
                <View style={styles.modalHeaderLeft}>
                  <View style={[styles.modalSurahBadge, { backgroundColor: theme.primary }]}>
                    <Text
                      style={[
                        styles.modalSurahBadgeText,
                        { color: theme.primaryText, fontFamily: Fonts.sans },
                      ]}>
                      {pickerSurah.surahNumber}
                    </Text>
                  </View>
                  <View style={styles.modalHeaderTextCol}>
                    <Text
                      style={[
                        styles.modalSurahTitle,
                        { color: theme.text, fontFamily: Fonts.serif },
                      ]}>
                      {pickerSurah.name}
                    </Text>
                    <Text
                      style={[
                        styles.modalSurahMeta,
                        { color: theme.textSecondary, fontFamily: Fonts.sans },
                      ]}>
                      {pickerSurah.meaning} · {pickerSurah.verses} verses
                    </Text>
                  </View>
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Close dialog"
                  onPress={closeAyahPicker}
                  style={({ pressed }) => [styles.modalCloseBtn, pressed && styles.pressed]}>
                  <Ionicons name="close" size={20} color={theme.textMuted} />
                </Pressable>
              </View>

              <Text
                style={[
                  styles.modalPromptLabel,
                  { color: theme.textSecondary, fontFamily: Fonts.sans },
                ]}>
                Select starting ayah
              </Text>

              {pickerSurah.verses > 30 && (
                <View
                  style={[
                    styles.modalSearchBox,
                    { backgroundColor: theme.surfaceTinted, borderColor: theme.borderStrong },
                  ]}>
                  <Ionicons name="search" size={15} color={theme.textMuted} />
                  <TextInput
                    value={ayahSearch}
                    onChangeText={setAyahSearch}
                    keyboardType="number-pad"
                    placeholder={`Jump to ayah (1–${pickerSurah.verses})`}
                    placeholderTextColor={theme.textMuted}
                    style={[styles.modalSearchInput, { color: theme.text, fontFamily: Fonts.sans }]}
                  />
                  {ayahSearch.length > 0 && (
                    <Pressable onPress={() => setAyahSearch('')}>
                      <Ionicons name="close-circle" size={17} color={theme.textMuted} />
                    </Pressable>
                  )}
                </View>
              )}

              <ScrollView
                style={styles.ayahGridScroll}
                contentContainerStyle={styles.ayahGrid}
                showsVerticalScrollIndicator>
                {filteredAyahNumbers.length === 0 ? (
                  <Text
                    style={[
                      styles.emptyAyahText,
                      { color: theme.textMuted, fontFamily: Fonts.sans },
                    ]}>
                    No ayah matching &ldquo;{ayahSearch.trim()}&rdquo; in {pickerSurah.name} (1–
                    {pickerSurah.verses}).
                  </Text>
                ) : (
                  filteredAyahNumbers.map((ayahNum) => {
                    const isFirst = ayahNum === 1;
                    return (
                      <Pressable
                        key={ayahNum}
                        accessibilityRole="button"
                        accessibilityLabel={`Start ${pickerSurah.name} Ayah ${ayahNum}`}
                        onPress={() => {
                          const targetSurah = pickerSurah.surahNumber;
                          closeAyahPicker();
                          onStartSpecific(targetSurah, ayahNum);
                        }}
                        style={({ pressed }) => [
                          styles.ayahNumberCell,
                          {
                            backgroundColor: isFirst ? theme.primarySoft : theme.surfaceTinted,
                            borderColor: isFirst ? theme.primary : theme.borderStrong,
                          },
                          pressed && styles.pressed,
                        ]}>
                        <Text
                          style={[
                            styles.ayahNumberText,
                            {
                              color: isFirst ? theme.primary : theme.text,
                              fontFamily: Fonts.sans,
                            },
                          ]}>
                          {ayahNum}
                        </Text>
                      </Pressable>
                    );
                  })
                )}
              </ScrollView>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  installBanner: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  installTextGroup: {
    flex: 1,
    minWidth: 200,
    gap: 2,
  },
  installTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  installSubtitle: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  installButton: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.pill,
  },
  installButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  modeTabs: {
    flexDirection: 'row',
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 4,
    gap: 6,
  },
  modeTab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: Radii.md,
  },
  modeTabText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  specificPanel: {
    gap: Spacing.three,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  selectedSurahTitle: {
    fontSize: 24,
    fontWeight: '600',
    lineHeight: 30,
  },
  selectedSurahMeta: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: Radii.pill,
  },
  primaryCtaText: {
    fontSize: 15,
    fontWeight: '700',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  surahList: {
    gap: 8,
  },
  surahItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  surahNumberBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  surahNumberText: {
    fontSize: 13,
    fontWeight: '700',
  },
  surahTextCol: {
    flex: 1,
    gap: 2,
  },
  surahItemName: {
    fontSize: 15,
    fontWeight: '700',
  },
  surahItemSub: {
    fontSize: 12.5,
  },
  randomSummaryCard: {
    borderRadius: Radii.xl,
    borderWidth: 1.5,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  randomHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  memorizedChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  memorizedChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  memorizedChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  randomActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  editListBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 13,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  editListBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  settingsSummaryCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  settingsSummaryText: {
    flex: 1,
    minWidth: 190,
    gap: 3,
  },
  settingsSummaryTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  settingsSummaryMeta: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  aiStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  aiStatusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  downloadTierChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  downloadTierChipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  configureBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  configureBtnText: {
    fontSize: 13,
    fontWeight: '700',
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
    maxWidth: 440,
    maxHeight: '82%',
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalHeaderLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  modalSurahBadge: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalSurahBadgeText: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalHeaderTextCol: {
    flex: 1,
    gap: 2,
  },
  modalSurahTitle: {
    fontSize: 21,
    lineHeight: 26,
    fontWeight: '600',
  },
  modalSurahMeta: {
    fontSize: 13,
    lineHeight: 18,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalPromptLabel: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  ayahGridScroll: {
    flexGrow: 0,
  },
  ayahGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 4,
  },
  ayahNumberCell: {
    width: 54,
    height: 44,
    borderRadius: Radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ayahNumberText: {
    fontSize: 15,
    fontWeight: '700',
  },
  emptyAyahText: {
    width: '100%',
    textAlign: 'center',
    fontSize: 13.5,
    paddingVertical: Spacing.four,
  },
  pressed: {
    opacity: 0.8,
  },
});
