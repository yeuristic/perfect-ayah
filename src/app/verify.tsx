import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AyahCompleteCard,
  type VerifiedAyahRecord,
} from '@/components/verify/ayah-complete-card';
import { LetterQuizStep, type AyahLetterLogEntry } from '@/components/verify/letter-quiz-step';
import { MemorizedSurahPicker } from '@/components/verify/memorized-surah-picker';
import {
  MemorizedSummaryBar,
  ModeSetup,
  VerifyModeTabs,
  type VerifyMode,
} from '@/components/verify/mode-setup';
import { SessionSummary } from '@/components/verify/session-summary';
import { TilawaModelSetupGate } from '@/components/verify/tilawa-model-setup-gate';
import { VoiceCheckStep } from '@/components/verify/voice-check-step';
import { Fonts, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { useSettings } from '@/contexts/settings-context';
import { getPreviousAyahNumbers } from '@/data/duplicate-ayahs';
import { type QariId } from '@/data/reciters';
import { getSurahByNumber } from '@/data/surah-catalog';
import { usePwaInstall } from '@/hooks/use-pwa-install';
import { useRecitationPlayer } from '@/hooks/use-recitation-player';
import { useTheme } from '@/hooks/use-theme';
import { useTilawaAyahCheck } from '@/hooks/use-tilawa-ayah-check';
import { tilawaEngine } from '@/services/tilawa/tilawaEngine';
import type { TilawaModelTier } from '@/services/tilawa/types';
import { generateAyahQuestions, type AyahLetterQuestion } from '@/utils/letter-quiz';
import { loadSurahAyahs, type UthmaniAyah } from '@/utils/quran-text';
import {
  clearVerifySession,
  loadVerifySession,
  saveVerifySession,
} from '@/utils/verify-session-storage';

type VerifyStage = 'setup' | 'loading-ayah' | 'voice-check' | 'letter-quiz' | 'ayah-complete' | 'summary';
type UrlStepParam = 'voice' | 'quiz' | 'complete' | 'summary';

function readSearchParam(
  params: Record<string, string | string[] | undefined>,
  key: string
): string | undefined {
  const raw = params[key];
  if (typeof raw === 'string' && raw.length > 0) {
    return raw;
  }
  if (Array.isArray(raw) && typeof raw[0] === 'string' && raw[0].length > 0) {
    return raw[0];
  }
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const val = new URLSearchParams(window.location.search).get(key);
    return val && val.length > 0 ? val : undefined;
  }
  return undefined;
}

function parsePositiveInt(value: string | undefined): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const num = Number(value);
  return Number.isInteger(num) && num >= 1 ? num : null;
}

function stageToUrlStep(stage: VerifyStage): UrlStepParam | undefined {
  switch (stage) {
    case 'voice-check':
      return 'voice';
    case 'letter-quiz':
      return 'quiz';
    case 'ayah-complete':
      return 'complete';
    case 'summary':
      return 'summary';
    default:
      return undefined;
  }
}

export type PreviousAyahCue = {
  ayahNumber: number;
  text: string;
};

type ActiveAyahContext = {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  ayahText: string;
  totalWords: number;
  wordBaseLengths: number[];
  previousAyahs: PreviousAyahCue[];
  questions: AyahLetterQuestion[];
  voiceVerified: boolean;
};

function computeWordBaseLengths(words: UthmaniAyah['words']): number[] {
  return words.map((w) => w.text.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').length);
}

function buildPreviousAyahCues(
  surahNum: number,
  ayahNum: number,
  ayahs: UthmaniAyah[]
): PreviousAyahCue[] {
  return getPreviousAyahNumbers(surahNum, ayahNum)
    .map((num) => {
      const text = ayahs[num - 1]?.rawText;
      return text ? { ayahNumber: num, text } : null;
    })
    .filter((item): item is PreviousAyahCue => item !== null);
}

export default function VerifyScreen() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{
    mode?: string;
    pickSurah?: string;
    edit?: string;
    surah?: string;
    ayah?: string;
    step?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { canInstall, promptInstall } = usePwaInstall();
  const tilawa = useTilawaAyahCheck();
  const recitationPlayer = useRecitationPlayer();
  const stopRecitation = recitationPlayer.stop;
  const { settings, isLoaded, memorizedSurahs, updateSettings, saveMemorizedSurahsList } =
    useSettings();

  const [mode, setMode] = useState<VerifyMode>(settings.defaultVerifyMode);
  const [pickerSurahNumber, setPickerSurahNumber] = useState<number | null>(null);
  const [isEditingMemorized, setIsEditingMemorized] = useState(false);

  const [stage, setStage] = useState<VerifyStage>('setup');
  const [activeAyah, setActiveAyah] = useState<ActiveAyahContext | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [records, setRecords] = useState<VerifiedAyahRecord[]>([]);
  const [isHydratedFromUrl, setIsHydratedFromUrl] = useState(false);

  const seenRandomKeysRef = useRef<Set<string>>(new Set());
  const hydratedFromUrlRef = useRef(false);
  const lastSyncedUrlKeyRef = useRef<string | null>(null);

  const activeTier: TilawaModelTier = settings.tilawaTier === 'full' ? 'full' : 'lite';

  const [downloadedTiers, setDownloadedTiers] = useState<TilawaModelTier[]>(() => {
    const loaded = tilawaEngine.getLoadedTier();
    return loaded === 'lite' || loaded === 'full' ? [loaded] : [];
  });
  const [checkingModels, setCheckingModels] = useState<boolean>(
    () => tilawa.isSupported && !tilawaEngine.getLoadedTier()
  );

  useEffect(() => {
    if (!isLoaded || !tilawa.isSupported) return;
    let cancelled = false;

    void tilawaEngine
      .getDownloadedTiers()
      .then((tiers) => {
        if (cancelled) return;
        const loaded = tilawaEngine.getLoadedTier();
        const merged =
          loaded === 'lite' || loaded === 'full'
            ? Array.from(new Set<TilawaModelTier>([...tiers, loaded]))
            : tiers;
        setDownloadedTiers(merged);
      })
      .catch(() => {
        // Keep previously known tiers on transient cache read failures
      })
      .finally(() => {
        if (!cancelled) {
          setCheckingModels(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isLoaded, tilawa.isSupported, settings.tilawaTier, tilawa.loadedTier]);

  useEffect(() => {
    if (!isLoaded || checkingModels || !tilawa.isSupported) return;
    if (!downloadedTiers.includes(activeTier)) return;
    if (tilawa.loadedTier === activeTier || tilawa.engineStatus !== 'idle') return;

    void tilawa.prepareModel(activeTier);
  }, [
    activeTier,
    checkingModels,
    downloadedTiers,
    isLoaded,
    tilawa,
  ]);

  const needsModelDownload =
    tilawa.isSupported && !checkingModels && downloadedTiers.length === 0;

  const handleDownloadInitialModel = useCallback(
    async (tier: TilawaModelTier) => {
      const ok = await tilawa.prepareModel(tier);
      if (ok) {
        await updateSettings({ tilawaTier: tier });
        setDownloadedTiers((prev) => (prev.includes(tier) ? prev : [...prev, tier]));
      }
    },
    [tilawa, updateSettings]
  );

  useEffect(() => {
    if (stage !== 'voice-check') {
      stopRecitation();
    }
  }, [stage, stopRecitation]);

  const handleChangeQari = useCallback(
    (nextQari: QariId) => {
      stopRecitation();
      void updateSettings({ defaultQari: nextQari });
    },
    [stopRecitation, updateSettings]
  );

  const handleOpenSettings = useCallback(() => {
    stopRecitation();
    void tilawa.cancelListening();
    router.push('/settings');
  }, [router, stopRecitation, tilawa]);

  const prepareSpecificAyah = useCallback(
    async (
      surahNum: number,
      ayahNum: number,
      options?: {
        targetStage?: 'voice-check' | 'letter-quiz' | 'ayah-complete';
        voiceVerified?: boolean;
      }
    ) => {
      stopRecitation();
      setStage('loading-ayah');
      setLoadError(null);
      tilawa.clearResult();

      try {
        const ayahs: UthmaniAyah[] = await loadSurahAyahs(surahNum);
        const target = ayahs[ayahNum - 1];
        if (!target) {
          throw new Error(`Ayah ${ayahNum} was not found in Surah ${surahNum}.`);
        }

        const surahName = getSurahByNumber(surahNum)?.name ?? `Surah ${surahNum}`;
        const previousAyahs = buildPreviousAyahCues(surahNum, ayahNum, ayahs);
        const questions = generateAyahQuestions(surahNum, surahName, ayahNum, target.rawText);

        let resolvedStage: VerifyStage = options?.targetStage ?? 'voice-check';
        if (resolvedStage === 'letter-quiz' && questions.length === 0) {
          resolvedStage = 'voice-check';
        }

        setActiveAyah({
          surahNumber: surahNum,
          surahName,
          ayahNumber: ayahNum,
          ayahText: target.rawText,
          totalWords: target.words.length,
          wordBaseLengths: computeWordBaseLengths(target.words),
          previousAyahs,
          questions,
          voiceVerified: options?.voiceVerified ?? false,
        });
        setStage(resolvedStage);
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Unable to load Quran text.');
        setStage('setup');
      }
    },
    [stopRecitation, tilawa]
  );

  const prepareRandomAyah = useCallback(
    async (overridePool?: number[]) => {
      const pool = overridePool ?? memorizedSurahs ?? [];
      if (pool.length === 0) return;

      stopRecitation();
      setStage('loading-ayah');
      setLoadError(null);
      tilawa.clearResult();

      try {
        const candidates: Array<{ surah: number; ayah: number; hasQuiz: boolean }> = [];
        const loadedMap = new Map<number, UthmaniAyah[]>();

        for (const surahNum of pool) {
          const ayahs = await loadSurahAyahs(surahNum);
          loadedMap.set(surahNum, ayahs);
          const surahName = getSurahByNumber(surahNum)?.name ?? `Surah ${surahNum}`;
          for (const a of ayahs) {
            const key = `${surahNum}:${a.ayah}`;
            if (seenRandomKeysRef.current.has(key)) continue;
            const qs = generateAyahQuestions(surahNum, surahName, a.ayah, a.rawText);
            candidates.push({ surah: surahNum, ayah: a.ayah, hasQuiz: qs.length > 0 });
          }
        }

        let effectiveCandidates = candidates;
        if (effectiveCandidates.length === 0) {
          seenRandomKeysRef.current.clear();
          for (const surahNum of pool) {
            const ayahs = loadedMap.get(surahNum) ?? [];
            const surahName = getSurahByNumber(surahNum)?.name ?? `Surah ${surahNum}`;
            for (const a of ayahs) {
              const qs = generateAyahQuestions(surahNum, surahName, a.ayah, a.rawText);
              effectiveCandidates.push({ surah: surahNum, ayah: a.ayah, hasQuiz: qs.length > 0 });
            }
          }
        }

        const withQuiz = effectiveCandidates.filter((c) => c.hasQuiz);
        const pickPool = withQuiz.length > 0 ? withQuiz : effectiveCandidates;
        const chosen = pickPool[Math.floor(Math.random() * pickPool.length)];
        if (!chosen) {
          throw new Error('No ayahs found in the selected surahs.');
        }

        seenRandomKeysRef.current.add(`${chosen.surah}:${chosen.ayah}`);

        const ayahs = loadedMap.get(chosen.surah)!;
        const target = ayahs[chosen.ayah - 1]!;
        const surahName = getSurahByNumber(chosen.surah)?.name ?? `Surah ${chosen.surah}`;
        const previousAyahs = buildPreviousAyahCues(chosen.surah, chosen.ayah, ayahs);
        const questions = generateAyahQuestions(
          chosen.surah,
          surahName,
          chosen.ayah,
          target.rawText
        );

        setActiveAyah({
          surahNumber: chosen.surah,
          surahName,
          ayahNumber: chosen.ayah,
          ayahText: target.rawText,
          totalWords: target.words.length,
          wordBaseLengths: computeWordBaseLengths(target.words),
          previousAyahs,
          questions,
          voiceVerified: false,
        });
        setStage('voice-check');
      } catch (err) {
        setLoadError(err instanceof Error ? err.message : 'Unable to prepare random ayah.');
        setStage('setup');
      }
    },
    [memorizedSurahs, stopRecitation, tilawa]
  );

  // Hydrate initial state from URL query params and sessionStorage once ready
  useEffect(() => {
    if (!isLoaded || checkingModels || needsModelDownload || hydratedFromUrlRef.current) return;
    hydratedFromUrlRef.current = true;

    const stored = loadVerifySession();
    if (stored) {
      setRecords(stored.records);
      seenRandomKeysRef.current = new Set(stored.seenRandomKeys);
    }

    const rawMode = readSearchParam(params, 'mode');
    const resolvedMode: VerifyMode =
      rawMode === 'random' || rawMode === 'specific' ? rawMode : settings.defaultVerifyMode;
    setMode(resolvedMode);

    const urlStep = readSearchParam(params, 'step');
    const urlSurah = parsePositiveInt(readSearchParam(params, 'surah'));
    const urlAyah = parsePositiveInt(readSearchParam(params, 'ayah'));
    const urlPickSurah = parsePositiveInt(readSearchParam(params, 'pickSurah'));
    const urlEdit = readSearchParam(params, 'edit') === '1';

    if (urlStep === 'summary') {
      if ((stored?.records.length ?? 0) > 0) {
        setStage('summary');
      }
    } else if (
      (urlStep === 'voice' || urlStep === 'quiz' || urlStep === 'complete') &&
      urlSurah &&
      urlAyah
    ) {
      const surahInfo = getSurahByNumber(urlSurah);
      if (surahInfo && urlAyah <= surahInfo.verses) {
        if (urlStep === 'complete') {
          if ((stored?.records.length ?? 0) > 0) {
            const matchedRecord = stored?.records.find(
              (r) => r.surahNumber === urlSurah && r.ayahNumber === urlAyah
            );
            const voiceVerified =
              matchedRecord?.voiceVerified ??
              (stored?.activeVoiceVerified?.surah === urlSurah &&
              stored?.activeVoiceVerified?.ayah === urlAyah
                ? stored.activeVoiceVerified.voiceVerified
                : true);
            void prepareSpecificAyah(urlSurah, urlAyah, {
              targetStage: 'ayah-complete',
              voiceVerified,
            });
          } else {
            void prepareSpecificAyah(urlSurah, urlAyah, {
              targetStage: 'voice-check',
              voiceVerified: false,
            });
          }
        } else if (urlStep === 'quiz') {
          const voiceVerified = Boolean(
            stored?.activeVoiceVerified &&
              stored.activeVoiceVerified.surah === urlSurah &&
              stored.activeVoiceVerified.ayah === urlAyah &&
              stored.activeVoiceVerified.voiceVerified
          );
          void prepareSpecificAyah(urlSurah, urlAyah, {
            targetStage: 'letter-quiz',
            voiceVerified,
          });
        } else {
          void prepareSpecificAyah(urlSurah, urlAyah, {
            targetStage: 'voice-check',
            voiceVerified: false,
          });
        }
      }
    } else if (resolvedMode === 'specific' && urlPickSurah) {
      const surahInfo = getSurahByNumber(urlPickSurah);
      if (surahInfo) {
        setPickerSurahNumber(urlPickSurah);
      }
    } else if (resolvedMode === 'random' && urlEdit && (memorizedSurahs?.length ?? 0) > 0) {
      setIsEditingMemorized(true);
    }

    setIsHydratedFromUrl(true);
  }, [
    checkingModels,
    isLoaded,
    memorizedSurahs,
    needsModelDownload,
    params,
    prepareSpecificAyah,
    settings.defaultVerifyMode,
  ]);

  const hasMemorizedSurahs = Boolean(memorizedSurahs && memorizedSurahs.length > 0);
  const isRandomSetupOrEdit =
    stage === 'setup' && mode === 'random' && (!hasMemorizedSurahs || isEditingMemorized);
  const showModeTabs =
    isLoaded && !checkingModels && !needsModelDownload && isHydratedFromUrl && stage === 'setup';

  // Sync URL query params whenever hydrated verify state changes
  useEffect(() => {
    if (!isHydratedFromUrl || needsModelDownload || stage === 'loading-ayah') return;

    const isRandomEditing =
      stage === 'setup' && mode === 'random' && isEditingMemorized && hasMemorizedSurahs;

    const step = stageToUrlStep(stage);
    const hasActiveAyah =
      (stage === 'voice-check' || stage === 'letter-quiz' || stage === 'ayah-complete') &&
      Boolean(activeAyah);
    const surah = hasActiveAyah && activeAyah ? String(activeAyah.surahNumber) : undefined;
    const ayah = hasActiveAyah && activeAyah ? String(activeAyah.ayahNumber) : undefined;
    const pickSurah =
      stage === 'setup' && mode === 'specific' && pickerSurahNumber
        ? String(pickerSurahNumber)
        : undefined;
    const edit = isRandomEditing ? '1' : undefined;

    const syncKey = JSON.stringify([mode, step, surah, ayah, pickSurah, edit]);
    if (syncKey === lastSyncedUrlKeyRef.current) return;
    lastSyncedUrlKeyRef.current = syncKey;

    router.setParams({
      mode,
      step,
      surah,
      ayah,
      pickSurah,
      edit,
    } as Record<string, string | undefined>);
  }, [
    activeAyah,
    hasMemorizedSurahs,
    isEditingMemorized,
    isHydratedFromUrl,
    mode,
    needsModelDownload,
    pickerSurahNumber,
    router,
    stage,
  ]);

  // Persist active session records and flags in web sessionStorage
  useEffect(() => {
    if (!isHydratedFromUrl) return;
    if (stage === 'setup' && records.length === 0 && !activeAyah) {
      clearVerifySession();
      return;
    }

    saveVerifySession({
      records,
      seenRandomKeys: Array.from(seenRandomKeysRef.current),
      activeVoiceVerified: activeAyah
        ? {
            surah: activeAyah.surahNumber,
            ayah: activeAyah.ayahNumber,
            voiceVerified: activeAyah.voiceVerified,
          }
        : undefined,
    });
  }, [activeAyah, isHydratedFromUrl, records, stage]);

  // Transition automatically when tilawa.lastResult passes (either auto-complete or manual stop)
  useEffect(() => {
    if (stage !== 'voice-check' || !activeAyah || !tilawa.lastResult) return;
    if (!tilawa.lastResult.passed) return;

    const updatedAyah: ActiveAyahContext = { ...activeAyah, voiceVerified: true };
    setActiveAyah(updatedAyah);

    if (updatedAyah.questions.length > 0) {
      setStage('letter-quiz');
    } else {
      const record: VerifiedAyahRecord = {
        surahNumber: updatedAyah.surahNumber,
        surahName: updatedAyah.surahName,
        ayahNumber: updatedAyah.ayahNumber,
        ayahText: updatedAyah.ayahText,
        voiceVerified: true,
        logs: [],
      };
      setRecords((prev) => [...prev, record]);
      setStage('ayah-complete');
    }
  }, [activeAyah, stage, tilawa.lastResult]);

  const handleSkipToLetterQuiz = () => {
    if (!activeAyah) return;
    stopRecitation();
    if (activeAyah.questions.length > 0) {
      setStage('letter-quiz');
    } else {
      const record: VerifiedAyahRecord = {
        surahNumber: activeAyah.surahNumber,
        surahName: activeAyah.surahName,
        ayahNumber: activeAyah.ayahNumber,
        ayahText: activeAyah.ayahText,
        voiceVerified: false,
        logs: [],
      };
      setRecords((prev) => [...prev, record]);
      setStage('ayah-complete');
    }
  };

  const handleCompleteLetterQuiz = (logs: AyahLetterLogEntry[]) => {
    if (!activeAyah) return;
    const record: VerifiedAyahRecord = {
      surahNumber: activeAyah.surahNumber,
      surahName: activeAyah.surahName,
      ayahNumber: activeAyah.ayahNumber,
      ayahText: activeAyah.ayahText,
      voiceVerified: activeAyah.voiceVerified,
      logs,
    };
    setRecords((prev) => [...prev, record]);
    setStage('ayah-complete');
  };

  const handleContinueNextAyah = () => {
    if (!activeAyah) return;
    if (mode === 'random') {
      void prepareRandomAyah();
    } else {
      const info = getSurahByNumber(activeAyah.surahNumber);
      if (info && activeAyah.ayahNumber < info.verses) {
        void prepareSpecificAyah(activeAyah.surahNumber, activeAyah.ayahNumber + 1);
      } else {
        setStage('summary');
      }
    }
  };

  const handleSwitchMode = useCallback(
    (nextMode: VerifyMode) => {
      if (nextMode === mode) return;
      stopRecitation();
      void tilawa.cancelListening();
      setPickerSurahNumber(null);
      setIsEditingMemorized(false);
      setActiveAyah(null);
      setLoadError(null);
      setRecords([]);
      seenRandomKeysRef.current.clear();
      setStage('setup');
      setMode(nextMode);
    },
    [mode, stopRecitation, tilawa]
  );

  const handleStartEditMemorized = useCallback(() => {
    stopRecitation();
    void tilawa.cancelListening();
    setIsEditingMemorized(true);
  }, [stopRecitation, tilawa]);

  const headerBackLabel =
    stage === 'setup' && mode === 'random' && isEditingMemorized && hasMemorizedSurahs
      ? 'Back'
      : stage === 'setup'
        ? 'Home'
        : 'Exit';

  const handleHeaderBack = () => {
    if (stage === 'setup' && mode === 'random' && isEditingMemorized && hasMemorizedSurahs) {
      setIsEditingMemorized(false);
      return;
    }

    if (stage === 'setup') {
      stopRecitation();
      void tilawa.cancelListening();
      if (router.canGoBack()) {
        router.back();
      } else {
        router.replace('/');
      }
      return;
    }

    stopRecitation();
    void tilawa.cancelListening();
    if (records.length > 0 && stage !== 'summary') {
      setStage('summary');
    } else {
      seenRandomKeysRef.current.clear();
      setRecords([]);
      setActiveAyah(null);
      setStage('setup');
      clearVerifySession();
    }
  };

  const activeSurahMeta = activeAyah ? getSurahByNumber(activeAyah.surahNumber) : undefined;
  const hasNextInSurah = Boolean(
    activeAyah && activeSurahMeta && activeAyah.ayahNumber < activeSurahMeta.verses
  );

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
        <title>Perfect Ayah — Recitation &amp; Letter Verification</title>
      </Head>

      <View
        style={[
          styles.header,
          { backgroundColor: theme.background, borderBottomColor: theme.border },
        ]}>
        <View style={styles.headerInner}>
          <Pressable
            accessibilityRole="button"
            onPress={handleHeaderBack}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}>
            <Ionicons name="arrow-back" size={18} color={theme.text} />
            <Text style={[styles.backText, { color: theme.text, fontFamily: Fonts.sans }]}>
              {headerBackLabel}
            </Text>
          </Pressable>

          <Text style={[styles.headerTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
            Perfect Ayah
          </Text>

          {!needsModelDownload && (
            <View style={styles.headerRight}>
              <View style={[styles.modePill, { backgroundColor: theme.primarySoft }]}>
                <Text style={[styles.modePillText, { color: theme.primary, fontFamily: Fonts.sans }]}>
                  {mode === 'random' ? 'Random' : 'Surah'}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Open settings"
                onPress={handleOpenSettings}
                style={({ pressed }) => [
                  styles.settingsIconBtn,
                  { backgroundColor: theme.surfaceTinted, borderColor: theme.border },
                  pressed && styles.pressed,
                ]}>
                <Ionicons name="settings-outline" size={18} color={theme.text} />
              </Pressable>
            </View>
          )}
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
          {loadError && (
            <View
              style={[
                styles.errorCard,
                { backgroundColor: theme.errorSoft, borderColor: theme.error },
              ]}>
              <Text style={[styles.errorText, { color: theme.error, fontFamily: Fonts.sans }]}>
                {loadError}
              </Text>
            </View>
          )}

          {!isLoaded || checkingModels || (!needsModelDownload && !isHydratedFromUrl) ? (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={theme.primary} />
              <Text
                style={[
                  styles.loadingLabel,
                  { color: theme.textSecondary, fontFamily: Fonts.sans },
                ]}>
                Checking offline AI model...
              </Text>
            </View>
          ) : needsModelDownload ? (
            <TilawaModelSetupGate
              initialTier={activeTier}
              isDownloading={tilawa.engineStatus === 'loading'}
              stageProgress={tilawa.stageProgress}
              loadProgress={tilawa.loadProgress}
              errorMessage={tilawa.errorMessage}
              onDownload={(tier) => {
                void handleDownloadInitialModel(tier);
              }}
              onCancelDownload={tilawa.cancelModelPrepare}
            />
          ) : (
            <>
              {showModeTabs && <VerifyModeTabs mode={mode} onChangeMode={handleSwitchMode} />}

              {stage === 'setup' && mode === 'random' && (
                isRandomSetupOrEdit ? (
                  <MemorizedSurahPicker
                    initialSelection={memorizedSurahs ?? [1, 112, 113, 114]}
                    submitLabel={
                      hasMemorizedSurahs ? 'Save Memorized Surahs' : 'Save & Start Verification'
                    }
                    onCancel={hasMemorizedSurahs ? () => setIsEditingMemorized(false) : undefined}
                    onSave={async (numbers) => {
                      const wasFirstTime = !hasMemorizedSurahs;
                      await saveMemorizedSurahsList(numbers);
                      setIsEditingMemorized(false);
                      if (wasFirstTime) {
                        setRecords([]);
                        seenRandomKeysRef.current.clear();
                        void prepareRandomAyah(numbers);
                      }
                    }}
                  />
                ) : (
                  <MemorizedSummaryBar
                    memorizedSurahs={memorizedSurahs ?? []}
                    onEdit={handleStartEditMemorized}
                    onStartRandom={() => {
                      setRecords([]);
                      seenRandomKeysRef.current.clear();
                      void prepareRandomAyah();
                    }}
                  />
                )
              )}

              {mode === 'specific' && stage === 'setup' && (
                <ModeSetup
                  hideModeTabs
                  mode={mode}
                  onChangeMode={handleSwitchMode}
                  pickerSurahNumber={pickerSurahNumber}
                  onChangePickerSurahNumber={setPickerSurahNumber}
                  tier={settings.tilawaTier}
                  selectedQari={settings.defaultQari}
                  onOpenSettings={handleOpenSettings}
                  canInstallPwa={canInstall}
                  onInstallPwa={() => void promptInstall()}
                  isSupported={tilawa.isSupported}
                  aiStatus={tilawa.engineStatus}
                  isActiveTierReady={
                    tilawa.loadedTier === activeTier && tilawa.engineStatus === 'ready'
                  }
                  isActiveTierDownloaded={
                    !tilawa.isSupported || downloadedTiers.includes(activeTier)
                  }
                  onDownloadActiveTier={() => {
                    void handleDownloadInitialModel(activeTier);
                  }}
                  onStartSpecific={(surahNum, ayahNum) => {
                    setRecords([]);
                    void prepareSpecificAyah(surahNum, ayahNum);
                  }}
                />
              )}

              {stage === 'loading-ayah' && (
                <View style={styles.centerBox}>
                  <ActivityIndicator size="large" color={theme.primary} />
                  <Text
                    style={[
                      styles.loadingLabel,
                      { color: theme.textSecondary, fontFamily: Fonts.sans },
                    ]}>
                    Preparing ayah verification...
                  </Text>
                </View>
              )}

              {stage === 'voice-check' && activeAyah && (
                  <VoiceCheckStep
                    surahNumber={activeAyah.surahNumber}
                    surahName={activeAyah.surahName}
                    ayahNumber={activeAyah.ayahNumber}
                    totalWords={activeAyah.totalWords}
                    wordBaseLengths={activeAyah.wordBaseLengths}
                    previousAyahs={activeAyah.previousAyahs}
                    verifiedAyahCount={records.length}
                    selectedQari={settings.defaultQari}
                    onChangeQari={handleChangeQari}
                    showPreviousAyahCueByDefault={settings.showPreviousAyahCue}
                    arabicFontScale={settings.arabicFontScale}
                    audioStatus={recitationPlayer.status}
                    playingAyahNumber={recitationPlayer.activeAyahNumber}
                    audioError={recitationPlayer.errorMessage}
                    isAudioSupported={recitationPlayer.isSupported}
                    onPlayPreviousAyahs={() =>
                      void recitationPlayer.playAyahs(
                        activeAyah.surahNumber,
                        activeAyah.previousAyahs.map((item) => item.ayahNumber),
                        settings.defaultQari
                      )
                    }
                    onStopPreviousAyahs={stopRecitation}
                    isSupported={tilawa.isSupported}
                    unsupportedReason={tilawa.unsupportedReason}
                    engineStatus={tilawa.engineStatus}
                    listenStatus={tilawa.listenStatus}
                    loadProgress={tilawa.loadProgress}
                    positionState={tilawa.positionState}
                    heardWordCount={tilawa.heardWordCount}
                    furthestWordIndex={tilawa.furthestWordIndex}
                    audioLevelDb={tilawa.audioLevelDb}
                    liveMistakeCount={tilawa.liveMistakeCount}
                    errorMessage={tilawa.errorMessage}
                    lastResult={tilawa.lastResult}
                    onStartListening={() => {
                      stopRecitation();
                      void tilawa.startListening(
                        activeAyah.surahNumber,
                        activeAyah.ayahNumber,
                        activeAyah.totalWords,
                        settings.tilawaTier
                      );
                    }}
                    onStopAndEvaluate={() => void tilawa.stopAndEvaluate()}
                    onCancelListening={() => void tilawa.cancelListening()}
                    onSkipToLetterQuiz={handleSkipToLetterQuiz}
                    onFinishSession={() => {
                      stopRecitation();
                      setStage('summary');
                    }}
                  />
                )}

              {stage === 'letter-quiz' && activeAyah && (
                  <LetterQuizStep
                    key={`${activeAyah.surahNumber}-${activeAyah.ayahNumber}`}
                    surahName={activeAyah.surahName}
                    ayahNumber={activeAyah.ayahNumber}
                    ayahText={activeAyah.ayahText}
                    questions={activeAyah.questions}
                    voiceVerified={activeAyah.voiceVerified}
                    autoAdvance={settings.autoAdvanceLetterQuiz}
                    arabicFontScale={settings.arabicFontScale}
                    onCompleteAyah={handleCompleteLetterQuiz}
                  />
                )}

              {stage === 'ayah-complete' && records.length > 0 && (
                  <AyahCompleteCard
                    record={records[records.length - 1]!}
                    totalAyahsVerified={records.length}
                    isRandomMode={mode === 'random'}
                    hasNextInSurah={hasNextInSurah}
                    arabicFontScale={settings.arabicFontScale}
                    onContinue={handleContinueNextAyah}
                    onFinishSession={() => setStage('summary')}
                  />
                )}

              {stage === 'summary' && (
                <SessionSummary
                  records={records}
                  arabicFontScale={settings.arabicFontScale}
                  onStartNewSession={() => {
                    seenRandomKeysRef.current.clear();
                    setRecords([]);
                    setActiveAyah(null);
                    setStage('setup');
                    clearVerifySession();
                  }}
                  onGoHome={() => router.replace('/')}
                />
              )}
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
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  settingsIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: Radii.pill,
  },
  modePillText: {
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
  errorCard: {
    borderRadius: Radii.md,
    borderWidth: 1,
    padding: 12,
  },
  errorText: {
    fontSize: 14,
    fontWeight: '600',
  },
  centerBox: {
    paddingVertical: Spacing.six,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingLabel: {
    fontSize: 14.5,
    fontWeight: '500',
  },
  pressed: {
    opacity: 0.78,
  },
});
