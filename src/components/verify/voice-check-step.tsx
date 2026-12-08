import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { Fonts, Radii, Spacing } from '@/constants/theme';
import { getQariById, QARI_CATALOG, type QariId } from '@/data/reciters';
import { toArabicIndicNumber } from '@/data/surah-catalog';
import { useTheme } from '@/hooks/use-theme';
import type { EngineStatus, ListenStatus, VoiceCheckResult } from '@/hooks/use-tilawa-ayah-check';
import type { RecitationPlaybackStatus } from '@/services/recitation/types';
import type { LoadProgress, TrackerState } from '@/services/tilawa/types';
import { getArabicFontMultiplier, type ArabicFontScale } from '@/utils/app-settings';

export type PreviousAyahItem = {
  ayahNumber: number;
  text: string;
};

type VoiceCheckStepProps = {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  totalWords: number;
  previousAyahs: PreviousAyahItem[];
  verifiedAyahCount: number;
  selectedQari: QariId;
  onChangeQari: (qari: QariId) => void;
  showPreviousAyahCueByDefault?: boolean;
  arabicFontScale?: ArabicFontScale;
  audioStatus: RecitationPlaybackStatus;
  playingAyahNumber: number | null;
  audioError: string | null;
  isAudioSupported: boolean;
  onPlayPreviousAyahs: () => void;
  onStopPreviousAyahs: () => void;
  isSupported: boolean;
  unsupportedReason: string | null;
  engineStatus: EngineStatus;
  listenStatus: ListenStatus;
  loadProgress: LoadProgress | null;
  positionState: TrackerState | 'idle';
  heardWordCount: number;
  furthestWordIndex: number;
  audioLevelDb: number;
  liveMistakeCount: number;
  errorMessage: string | null;
  lastResult: VoiceCheckResult | null;
  onStartListening: () => void;
  onStopAndEvaluate: () => void;
  onCancelListening: () => void;
  onSkipToLetterQuiz: () => void;
  onFinishSession: () => void;
};

const STAGE_LABELS: Record<LoadProgress['stage'], string> = {
  model: 'Downloading offline Tilawa AI model',
  reference: 'Loading Quran reference index',
  warmup: 'Warming up WebAssembly AI runtime',
};

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function VoiceCheckStep({
  surahNumber,
  surahName,
  ayahNumber,
  totalWords,
  previousAyahs,
  verifiedAyahCount,
  selectedQari,
  onChangeQari,
  showPreviousAyahCueByDefault = true,
  arabicFontScale = 'standard',
  audioStatus,
  playingAyahNumber,
  audioError,
  isAudioSupported,
  onPlayPreviousAyahs,
  onStopPreviousAyahs,
  isSupported,
  unsupportedReason,
  engineStatus,
  listenStatus,
  loadProgress,
  positionState,
  heardWordCount,
  furthestWordIndex,
  audioLevelDb,
  liveMistakeCount,
  errorMessage,
  lastResult,
  onStartListening,
  onStopAndEvaluate,
  onCancelListening,
  onSkipToLetterQuiz,
  onFinishSession,
}: VoiceCheckStepProps) {
  const theme = useTheme();
  const [showQariPicker, setShowQariPicker] = useState(false);
  const [isCueRevealed, setIsCueRevealed] = useState(showPreviousAyahCueByDefault);

  useEffect(() => {
    setShowQariPicker(false);
    setIsCueRevealed(showPreviousAyahCueByDefault);
  }, [surahNumber, ayahNumber, showPreviousAyahCueByDefault]);

  const fontMultiplier = getArabicFontMultiplier(arabicFontScale);
  const cueFontSize = Math.round(22 * fontMultiplier);
  const cueLineHeight = Math.round(42 * fontMultiplier);
  const activeQari = getQariById(selectedQari);
  const isAudioLoading = audioStatus === 'loading';
  const isAudioPlaying = audioStatus === 'playing';

  const isListening = listenStatus === 'listening';
  const isStarting = listenStatus === 'starting';
  const isChecking = listenStatus === 'checking';
  const isMicBusy = isListening || isStarting || isChecking;
  const levelRatio = isListening ? Math.max(0.08, Math.min(1, (audioLevelDb + 55) / 45)) : 0;

  const progressWords = Math.max(heardWordCount, furthestWordIndex);

  const getTrackerStatusText = () => {
    if (isStarting) return 'Preparing microphone & offline AI...';
    if (isChecking) return 'Evaluating your recitation...';
    if (!isListening) return 'Tap Start Reciting and recite from memory';
    if (positionState === 'locked') {
      return `Tracking · ${Math.min(progressWords, totalWords)} / ${totalWords} words recognized`;
    }
    if (positionState === 'ambiguous') return 'Matching verse opening...';
    if (positionState === 'lost') return 'Listening — please repeat clearly from the start';
    return 'Listening — recite when ready...';
  };

  return (
    <View style={styles.container}>
      <View style={styles.stepTopBar}>
        <View style={[styles.stepBadge, { backgroundColor: theme.primarySoft }]}>
          <Text style={[styles.stepBadgeText, { color: theme.primary, fontFamily: Fonts.sans }]}>
            STEP 1 OF 2 · VOICE RECITATION
          </Text>
        </View>

        {verifiedAyahCount > 0 && (
          <View style={[styles.countBadge, { backgroundColor: theme.accentSoft }]}>
            <Text style={[styles.countBadgeText, { color: theme.accent, fontFamily: Fonts.sans }]}>
              {verifiedAyahCount} {verifiedAyahCount === 1 ? 'Ayah' : 'Ayahs'} Verified
            </Text>
          </View>
        )}
      </View>

      <View
        style={[
          styles.veiledCard,
          { backgroundColor: theme.surface, borderColor: theme.accent },
        ]}>
        <View style={styles.veiledHeader}>
          <Text style={[styles.surahTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
            Surah {surahName} · Ayah {ayahNumber}
          </Text>
          <Text style={[styles.surahMeta, { color: theme.textMuted, fontFamily: Fonts.sans }]}>
            Surah {surahNumber} · {totalWords} words
          </Text>
        </View>

        <View
          style={[
            styles.veiledBox,
            { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
          ]}>
          <View style={[styles.lockCircle, { backgroundColor: theme.primarySoft }]}>
            <Ionicons name="eye-off-outline" size={24} color={theme.primary} />
          </View>
          <Text style={[styles.veiledTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
            Recite Ayah {ayahNumber} from memory
          </Text>
          <Text style={[styles.veiledBody, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
            The ayah text stays hidden until your voice recitation is verified by offline AI, then
            we unlock the letter-by-letter check.
          </Text>
        </View>

        {previousAyahs.length > 0 &&
          (!isCueRevealed ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setIsCueRevealed(true)}
              style={({ pressed }) => [
                styles.revealCueBtn,
                { backgroundColor: theme.surfaceTinted, borderColor: theme.borderStrong },
                pressed && styles.pressed,
              ]}>
              <Ionicons name="eye-outline" size={16} color={theme.primary} />
              <Text style={[styles.revealCueBtnText, { color: theme.primary, fontFamily: Fonts.sans }]}>
                {previousAyahs.length === 2
                  ? `Show Previous 2 Ayahs Cue (Ayahs ${previousAyahs[0].ayahNumber}–${previousAyahs[1].ayahNumber})`
                  : `Show Previous Ayah Cue (Ayah ${previousAyahs[0].ayahNumber})`}
              </Text>
            </Pressable>
          ) : (
            <View style={styles.cueSection}>
            <View style={styles.cueHeaderRow}>
              <View style={styles.cueHeaderTitleRow}>
                <Ionicons name="book-outline" size={15} color={theme.primary} />
                <Text style={[styles.cueHeadingText, { color: theme.text, fontFamily: Fonts.sans }]}>
                  {previousAyahs.length === 2
                    ? `Previous 2 Ayahs · Ayahs ${previousAyahs[0].ayahNumber}–${previousAyahs[1].ayahNumber}`
                    : `Previous Ayah · Ayah ${previousAyahs[0].ayahNumber}`}
                </Text>
              </View>

              {previousAyahs.length === 2 && (
                <View style={[styles.contextBadge, { backgroundColor: theme.accentSoft }]}>
                  <Text
                    style={[
                      styles.contextBadgeText,
                      { color: theme.accent, fontFamily: Fonts.sans },
                    ]}>
                    Repeated verse context
                  </Text>
                </View>
              )}
            </View>

            <View
              style={[
                styles.cueBox,
                { backgroundColor: theme.surfaceTinted, borderColor: theme.borderStrong },
              ]}>
              {previousAyahs.map((item, idx) => {
                const isItemPlaying =
                  previousAyahs.length === 2 &&
                  (isAudioPlaying || isAudioLoading) &&
                  playingAyahNumber === item.ayahNumber;

                return (
                  <View
                    key={item.ayahNumber}
                    style={[
                      styles.cueAyahBlock,
                      idx > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: theme.border,
                        paddingTop: 10,
                      },
                      isItemPlaying && {
                        backgroundColor: theme.primarySoft,
                        borderRadius: Radii.sm,
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.cueArabic,
                        {
                          color: theme.textSecondary,
                          fontFamily: Fonts.uthmani,
                          fontSize: cueFontSize,
                          lineHeight: cueLineHeight,
                        },
                        isItemPlaying && { color: theme.text },
                      ]}>
                      {item.text}
                      <Text style={{ color: theme.primary }}>
                        {` ﴿${toArabicIndicNumber(item.ayahNumber)}﴾`}
                      </Text>
                    </Text>
                  </View>
                );
              })}
            </View>

            <View style={styles.audioControlsRow}>
              <Pressable
                disabled={isMicBusy || !isAudioSupported}
                accessibilityRole="button"
                onPress={isAudioPlaying || isAudioLoading ? onStopPreviousAyahs : onPlayPreviousAyahs}
                style={({ pressed }) => [
                  styles.playCueBtn,
                  {
                    backgroundColor: isAudioPlaying ? theme.primary : theme.primarySoft,
                    borderColor: theme.primary,
                    opacity: isMicBusy || !isAudioSupported ? 0.5 : 1,
                  },
                  pressed && !isMicBusy && isAudioSupported && styles.pressed,
                ]}>
                {isAudioLoading ? (
                  <ActivityIndicator size="small" color={theme.primary} />
                ) : (
                  <Ionicons
                    name={isAudioPlaying ? 'stop' : 'volume-high-outline'}
                    size={16}
                    color={isAudioPlaying ? theme.primaryText : theme.primary}
                  />
                )}
                <Text
                  style={[
                    styles.playCueBtnText,
                    {
                      color: isAudioPlaying ? theme.primaryText : theme.primary,
                      fontFamily: Fonts.sans,
                    },
                  ]}>
                  {isAudioLoading
                    ? 'Loading Audio...'
                    : isAudioPlaying
                      ? `Stop · Playing Ayah ${playingAyahNumber ?? previousAyahs[0].ayahNumber}`
                      : previousAyahs.length === 2
                        ? 'Play Both Ayahs'
                        : 'Play Recitation'}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => setShowQariPicker((prev) => !prev)}
                style={({ pressed }) => [
                  styles.qariChipBtn,
                  {
                    backgroundColor: theme.surfaceTinted,
                    borderColor: showQariPicker ? theme.primary : theme.borderStrong,
                  },
                  pressed && styles.pressed,
                ]}>
                <Ionicons name="person-outline" size={14} color={theme.textSecondary} />
                <Text
                  style={[
                    styles.qariChipText,
                    { color: theme.textSecondary, fontFamily: Fonts.sans },
                  ]}>
                  {activeQari.shortName} ({activeQari.style})
                </Text>
                <Ionicons
                  name={showQariPicker ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={theme.textMuted}
                />
              </Pressable>
            </View>

            {showQariPicker && (
              <View
                style={[
                  styles.qariDrawer,
                  { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
                ]}>
                {QARI_CATALOG.map((qari) => {
                  const active = qari.id === selectedQari;
                  return (
                    <Pressable
                      key={qari.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      onPress={() => {
                        onChangeQari(qari.id);
                        setShowQariPicker(false);
                      }}
                      style={({ pressed }) => [
                        styles.qariOptionPill,
                        {
                          backgroundColor: active ? theme.primary : theme.surface,
                          borderColor: active ? theme.primary : theme.borderStrong,
                        },
                        pressed && styles.pressed,
                      ]}>
                      <Text
                        style={[
                          styles.qariOptionText,
                          {
                            color: active ? theme.primaryText : theme.text,
                            fontFamily: Fonts.sans,
                          },
                        ]}>
                        {qari.shortName} · {qari.style}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}

            {audioError && (
              <Text style={[styles.audioErrorText, { color: theme.error, fontFamily: Fonts.sans }]}>
                {audioError}
              </Text>
            )}
          </View>
          ))}
      </View>

      {engineStatus === 'loading' && loadProgress ? (
        <View
          style={[
            styles.loadingCard,
            { backgroundColor: theme.primarySoft, borderColor: theme.primary },
          ]}>
          <View style={styles.loadingTop}>
            <Text style={[styles.loadingTitle, { color: theme.primary, fontFamily: Fonts.sans }]}>
              {STAGE_LABELS[loadProgress.stage] ?? 'Preparing AI...'}
            </Text>
            <Text style={[styles.loadingPct, { color: theme.primary, fontFamily: Fonts.sans }]}>
              {loadProgress.fromCache
                ? 'Cached'
                : loadProgress.total > 0
                  ? `${formatMb(loadProgress.loaded)} / ${formatMb(loadProgress.total)}`
                  : `${Math.round(loadProgress.fraction * 100)}%`}
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: theme.surface }]}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: theme.primary,
                  width: `${Math.max(5, Math.round(loadProgress.fraction * 100))}%`,
                },
              ]}
            />
          </View>
          <Text style={[styles.loadingHint, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
            Downloaded once and cached offline in your browser.
          </Text>
        </View>
      ) : (
        <View
          style={[
            styles.privacyChip,
            { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
          ]}>
          <Ionicons name="shield-checkmark-outline" size={14} color={theme.primary} />
          <Text style={[styles.privacyText, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
            Powered by Tilawa (tilawa.dev) · 100% offline on your device
          </Text>
        </View>
      )}

      {lastResult && !lastResult.passed && (
        <View
          style={[
            styles.retryBanner,
            { backgroundColor: theme.errorSoft, borderColor: theme.error },
          ]}>
          <Text style={[styles.retryTitle, { color: theme.error, fontFamily: Fonts.sans }]}>
            {lastResult.reason === 'mistakes'
              ? 'Tilawa caught a recitation mismatch — the ayah stays hidden.'
              : `Only ${lastResult.heardWords} of ${lastResult.totalWords} words were captured clearly.`}
          </Text>
          <Text style={[styles.retryBody, { color: theme.text, fontFamily: Fonts.sans }]}>
            Take a breath, recite Ayah {ayahNumber} clearly from the beginning, and tap Done when
            finished.
          </Text>
        </View>
      )}

      {errorMessage && (
        <View
          style={[
            styles.retryBanner,
            { backgroundColor: theme.errorSoft, borderColor: theme.error },
          ]}>
          <Text style={[styles.retryTitle, { color: theme.error, fontFamily: Fonts.sans }]}>
            Voice check unavailable
          </Text>
          <Text style={[styles.retryBody, { color: theme.text, fontFamily: Fonts.sans }]}>
            {errorMessage}
          </Text>
        </View>
      )}

      <View
        style={[
          styles.controlsCard,
          { backgroundColor: theme.surface, borderColor: theme.border },
        ]}>
        <View style={styles.statusRow}>
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor: isListening
                  ? positionState === 'locked'
                    ? theme.success
                    : theme.accent
                  : theme.textMuted,
              },
            ]}
          />
          <Text style={[styles.statusText, { color: theme.text, fontFamily: Fonts.sans }]}>
            {getTrackerStatusText()}
          </Text>
          {isListening && liveMistakeCount > 0 && (
            <View style={[styles.mistakeBadge, { backgroundColor: theme.errorSoft }]}>
              <Text style={[styles.mistakeBadgeText, { color: theme.error, fontFamily: Fonts.sans }]}>
                {liveMistakeCount} mismatch
              </Text>
            </View>
          )}
        </View>

        {isListening && (
          <View style={[styles.levelTrack, { backgroundColor: theme.surfaceTinted }]}>
            <View
              style={[
                styles.levelFill,
                { backgroundColor: theme.primary, width: `${Math.round(levelRatio * 100)}%` },
              ]}
            />
          </View>
        )}

        {!isSupported ? (
          <View style={styles.unsupportedBox}>
            <Text style={[styles.retryBody, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
              {unsupportedReason ?? 'Voice recognition is unavailable in this environment.'}
            </Text>
            <Pressable
              onPress={onSkipToLetterQuiz}
              style={({ pressed }) => [
                styles.primaryActionBtn,
                { backgroundColor: theme.primary },
                pressed && styles.pressed,
              ]}>
              <Text
                style={[
                  styles.primaryActionText,
                  { color: theme.primaryText, fontFamily: Fonts.sans },
                ]}>
                Continue to Letter Verification →
              </Text>
            </Pressable>
          </View>
        ) : isListening || isStarting || isChecking ? (
          <View style={styles.activeButtonsRow}>
            <Pressable
              disabled={isStarting || isChecking}
              onPress={onStopAndEvaluate}
              style={({ pressed }) => [
                styles.primaryActionBtn,
                { flex: 1, backgroundColor: isChecking ? theme.borderStrong : theme.primary },
                pressed && styles.pressed,
              ]}>
              {isStarting || isChecking ? (
                <ActivityIndicator size="small" color={theme.primaryText} />
              ) : (
                <Ionicons name="checkmark-circle-outline" size={20} color={theme.primaryText} />
              )}
              <Text
                style={[
                  styles.primaryActionText,
                  { color: theme.primaryText, fontFamily: Fonts.sans },
                ]}>
                {isStarting
                  ? 'Starting Mic...'
                  : isChecking
                    ? 'Verifying...'
                    : 'Done — Verify My Recitation'}
              </Text>
            </Pressable>

            <Pressable
              onPress={onCancelListening}
              style={({ pressed }) => [
                styles.cancelBtn,
                { borderColor: theme.borderStrong, backgroundColor: theme.surfaceTinted },
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.cancelBtnText, { color: theme.text, fontFamily: Fonts.sans }]}>
                Cancel
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.idleActions}>
            <Pressable
              onPress={onStartListening}
              style={({ pressed }) => [
                styles.primaryActionBtn,
                { backgroundColor: theme.primary },
                pressed && styles.pressed,
              ]}>
              <Ionicons name="mic" size={20} color={theme.primaryText} />
              <Text
                style={[
                  styles.primaryActionText,
                  { color: theme.primaryText, fontFamily: Fonts.sans },
                ]}>
                {lastResult && !lastResult.passed ? 'Try Reciting Again' : 'Start Reciting'}
              </Text>
            </Pressable>

            {(errorMessage || (lastResult && !lastResult.passed)) && (
              <Pressable
                onPress={onSkipToLetterQuiz}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  { borderColor: theme.borderStrong, backgroundColor: theme.surfaceTinted },
                  pressed && styles.pressed,
                ]}>
                <Text
                  style={[
                    styles.secondaryBtnText,
                    { color: theme.textSecondary, fontFamily: Fonts.sans },
                  ]}>
                  Continue Without Mic →
                </Text>
              </Pressable>
            )}

            {verifiedAyahCount > 0 && (
              <Pressable
                onPress={onFinishSession}
                style={({ pressed }) => [styles.finishLink, pressed && styles.pressed]}>
                <Text
                  style={[
                    styles.finishLinkText,
                    { color: theme.textMuted, fontFamily: Fonts.sans },
                  ]}>
                  Finish Session ({verifiedAyahCount} verified)
                </Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: Spacing.three,
  },
  stepTopBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stepBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  stepBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  countBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  veiledCard: {
    borderRadius: Radii.xl,
    borderWidth: 1.5,
    padding: Spacing.three,
    gap: Spacing.three,
  },
  veiledHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  surahTitle: {
    fontSize: 26,
    fontWeight: '600',
    lineHeight: 32,
  },
  surahMeta: {
    fontSize: 13,
    fontWeight: '600',
  },
  veiledBox: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.four,
    alignItems: 'center',
    gap: 10,
  },
  lockCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  veiledTitle: {
    fontSize: 22,
    fontWeight: '600',
    textAlign: 'center',
  },
  veiledBody: {
    fontSize: 14.5,
    lineHeight: 22,
    textAlign: 'center',
    maxWidth: 460,
  },
  cueSection: {
    gap: 10,
  },
  revealCueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  revealCueBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  cueHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cueHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cueHeadingText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  contextBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  contextBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  cueBox: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 14,
    gap: 10,
  },
  cueAyahBlock: {
    width: '100%',
  },
  cueArabic: {
    fontSize: 22,
    lineHeight: 42,
    textAlign: 'right',
    writingDirection: 'rtl',
  },
  audioControlsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  playCueBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  playCueBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  qariChipBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  qariChipText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  qariDrawer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    padding: 10,
    borderRadius: Radii.md,
    borderWidth: 1,
  },
  qariOptionPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    borderWidth: 1,
  },
  qariOptionText: {
    fontSize: 12,
    fontWeight: '600',
  },
  audioErrorText: {
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: '500',
  },
  loadingCard: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  loadingTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  loadingTitle: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  loadingPct: {
    fontSize: 12,
    fontWeight: '700',
  },
  progressTrack: {
    height: 7,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  loadingHint: {
    fontSize: 12,
  },
  privacyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: Radii.md,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  privacyText: {
    fontSize: 12,
    fontWeight: '500',
  },
  retryBanner: {
    borderRadius: Radii.lg,
    borderWidth: 1,
    padding: 14,
    gap: 4,
  },
  retryTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  retryBody: {
    fontSize: 14,
    lineHeight: 20,
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  controlsCard: {
    borderRadius: Radii.xl,
    borderWidth: 1,
    padding: Spacing.three,
    gap: 12,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  statusText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
    writingDirection: 'ltr',
    textAlign: 'left',
  },
  mistakeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radii.pill,
  },
  mistakeBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  levelTrack: {
    height: 5,
    borderRadius: 99,
    overflow: 'hidden',
  },
  levelFill: {
    height: '100%',
    borderRadius: 99,
  },
  unsupportedBox: {
    gap: 10,
  },
  activeButtonsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  idleActions: {
    gap: 10,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 15,
    paddingHorizontal: 18,
    borderRadius: Radii.pill,
  },
  primaryActionText: {
    fontSize: 15.5,
    fontWeight: '700',
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 15,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14.5,
    fontWeight: '600',
  },
  secondaryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: Radii.pill,
    borderWidth: 1,
    alignItems: 'center',
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
  },
  finishLink: {
    alignSelf: 'center',
    paddingVertical: 6,
  },
  finishLinkText: {
    fontSize: 13.5,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  pressed: {
    opacity: 0.8,
  },
});
