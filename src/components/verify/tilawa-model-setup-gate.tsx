import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Fonts, Radii, Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import type { LoadProgress, TilawaModelTier } from '@/services/tilawa/types';

type TilawaModelSetupGateProps = {
  initialTier: TilawaModelTier;
  isDownloading: boolean;
  stageProgress: Partial<Record<LoadProgress['stage'], LoadProgress>>;
  loadProgress: LoadProgress | null;
  errorMessage: string | null;
  onDownload: (tier: TilawaModelTier) => void;
  onCancelDownload: () => void;
};

const TIER_OPTIONS: Array<{
  value: TilawaModelTier;
  title: string;
  badge?: string;
  totalHint: string;
  description: string;
}> = [
  {
    value: 'lite',
    title: 'Lite (~25 MB)',
    badge: 'Recommended',
    totalHint: '~33 MB with Quran index',
    description:
      'Fast one-time download. Smooth on phones and laptops for daily Salah verification.',
  },
  {
    value: 'full',
    title: 'Full (~68 MB)',
    totalHint: '~76 MB with Quran index',
    description:
      'Higher accuracy for longer or complex verses. Larger one-time offline download.',
  },
];

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function TilawaModelSetupGate({
  initialTier,
  isDownloading,
  stageProgress,
  loadProgress,
  errorMessage,
  onDownload,
  onCancelDownload,
}: TilawaModelSetupGateProps) {
  const theme = useTheme();
  const [selectedTier, setSelectedTier] = useState<TilawaModelTier>(initialTier);

  useEffect(() => {
    if (!isDownloading) {
      setSelectedTier(initialTier);
    }
  }, [initialTier, isDownloading]);

  const modelProg = stageProgress.model;
  const refProg = stageProgress.reference;
  const warmupProg = stageProgress.warmup;

  const isWarmingUp = Boolean(warmupProg && warmupProg.fraction < 1);
  const combinedLoaded = (modelProg?.loaded ?? 0) + (refProg?.loaded ?? 0);
  const combinedTotal = (modelProg?.total ?? 0) + (refProg?.total ?? 0);

  const downloadPercent = isWarmingUp
    ? 100
    : combinedTotal > 0
      ? Math.min(100, Math.round((combinedLoaded / combinedTotal) * 100))
      : loadProgress
        ? Math.min(100, Math.round(loadProgress.fraction * 100))
        : 0;

  const downloadStatusLabel = isWarmingUp
    ? 'Warming up offline AI runtime...'
    : 'Downloading offline Tilawa AI model & Quran index...';

  const downloadDetailLabel = isWarmingUp
    ? 'Almost ready'
    : combinedTotal > 0
      ? `${formatMb(combinedLoaded)} / ${formatMb(combinedTotal)} (${downloadPercent}%)`
      : 'Connecting...';

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.surface, borderColor: theme.accent },
      ]}>
      <View style={styles.headerBlock}>
        <View style={[styles.iconBadge, { backgroundColor: theme.primarySoft }]}>
          <Ionicons name="cloud-download-outline" size={24} color={theme.primary} />
        </View>
        <Text style={[styles.eyebrow, { color: theme.accent, fontFamily: Fonts.sans }]}>
          FIRST-TIME SETUP · OFFLINE VOICE AI
        </Text>
        <Text style={[styles.title, { color: theme.text, fontFamily: Fonts.serif }]}>
          Download an Offline Tilawa Model
        </Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
          Choose and download at least one offline speech model to begin verifying your recitation.
          It stays cached in your browser for instant offline use.
        </Text>
      </View>

      <View style={styles.optionsCol}>
        {TIER_OPTIONS.map((opt) => {
          const isSelected = selectedTier === opt.value;
          return (
            <Pressable
              key={opt.value}
              disabled={isDownloading}
              accessibilityRole="radio"
              accessibilityState={{ selected: isSelected, disabled: isDownloading }}
              onPress={() => setSelectedTier(opt.value)}
              style={({ pressed }) => [
                styles.optionCard,
                {
                  backgroundColor: isSelected ? theme.primarySoft : theme.surfaceTinted,
                  borderColor: isSelected ? theme.primary : theme.border,
                  opacity: isDownloading && !isSelected ? 0.6 : 1,
                },
                pressed && !isDownloading && styles.pressed,
              ]}>
              <Ionicons
                name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                size={20}
                color={isSelected ? theme.primary : theme.textMuted}
              />
              <View style={styles.optionTextCol}>
                <View style={styles.optionTitleRow}>
                  <Text style={[styles.optionTitle, { color: theme.text, fontFamily: Fonts.sans }]}>
                    {opt.title}
                  </Text>
                  {opt.badge && (
                    <View style={[styles.badge, { backgroundColor: theme.accentSoft }]}>
                      <Text style={[styles.badgeText, { color: theme.accent, fontFamily: Fonts.sans }]}>
                        {opt.badge}
                      </Text>
                    </View>
                  )}
                </View>
                <Text
                  style={[
                    styles.optionTotalHint,
                    { color: theme.primary, fontFamily: Fonts.sans },
                  ]}>
                  {opt.totalHint}
                </Text>
                <Text
                  style={[
                    styles.optionDesc,
                    { color: theme.textSecondary, fontFamily: Fonts.sans },
                  ]}>
                  {opt.description}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {errorMessage && !isDownloading && (
        <View
          style={[
            styles.errorCard,
            { backgroundColor: theme.errorSoft, borderColor: theme.error },
          ]}>
          <Text style={[styles.errorText, { color: theme.error, fontFamily: Fonts.sans }]}>
            {errorMessage}
          </Text>
        </View>
      )}

      {isDownloading ? (
        <View
          style={[
            styles.progressBox,
            { backgroundColor: theme.primarySoft, borderColor: theme.primary },
          ]}>
          <View style={styles.progressHeader}>
            <View style={styles.progressTitleRow}>
              <ActivityIndicator size="small" color={theme.primary} />
              <Text style={[styles.progressTitle, { color: theme.primary, fontFamily: Fonts.sans }]}>
                {downloadStatusLabel}
              </Text>
            </View>
            <Text style={[styles.progressDetail, { color: theme.primary, fontFamily: Fonts.sans }]}>
              {downloadDetailLabel}
            </Text>
          </View>

          <View style={[styles.progressTrack, { backgroundColor: theme.surface }]}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: theme.primary,
                  width: `${Math.max(4, downloadPercent)}%`,
                },
              ]}
            />
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={onCancelDownload}
            style={({ pressed }) => [
              styles.cancelBtn,
              { backgroundColor: theme.surface, borderColor: theme.borderStrong },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.cancelBtnText, { color: theme.text, fontFamily: Fonts.sans }]}>
              Cancel Download
            </Text>
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => onDownload(selectedTier)}
          style={({ pressed }) => [
            styles.downloadBtn,
            { backgroundColor: theme.primary },
            pressed && styles.pressed,
          ]}>
          <Ionicons name="cloud-download-outline" size={19} color={theme.primaryText} />
          <Text style={[styles.downloadBtnText, { color: theme.primaryText, fontFamily: Fonts.sans }]}>
            Download &amp; Prepare Model
          </Text>
        </Pressable>
      )}

      <View style={styles.footerNoteRow}>
        <Ionicons name="shield-checkmark-outline" size={14} color={theme.textMuted} />
        <Text style={[styles.footerNote, { color: theme.textMuted, fontFamily: Fonts.sans }]}>
          100% offline on your device via Tilawa AI · Cached locally in your browser
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Radii.xl,
    borderWidth: 1.5,
    padding: Spacing.four,
    gap: Spacing.three,
  },
  headerBlock: {
    gap: 8,
  },
  iconBadge: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  eyebrow: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '600',
  },
  subtitle: {
    fontSize: 14.5,
    lineHeight: 22,
  },
  optionsCol: {
    gap: 10,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    borderRadius: Radii.md,
    borderWidth: 1.5,
    padding: 14,
  },
  optionTextCol: {
    flex: 1,
    gap: 3,
  },
  optionTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  optionTitle: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  badge: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  optionTotalHint: {
    fontSize: 12,
    fontWeight: '600',
  },
  optionDesc: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  errorCard: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
  },
  errorText: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 20,
  },
  progressBox: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  progressHeader: {
    gap: 4,
  },
  progressTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  progressTitle: {
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  progressDetail: {
    fontSize: 13,
    fontWeight: '600',
  },
  progressTrack: {
    height: 8,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  cancelBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  cancelBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  downloadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: Radii.pill,
  },
  downloadBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  footerNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 2,
  },
  footerNote: {
    fontSize: 12,
    textAlign: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
});
