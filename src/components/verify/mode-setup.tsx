import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { MemorizedSurahPicker } from '@/components/verify/memorized-surah-picker';
import { Fonts, Radii, Spacing } from '@/constants/theme';
import { getQariById, QARI_CATALOG, type QariId } from '@/data/reciters';
import { getSurahByNumber, SURAH_CATALOG } from '@/data/surah-catalog';
import { useTheme } from '@/hooks/use-theme';
import type { TilawaTier } from '@/services/tilawa/types';

export type VerifyMode = 'specific' | 'random';

type ModeSetupProps = {
  mode: VerifyMode;
  onChangeMode: (mode: VerifyMode) => void;
  selectedSurah: number;
  onChangeSurah: (surahNumber: number) => void;
  startAyah: number;
  onChangeStartAyah: (ayah: number) => void;
  memorizedSurahs: number[] | null;
  onSaveMemorizedSurahs: (surahNumbers: number[]) => Promise<void>;
  tier: TilawaTier;
  onChangeTier: (tier: TilawaTier) => void;
  selectedQari: QariId;
  onChangeQari: (qari: QariId) => void;
  canInstallPwa: boolean;
  onInstallPwa: () => void;
  onStartSpecific: () => void;
  onStartRandom: (overrideList?: number[]) => void;
};

export function ModeSetup({
  mode,
  onChangeMode,
  selectedSurah,
  onChangeSurah,
  startAyah,
  onChangeStartAyah,
  memorizedSurahs,
  onSaveMemorizedSurahs,
  tier,
  onChangeTier,
  selectedQari,
  onChangeQari,
  canInstallPwa,
  onInstallPwa,
  onStartSpecific,
  onStartRandom,
}: ModeSetupProps) {
  const theme = useTheme();
  const [filterScope, setFilterScope] = useState<'popular' | 'all'>('popular');
  const [searchQuery, setSearchQuery] = useState('');
  const [isEditingMemorized, setIsEditingMemorized] = useState(false);

  const currentSurahInfo = getSurahByNumber(selectedSurah) ?? SURAH_CATALOG[0];
  const activeQariInfo = getQariById(selectedQari);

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

  const ayahQuickOptions = useMemo(() => {
    const max = currentSurahInfo.verses;
    if (max <= 12) {
      return Array.from({ length: max }, (_, idx) => idx + 1);
    }
    return [1, 2, 5, 10, Math.min(20, max), max].filter(
      (v, idx, arr) => v >= 1 && v <= max && arr.indexOf(v) === idx
    );
  }, [currentSurahInfo.verses]);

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
          onPress={() => onChangeMode('random')}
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
          <View
            style={[
              styles.selectedSummaryCard,
              { backgroundColor: theme.surface, borderColor: theme.accent },
            ]}>
            <View style={styles.selectedTop}>
              <View style={styles.selectedInfo}>
                <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
                  SELECTED PASSAGE
                </Text>
                <Text style={[styles.selectedSurahTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
                  {currentSurahInfo.surahNumber}. {currentSurahInfo.name}
                </Text>
                <Text
                  style={[
                    styles.selectedSurahMeta,
                    { color: theme.textSecondary, fontFamily: Fonts.sans },
                  ]}>
                  {currentSurahInfo.meaning} · {currentSurahInfo.verses} verses
                </Text>
              </View>

              <View style={styles.stepperBox}>
                <Text
                  style={[
                    styles.stepperLabel,
                    { color: theme.textMuted, fontFamily: Fonts.sans },
                  ]}>
                  Starting Ayah
                </Text>
                <View style={styles.stepperControls}>
                  <Pressable
                    onPress={() => onChangeStartAyah(Math.max(1, startAyah - 1))}
                    style={({ pressed }) => [
                      styles.stepBtn,
                      { backgroundColor: theme.surfaceTinted, borderColor: theme.borderStrong },
                      pressed && styles.pressed,
                    ]}>
                    <Ionicons name="remove" size={16} color={theme.text} />
                  </Pressable>
                  <Text style={[styles.stepValue, { color: theme.primary, fontFamily: Fonts.sans }]}>
                    {startAyah}
                  </Text>
                  <Pressable
                    onPress={() =>
                      onChangeStartAyah(Math.min(currentSurahInfo.verses, startAyah + 1))
                    }
                    style={({ pressed }) => [
                      styles.stepBtn,
                      { backgroundColor: theme.surfaceTinted, borderColor: theme.borderStrong },
                      pressed && styles.pressed,
                    ]}>
                    <Ionicons name="add" size={16} color={theme.text} />
                  </Pressable>
                </View>
              </View>
            </View>

            <View style={styles.quickAyahRow}>
              {ayahQuickOptions.map((ayahNum) => {
                const active = ayahNum === startAyah;
                return (
                  <Pressable
                    key={ayahNum}
                    onPress={() => onChangeStartAyah(ayahNum)}
                    style={({ pressed }) => [
                      styles.quickAyahPill,
                      {
                        backgroundColor: active ? theme.primary : theme.surfaceTinted,
                        borderColor: active ? theme.primary : theme.border,
                      },
                      pressed && styles.pressed,
                    ]}>
                    <Text
                      style={[
                        styles.quickAyahText,
                        {
                          color: active ? theme.primaryText : theme.textSecondary,
                          fontFamily: Fonts.sans,
                        },
                      ]}>
                      Ayah {ayahNum}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              onPress={onStartSpecific}
              style={({ pressed }) => [
                styles.primaryCta,
                { backgroundColor: theme.primary },
                pressed && styles.pressed,
              ]}>
              <Ionicons name="mic-outline" size={18} color={theme.primaryText} />
              <Text
                style={[
                  styles.primaryCtaText,
                  { color: theme.primaryText, fontFamily: Fonts.sans },
                ]}>
                Start Verification ({currentSurahInfo.name} · Ayah {startAyah})
              </Text>
            </Pressable>
          </View>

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
            {visibleSurahs.map((surah) => {
              const isSelected = surah.surahNumber === selectedSurah;
              return (
                <Pressable
                  key={surah.surahNumber}
                  onPress={() => {
                    onChangeSurah(surah.surahNumber);
                    onChangeStartAyah(1);
                  }}
                  style={({ pressed }) => [
                    styles.surahItem,
                    {
                      backgroundColor: isSelected ? theme.primarySoft : theme.surface,
                      borderColor: isSelected ? theme.primary : theme.border,
                    },
                    pressed && styles.pressed,
                  ]}>
                  <View
                    style={[
                      styles.surahNumberBox,
                      {
                        backgroundColor: isSelected ? theme.primary : theme.surfaceTinted,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.surahNumberText,
                        {
                          color: isSelected ? theme.primaryText : theme.textSecondary,
                          fontFamily: Fonts.sans,
                        },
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
                  {isSelected && <Ionicons name="checkmark-circle" size={20} color={theme.primary} />}
                </Pressable>
              );
            })}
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
          styles.qariCard,
          { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
        ]}>
        <View style={styles.qariHeader}>
          <View style={styles.qariHeaderText}>
            <Text style={[styles.tierLabel, { color: theme.text, fontFamily: Fonts.sans }]}>
              Recitation Qari (Previous Ayah Cue)
            </Text>
            <Text style={[styles.tierHint, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
              {activeQariInfo.name} ({activeQariInfo.style}) · {activeQariInfo.description}
            </Text>
          </View>
          <Ionicons name="volume-high-outline" size={18} color={theme.primary} />
        </View>

        <View style={styles.qariPillsWrap}>
          {QARI_CATALOG.map((qari) => {
            const active = qari.id === selectedQari;
            return (
              <Pressable
                key={qari.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => onChangeQari(qari.id)}
                style={({ pressed }) => [
                  styles.qariPill,
                  {
                    backgroundColor: active ? theme.primary : theme.surface,
                    borderColor: active ? theme.primary : theme.borderStrong,
                  },
                  pressed && styles.pressed,
                ]}>
                <Text
                  style={[
                    styles.qariPillName,
                    {
                      color: active ? theme.primaryText : theme.text,
                      fontFamily: Fonts.sans,
                    },
                  ]}>
                  {qari.shortName}
                </Text>
                <Text
                  style={[
                    styles.qariPillStyle,
                    {
                      color: active ? theme.primaryText : theme.textMuted,
                      fontFamily: Fonts.sans,
                    },
                  ]}>
                  {qari.style}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View
        style={[
          styles.tierCard,
          { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
        ]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[styles.tierLabel, { color: theme.text, fontFamily: Fonts.sans }]}>
            Offline Voice Model (Tilawa.dev)
          </Text>
          <Text style={[styles.tierHint, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
            Lite (~25 MB) downloads quickly once and caches offline in your browser.
          </Text>
        </View>
        <View style={styles.tierButtons}>
          {(['lite', 'full'] as const).map((option) => {
            const active = tier === option;
            return (
              <Pressable
                key={option}
                onPress={() => onChangeTier(option)}
                style={({ pressed }) => [
                  styles.tierPill,
                  {
                    backgroundColor: active ? theme.primary : theme.surface,
                    borderColor: active ? theme.primary : theme.borderStrong,
                  },
                  pressed && styles.pressed,
                ]}>
                <Text
                  style={[
                    styles.tierPillText,
                    {
                      color: active ? theme.primaryText : theme.textSecondary,
                      fontFamily: Fonts.sans,
                    },
                  ]}>
                  {option === 'lite' ? 'Lite' : 'Full'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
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
  selectedSummaryCard: {
    borderRadius: Radii.xl,
    borderWidth: 1.5,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  selectedTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  selectedInfo: {
    flex: 1,
    minWidth: 180,
    gap: 3,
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
  stepperBox: {
    gap: 6,
    alignItems: 'flex-start',
  },
  stepperLabel: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  stepperControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    fontSize: 18,
    fontWeight: '700',
    minWidth: 28,
    textAlign: 'center',
  },
  quickAyahRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  quickAyahPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  quickAyahText: {
    fontSize: 12.5,
    fontWeight: '600',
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
  qariCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  qariHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  qariHeaderText: {
    flex: 1,
    gap: 2,
  },
  qariPillsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  qariPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  qariPillName: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  qariPillStyle: {
    fontSize: 11,
    fontWeight: '600',
  },
  tierCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  tierLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  tierHint: {
    fontSize: 12,
    lineHeight: 17,
  },
  tierButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  tierPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  tierPillText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.8,
  },
});
