import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Fonts, Radii, Spacing } from '@/constants/theme';
import { SURAH_CATALOG } from '@/data/surah-catalog';
import { useTheme } from '@/hooks/use-theme';

type MemorizedSurahPickerProps = {
  initialSelection: number[];
  submitLabel: string;
  onSave: (selectedSurahs: number[]) => void;
  onCancel?: () => void;
};

const QUICK_LAST_TEN = [1, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114];
const QUICK_JUZ_AMMA = [
  1,
  ...Array.from({ length: 37 }, (_, idx) => 78 + idx),
];

function matchesPreset(selectedSet: Set<number>, preset: number[]): boolean {
  return selectedSet.size === preset.length && preset.every((n) => selectedSet.has(n));
}

export function MemorizedSurahPicker({
  initialSelection,
  submitLabel,
  onSave,
  onCancel,
}: MemorizedSurahPickerProps) {
  const theme = useTheme();
  const [selected, setSelected] = useState<number[]>(() => [...initialSelection]);
  const [searchQuery, setSearchQuery] = useState('');

  const selectedSet = useMemo(() => new Set(selected), [selected]);
  const isLastTenActive = matchesPreset(selectedSet, QUICK_LAST_TEN);
  const isJuzAmmaActive = matchesPreset(selectedSet, QUICK_JUZ_AMMA);

  const filteredSurahs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SURAH_CATALOG;
    return SURAH_CATALOG.filter(
      (s) =>
        String(s.surahNumber) === q ||
        s.name.toLowerCase().includes(q) ||
        s.meaning.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const toggleSurah = (surahNumber: number) => {
    setSelected((prev) =>
      prev.includes(surahNumber)
        ? prev.filter((n) => n !== surahNumber)
        : [...prev, surahNumber].sort((a, b) => a - b)
    );
  };

  const applyPreset = (numbers: number[]) => {
    setSelected(numbers);
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerBlock}>
        <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
          ONE-TIME SETUP · SAVED ON THIS DEVICE
        </Text>
        <Text style={[styles.title, { color: theme.text, fontFamily: Fonts.serif }]}>
          Which surahs have you memorized?
        </Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
          Random Verification only picks verses from surahs in your list. Your selection stays
          stored locally on this device and can be updated anytime.
        </Text>
      </View>

      <View style={styles.presetsRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: isLastTenActive }}
          onPress={() => applyPreset(QUICK_LAST_TEN)}
          style={({ pressed }) => [
            styles.presetChip,
            {
              backgroundColor: isLastTenActive ? theme.primarySoft : theme.surface,
              borderColor: isLastTenActive ? theme.primary : theme.borderStrong,
            },
            pressed && styles.pressed,
          ]}>
          <Text
            style={[
              styles.presetChipText,
              { color: isLastTenActive ? theme.primary : theme.text, fontFamily: Fonts.sans },
            ]}>
            Al-Fatihah + Last 10
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: isJuzAmmaActive }}
          onPress={() => applyPreset(QUICK_JUZ_AMMA)}
          style={({ pressed }) => [
            styles.presetChip,
            {
              backgroundColor: isJuzAmmaActive ? theme.primarySoft : theme.surface,
              borderColor: isJuzAmmaActive ? theme.primary : theme.borderStrong,
            },
            pressed && styles.pressed,
          ]}>
          <Text
            style={[
              styles.presetChipText,
              { color: isJuzAmmaActive ? theme.primary : theme.text, fontFamily: Fonts.sans },
            ]}>
            All Juz &apos;Amma (78–114)
          </Text>
        </Pressable>

        {selected.length > 0 && (
          <Pressable
            onPress={() => applyPreset([])}
            style={({ pressed }) => [
              styles.presetChip,
              { backgroundColor: theme.surface, borderColor: theme.border },
              pressed && styles.pressed,
            ]}>
            <Text
              style={[
                styles.presetChipText,
                { color: theme.textMuted, fontFamily: Fonts.sans },
              ]}>
              Clear
            </Text>
          </Pressable>
        )}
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

      <View style={styles.listContainer}>
        {filteredSurahs.map((surah) => {
          const isChecked = selectedSet.has(surah.surahNumber);
          return (
            <Pressable
              key={surah.surahNumber}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isChecked }}
              onPress={() => toggleSurah(surah.surahNumber)}
              style={({ pressed }) => [
                styles.surahRow,
                {
                  backgroundColor: isChecked ? theme.primarySoft : theme.surface,
                  borderColor: isChecked ? theme.primary : theme.border,
                },
                pressed && styles.pressed,
              ]}>
              <View
                style={[
                  styles.numberBadge,
                  {
                    backgroundColor: isChecked ? theme.primary : theme.surfaceTinted,
                  },
                ]}>
                <Text
                  style={[
                    styles.numberText,
                    {
                      color: isChecked ? theme.primaryText : theme.textSecondary,
                      fontFamily: Fonts.sans,
                    },
                  ]}>
                  {surah.surahNumber}
                </Text>
              </View>

              <View style={styles.surahMeta}>
                <Text style={[styles.surahName, { color: theme.text, fontFamily: Fonts.sans }]}>
                  {surah.name}
                </Text>
                <Text
                  style={[
                    styles.surahSub,
                    { color: theme.textSecondary, fontFamily: Fonts.sans },
                  ]}>
                  {surah.meaning} · {surah.verses} verses
                </Text>
              </View>

              <Ionicons
                name={isChecked ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={isChecked ? theme.primary : theme.borderStrong}
              />
            </Pressable>
          );
        })}
      </View>

      <View
        style={[
          styles.footerBar,
          {
            backgroundColor: theme.surfaceTinted,
            borderColor: theme.borderStrong,
          },
        ]}>
        <Text style={[styles.footerCount, { color: theme.text, fontFamily: Fonts.sans }]}>
          {selected.length} {selected.length === 1 ? 'surah' : 'surahs'} selected
        </Text>

        <View style={styles.footerActions}>
          {onCancel && (
            <Pressable
              onPress={onCancel}
              style={({ pressed }) => [
                styles.cancelBtn,
                { borderColor: theme.borderStrong, backgroundColor: theme.surface },
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.cancelBtnText, { color: theme.text, fontFamily: Fonts.sans }]}>
                Cancel
              </Text>
            </Pressable>
          )}

          <Pressable
            disabled={selected.length === 0}
            onPress={() => onSave(selected)}
            style={({ pressed }) => [
              styles.saveBtn,
              { backgroundColor: selected.length === 0 ? theme.borderStrong : theme.primary },
              pressed && selected.length > 0 && styles.pressed,
            ]}>
            <Text
              style={[
                styles.saveBtnText,
                { color: theme.primaryText, fontFamily: Fonts.sans },
              ]}>
              {submitLabel}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  headerBlock: {
    gap: 6,
  },
  eyebrow: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    fontSize: 26,
    fontWeight: '600',
    lineHeight: 32,
  },
  subtitle: {
    fontSize: 14.5,
    lineHeight: 22,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  presetChipText: {
    fontSize: 12.5,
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
  listContainer: {
    gap: 8,
  },
  surahRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  numberBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numberText: {
    fontSize: 13,
    fontWeight: '700',
  },
  surahMeta: {
    flex: 1,
    gap: 2,
  },
  surahName: {
    fontSize: 15,
    fontWeight: '700',
  },
  surahSub: {
    fontSize: 12.5,
  },
  footerBar: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  footerCount: {
    fontSize: 14,
    fontWeight: '700',
  },
  footerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  saveBtn: {
    flex: 1,
    minWidth: 180,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.8,
  },
});
