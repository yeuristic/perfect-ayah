import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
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
import {
  LetterQuizStep,
  type AyahLetterLogEntry,
  type CompletedLetterQuizAyah,
} from '@/components/verify/letter-quiz-step';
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
import { useScreenWakeLock } from '@/hooks/use-screen-wake-lock';
import { useTheme } from '@/hooks/use-theme';
import { useTilawaAyahCheck } from '@/hooks/use-tilawa-ayah-check';
import { tilawaEngine } from '@/services/tilawa/tilawaEngine';
import type { TilawaModelTier } from '@/services/tilawa/types';
import {
  generateAyahQuestions,
  maskWordConfusedLetters,
  type AyahLetterQuestion,
  type MaskedTextSegment,
} from '@/utils/letter-quiz';
import {
  loadSurahAyahs,
  type QuranTextSource,
  type UthmaniAyah,
  type WordTranslationSegment,
} from '@/utils/quran-text';
import {
  clearVerifySession,
  loadVerifySession,
  saveVerifySession,
  type PendingBatchAyah,
} from '@/utils/verify-session-storage';

type VerifyStage = 'setup' | 'loading-ayah' | 'voice-check' | 'letter-quiz' | 'ayah-complete' | 'summary';
type UrlStepParam = 'voice' | 'quiz' | 'complete' | 'summary';

const AUTO_FOLLOW_BOTTOM_THRESHOLD = 64;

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
  surahTotalVerses: number;
  ayahNumber: number;
  ayahText: string;
  textSource: QuranTextSource;
  totalWords: number;
  wordBaseLengths: number[];
  ayahWordCounts: Record<number, number>;
  ayahWordBaseLengths: Record<number, number[]>;
  ayahWords: Record<number, string[]>;
  ayahMaskedWords: Record<number, MaskedTextSegment[][]>;
  wordTranslations?: WordTranslationSegment[];
  ayahWordTranslations?: Record<number, WordTranslationSegment[]>;
  previousAyahs: PreviousAyahCue[];
  questions: AyahLetterQuestion[];
  voiceVerified: boolean;
  voiceMistakeCount: number;
};

function computeWordBaseLengths(words: UthmaniAyah['words']): number[] {
  return words.map((w) => w.text.replace(/[\u0640\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').length);
}

function buildAyahContext(
  surahNum: number,
  ayahNum: number,
  ayahs: UthmaniAyah[],
  voiceVerified = false,
  voiceMistakeCount = 0
): ActiveAyahContext {
  const target = ayahs[ayahNum - 1];
  if (!target) {
    throw new Error(`Ayah ${ayahNum} was not found in Surah ${surahNum}.`);
  }

  const surahName = getSurahByNumber(surahNum)?.name ?? `Surah ${surahNum}`;
  const previousAyahs = buildPreviousAyahCues(surahNum, ayahNum, ayahs);
  const questions = generateAyahQuestions(surahNum, surahName, ayahNum, target.rawText);

  const ayahWordCounts: Record<number, number> = {};
  const ayahWordBaseLengths: Record<number, number[]> = {};
  const ayahWords: Record<number, string[]> = {};
  const ayahMaskedWords: Record<number, MaskedTextSegment[][]> = {};
  const ayahWordTranslations: Record<number, WordTranslationSegment[]> = {};
  for (let i = 0; i < ayahs.length; i++) {
    const item = ayahs[i]!;
    if (item.wordTranslations && item.wordTranslations.length > 0) {
      ayahWordTranslations[item.ayah] = item.wordTranslations;
    }
    if (i >= ayahNum - 1) {
      ayahWordCounts[item.ayah] = item.words.length;
      ayahWordBaseLengths[item.ayah] = computeWordBaseLengths(item.words);
      ayahWords[item.ayah] = item.words.map((w) => w.text);
      ayahMaskedWords[item.ayah] = item.words.map((w) => maskWordConfusedLetters(w.text));
    }
  }

  return {
    surahNumber: surahNum,
    surahName,
    surahTotalVerses: ayahs.length,
    ayahNumber: ayahNum,
    ayahText: target.rawText,
    textSource: target.source,
    totalWords: target.words.length,
    wordBaseLengths: ayahWordBaseLengths[ayahNum] ?? computeWordBaseLengths(target.words),
    ayahWordCounts,
    ayahWordBaseLengths,
    ayahWords,
    ayahMaskedWords,
    wordTranslations: target.wordTranslations,
    ayahWordTranslations:
      Object.keys(ayahWordTranslations).length > 0 ? ayahWordTranslations : undefined,
    previousAyahs,
    questions,
    voiceVerified,
    voiceMistakeCount,
  };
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
  const [quizQueue, setQuizQueue] = useState<ActiveAyahContext[]>([]);
  const [quizQueueIndex, setQuizQueueIndex] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [records, setRecords] = useState<VerifiedAyahRecord[]>([]);
  const [isHydratedFromUrl, setIsHydratedFromUrl] = useState(false);
  const [isScreenFocused, setIsScreenFocused] = useState(true);

  useFocusEffect(
    useCallback(() => {
      setIsScreenFocused(true);
      const completedLetterAyahs: CompletedLetterQuizAyah[] =
    stage === 'letter-quiz' && activeAyah
      ? (() => {
          const byAyah = new Map<number, CompletedLetterQuizAyah>();
          for (const rec of records) {
            if (
              rec.surahNumber === activeAyah.surahNumber &&
              rec.ayahNumber < activeAyah.ayahNumber
            ) {
              byAyah.set(rec.ayahNumber, {
                ayahNumber: rec.ayahNumber,
                ayahText: rec.ayahText,
                textSource: rec.textSource,
                logs: rec.logs,
                wordTranslations: activeAyah.ayahWordTranslations?.[rec.ayahNumber],
              });
            }
          }
          return Array.from(byAyah.values()).sort((a, b) => a.ayahNumber - b.ayahNumber);
        })()
      : [];

  return () => {
        setIsScreenFocused(false);
      };
    }, [])
  );

  const shouldKeepScreenAwake =
    isScreenFocused && (stage === 'voice-check' || tilawa.listenStatus !== 'idle');
  const { ensureAwake: ensureVoiceWakeLock } = useScreenWakeLock(
    shouldKeepScreenAwake,
    'voice-verification'
  );

  const seenRandomKeysRef = useRef<Set<string>>(new Set());
  const hydratedFromUrlRef = useRef(false);
  const lastSyncedUrlKeyRef = useRef<string | null>(null);
  const isMountedRef = useRef(true);

  const scrollViewRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const voiceAutoFollowRef = useRef(true);
  const [isVoiceAutoFollowing, setIsVoiceAutoFollowing] = useState(true);
  const lastScrollYRef = useRef(0);
  const lastContentHeightRef = useRef(0);
  const isProgrammaticScrollRef = useRef(false);
  const programmaticScrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRafRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(scrollRafRef.current);
        scrollRafRef.current = null;
      }
      if (programmaticScrollTimerRef.current) {
        clearTimeout(programmaticScrollTimerRef.current);
        programmaticScrollTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    const completedLetterAyahs: CompletedLetterQuizAyah[] =
    stage === 'letter-quiz' && activeAyah
      ? (() => {
          const byAyah = new Map<number, CompletedLetterQuizAyah>();
          for (const rec of records) {
            if (
              rec.surahNumber === activeAyah.surahNumber &&
              rec.ayahNumber < activeAyah.ayahNumber
            ) {
              byAyah.set(rec.ayahNumber, {
                ayahNumber: rec.ayahNumber,
                ayahText: rec.ayahText,
                textSource: rec.textSource,
                logs: rec.logs,
                wordTranslations: activeAyah.ayahWordTranslations?.[rec.ayahNumber],
              });
            }
          }
          return Array.from(byAyah.values()).sort((a, b) => a.ayahNumber - b.ayahNumber);
        })()
      : [];

  return () => {
      isMountedRef.current = false;
    };
  }, []);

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

    const completedLetterAyahs: CompletedLetterQuizAyah[] =
    stage === 'letter-quiz' && activeAyah
      ? (() => {
          const byAyah = new Map<number, CompletedLetterQuizAyah>();
          for (const rec of records) {
            if (
              rec.surahNumber === activeAyah.surahNumber &&
              rec.ayahNumber < activeAyah.ayahNumber
            ) {
              byAyah.set(rec.ayahNumber, {
                ayahNumber: rec.ayahNumber,
                ayahText: rec.ayahText,
                textSource: rec.textSource,
                logs: rec.logs,
                wordTranslations: activeAyah.ayahWordTranslations?.[rec.ayahNumber],
              });
            }
          }
          return Array.from(byAyah.values()).sort((a, b) => a.ayahNumber - b.ayahNumber);
        })()
      : [];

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
        voiceMistakeCount?: number;
        batchItems?: PendingBatchAyah[];
      }
    ) => {
      stopRecitation();
      setStage('loading-ayah');
      setLoadError(null);
      setQuizQueue([]);
      setQuizQueueIndex(0);
      tilawa.clearResult();

      try {
        const ayahs: UthmaniAyah[] = await loadSurahAyahs(surahNum);
        const context = buildAyahContext(
          surahNum,
          ayahNum,
          ayahs,
          options?.voiceVerified ?? false,
          options?.voiceMistakeCount ?? 0
        );

        let resolvedStage: VerifyStage = options?.targetStage ?? 'voice-check';
        if (resolvedStage === 'letter-quiz' && context.questions.length === 0) {
          resolvedStage = 'voice-check';
        }

        if (resolvedStage === 'letter-quiz' && options?.batchItems && options.batchItems.length > 0) {
          const restoredQueue = options.batchItems
            .filter((item) => item.surah === surahNum && item.ayah >= 1 && item.ayah <= ayahs.length)
            .map((item) =>
              buildAyahContext(
                item.surah,
                item.ayah,
                ayahs,
                item.voiceVerified,
                item.voiceMistakeCount
              )
            )
            .filter((ctx) => ctx.questions.length > 0);

          const matchedIndex = restoredQueue.findIndex((ctx) => ctx.ayahNumber === ayahNum);
          if (matchedIndex >= 0) {
            setQuizQueue(restoredQueue);
            setQuizQueueIndex(matchedIndex);
            setActiveAyah(restoredQueue[matchedIndex]!);
            setStage('letter-quiz');
            return;
          }
        }

        if (resolvedStage === 'letter-quiz') {
          setQuizQueue([context]);
          setQuizQueueIndex(0);
        }

        setActiveAyah(context);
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
      setQuizQueue([]);
      setQuizQueueIndex(0);
      tilawa.clearResult();

      try {
        const allPairs: Array<{ surah: number; ayah: number }> = [];
        const unseenPairs: Array<{ surah: number; ayah: number }> = [];

        for (const surahNum of pool) {
          const versesCount = getSurahByNumber(surahNum)?.verses ?? 0;
          for (let ayahNum = 1; ayahNum <= versesCount; ayahNum++) {
            const pair = { surah: surahNum, ayah: ayahNum };
            allPairs.push(pair);
            if (!seenRandomKeysRef.current.has(`${surahNum}:${ayahNum}`)) {
              unseenPairs.push(pair);
            }
          }
        }

        if (allPairs.length === 0) {
          throw new Error('No ayahs found in the selected surahs.');
        }

        let candidates = unseenPairs;
        if (candidates.length === 0) {
          seenRandomKeysRef.current.clear();
          candidates = allPairs;
        }

        // Fisher-Yates shuffle without loading every surah over the network
        const shuffled = [...candidates];
        for (let i = shuffled.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          const tmp = shuffled[i]!;
          shuffled[i] = shuffled[j]!;
          shuffled[j] = tmp;
        }

        const loadedMap = new Map<number, UthmaniAyah[]>();
        let chosen: { surah: number; ayah: number } | null = null;
        let fallbackChosen: { surah: number; ayah: number } | null = null;

        const maxSurahLoads = Math.min(pool.length, 5);
        for (const candidate of shuffled) {
          let ayahs = loadedMap.get(candidate.surah);
          if (!ayahs) {
            if (loadedMap.size >= maxSurahLoads && fallbackChosen) {
              continue;
            }
            ayahs = await loadSurahAyahs(candidate.surah);
            loadedMap.set(candidate.surah, ayahs);
          }

          const targetAyah = ayahs[candidate.ayah - 1];
          if (!targetAyah) continue;

          if (!fallbackChosen) {
            fallbackChosen = candidate;
          }

          const surahName = getSurahByNumber(candidate.surah)?.name ?? `Surah ${candidate.surah}`;
          const qs = generateAyahQuestions(
            candidate.surah,
            surahName,
            candidate.ayah,
            targetAyah.rawText
          );
          if (qs.length > 0) {
            chosen = candidate;
            break;
          }
        }

        chosen = chosen ?? fallbackChosen;
        if (!chosen) {
          throw new Error('No ayahs found in the selected surahs.');
        }

        seenRandomKeysRef.current.add(`${chosen.surah}:${chosen.ayah}`);

        const ayahs = loadedMap.get(chosen.surah)!;
        setActiveAyah(buildAyahContext(chosen.surah, chosen.ayah, ayahs, false, 0));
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
          const matchedBatchItem = stored?.pendingBatchAyahs?.find(
            (item) => item.surah === urlSurah && item.ayah === urlAyah
          );
          const voiceVerified =
            matchedBatchItem?.voiceVerified ??
            Boolean(
              stored?.activeVoiceVerified &&
                stored.activeVoiceVerified.surah === urlSurah &&
                stored.activeVoiceVerified.ayah === urlAyah &&
                stored.activeVoiceVerified.voiceVerified
            );
          void prepareSpecificAyah(urlSurah, urlAyah, {
            targetStage: 'letter-quiz',
            voiceVerified,
            voiceMistakeCount: matchedBatchItem?.voiceMistakeCount ?? 0,
            batchItems: stored?.pendingBatchAyahs,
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

    const pendingBatchAyahs: PendingBatchAyah[] | undefined =
      stage === 'letter-quiz' && quizQueue.length > 0
        ? quizQueue.slice(quizQueueIndex).map((item) => ({
            surah: item.surahNumber,
            ayah: item.ayahNumber,
            voiceVerified: item.voiceVerified,
            voiceMistakeCount: item.voiceMistakeCount,
          }))
        : undefined;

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
      pendingBatchAyahs,
    });
  }, [activeAyah, isHydratedFromUrl, quizQueue, quizQueueIndex, records, stage]);

  // Transition into batch Letter Verification when user finishes reciting
  useEffect(() => {
    if (stage !== 'voice-check' || !activeAyah || !tilawa.lastResult) return;
    if (!tilawa.lastResult.passed) return;

    const result = tilawa.lastResult;
    const surahNumber = activeAyah.surahNumber;
    tilawa.clearResult();

    void (async () => {
      try {
        const ayahs = await loadSurahAyahs(surahNumber);
        if (!isMountedRef.current) return;

        const nextQueue: ActiveAyahContext[] = [];
        const autoCompletedRecords: VerifiedAyahRecord[] = [];
        let lastContext: ActiveAyahContext | null = null;

        for (const item of result.recitedAyahs) {
          seenRandomKeysRef.current.add(`${surahNumber}:${item.ayahNumber}`);
          const ctx = buildAyahContext(
            surahNumber,
            item.ayahNumber,
            ayahs,
            item.voicePassed,
            item.mistakeCount
          );
          lastContext = ctx;

          if (!settings.skipLetterVerification && ctx.questions.length > 0) {
            nextQueue.push(ctx);
          } else {
            autoCompletedRecords.push({
              surahNumber: ctx.surahNumber,
              surahName: ctx.surahName,
              ayahNumber: ctx.ayahNumber,
              ayahText: ctx.ayahText,
              textSource: ctx.textSource,
              voiceVerified: ctx.voiceVerified,
              voiceMistakeCount: ctx.voiceMistakeCount,
              letterVerificationSkipped: settings.skipLetterVerification && ctx.questions.length > 0,
              logs: [],
            });
          }
        }

        if (autoCompletedRecords.length > 0) {
          setRecords((prev) => [...prev, ...autoCompletedRecords]);
        }

        if (nextQueue.length > 0) {
          setQuizQueue(nextQueue);
          setQuizQueueIndex(0);
          setActiveAyah(nextQueue[0]!);
          setStage('letter-quiz');
        } else if (result.recitedAyahs.length === 1 && lastContext) {
          setQuizQueue([]);
          setQuizQueueIndex(0);
          setActiveAyah(lastContext);
          setStage('ayah-complete');
        } else {
          setQuizQueue([]);
          setQuizQueueIndex(0);
          setStage('summary');
        }
      } catch (err) {
        if (!isMountedRef.current) return;
        setLoadError(err instanceof Error ? err.message : 'Unable to load Quran text.');
        setStage('setup');
      }
    })();
  }, [activeAyah, settings.skipLetterVerification, stage, tilawa]);

  const handleSkipToLetterQuiz = () => {
    if (!activeAyah) return;
    stopRecitation();
    if (activeAyah.questions.length > 0) {
      setQuizQueue([activeAyah]);
      setQuizQueueIndex(0);
      setStage('letter-quiz');
    } else {
      const record: VerifiedAyahRecord = {
        surahNumber: activeAyah.surahNumber,
        surahName: activeAyah.surahName,
        ayahNumber: activeAyah.ayahNumber,
        ayahText: activeAyah.ayahText,
        textSource: activeAyah.textSource,
        voiceVerified: false,
        voiceMistakeCount: 0,
        logs: [],
      };
      setQuizQueue([]);
      setQuizQueueIndex(0);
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
      textSource: activeAyah.textSource,
      voiceVerified: activeAyah.voiceVerified,
      voiceMistakeCount: activeAyah.voiceMistakeCount,
      logs,
    };
    setRecords((prev) => [...prev, record]);

    if (quizQueueIndex + 1 < quizQueue.length) {
      const nextIdx = quizQueueIndex + 1;
      setQuizQueueIndex(nextIdx);
      setActiveAyah(quizQueue[nextIdx]!);
      return;
    }

    const wasMultiAyahBatch = quizQueue.length > 1;
    setQuizQueue([]);
    setQuizQueueIndex(0);
    setStage(wasMultiAyahBatch ? 'summary' : 'ayah-complete');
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
      setQuizQueue([]);
      setQuizQueueIndex(0);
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
      setQuizQueue([]);
      setQuizQueueIndex(0);
      setStage('summary');
    } else {
      seenRandomKeysRef.current.clear();
      setQuizQueue([]);
      setQuizQueueIndex(0);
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

  const lastSummaryRecord = records.length > 0 ? records[records.length - 1] : undefined;
  const lastSummarySurahMeta = lastSummaryRecord
    ? getSurahByNumber(lastSummaryRecord.surahNumber)
    : undefined;
  const summaryContinueLabel =
    mode === 'random'
      ? 'Next Random Ayah →'
      : lastSummaryRecord &&
          lastSummarySurahMeta &&
          lastSummaryRecord.ayahNumber < lastSummarySurahMeta.verses
        ? `Continue from Ayah ${lastSummaryRecord.ayahNumber + 1} →`
        : undefined;

  const handleSummaryContinue =
    mode === 'random'
      ? () => {
          void prepareRandomAyah();
        }
      : lastSummaryRecord &&
          lastSummarySurahMeta &&
          lastSummaryRecord.ayahNumber < lastSummarySurahMeta.verses
        ? () => {
            void prepareSpecificAyah(
              lastSummaryRecord.surahNumber,
              lastSummaryRecord.ayahNumber + 1
            );
          }
        : undefined;

  const activeAyahKey = activeAyah ? `${activeAyah.surahNumber}:${activeAyah.ayahNumber}` : null;
  const visibleVoiceAyahs = tilawa.ayahProgressList.filter(
    (item) => Math.max(item.heardWords, item.furthestWord) > 0
  );
  const hasDetectedVoiceWords = visibleVoiceAyahs.length > 0;
  const latestVoiceAyahNumber =
    tilawa.activeTrackingAyah ??
    (visibleVoiceAyahs.length > 0
      ? visibleVoiceAyahs[visibleVoiceAyahs.length - 1]!.ayahNumber
      : null);
  const isVoiceListening = stage === 'voice-check' && tilawa.listenStatus === 'listening';
  const showJumpToLatestVoice =
    isVoiceListening && hasDetectedVoiceWords && !isVoiceAutoFollowing;

  const scrollVoiceToBottom = useCallback((animated = true) => {
    if (scrollRafRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
    }

    const performScroll = () => {
      scrollRafRef.current = null;
      isProgrammaticScrollRef.current = true;
      if (programmaticScrollTimerRef.current) {
        clearTimeout(programmaticScrollTimerRef.current);
      }
      programmaticScrollTimerRef.current = setTimeout(() => {
        isProgrammaticScrollRef.current = false;
        programmaticScrollTimerRef.current = null;
      }, animated ? 600 : 120);

      scrollViewRef.current?.scrollToEnd({ animated });
    };

    if (typeof requestAnimationFrame === 'function') {
      scrollRafRef.current = requestAnimationFrame(performScroll);
    } else {
      performScroll();
    }
  }, []);

  const handleUserScrollStart = useCallback(() => {
    isProgrammaticScrollRef.current = false;
    if (programmaticScrollTimerRef.current) {
      clearTimeout(programmaticScrollTimerRef.current);
      programmaticScrollTimerRef.current = null;
    }
  }, []);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
      const currentY = contentOffset.y;
      const prevY = lastScrollYRef.current;
      lastScrollYRef.current = currentY;

      if (!isVoiceListening) return;

      const maxScrollY = Math.max(0, contentSize.height - layoutMeasurement.height);
      const distanceFromBottom = maxScrollY - currentY;
      const isNearBottom = distanceFromBottom <= AUTO_FOLLOW_BOTTOM_THRESHOLD;

      if (isNearBottom) {
        if (!voiceAutoFollowRef.current) {
          voiceAutoFollowRef.current = true;
          setIsVoiceAutoFollowing(true);
        }
      } else if (!isProgrammaticScrollRef.current || currentY < prevY - 4) {
        isProgrammaticScrollRef.current = false;
        if (programmaticScrollTimerRef.current) {
          clearTimeout(programmaticScrollTimerRef.current);
          programmaticScrollTimerRef.current = null;
        }
        if (voiceAutoFollowRef.current) {
          voiceAutoFollowRef.current = false;
          setIsVoiceAutoFollowing(false);
        }
      }
    },
    [isVoiceListening]
  );

  const handleContentSizeChange = useCallback(
    (_contentWidth: number, contentHeight: number) => {
      const prevHeight = lastContentHeightRef.current;
      lastContentHeightRef.current = contentHeight;

      if (
        isVoiceListening &&
        hasDetectedVoiceWords &&
        voiceAutoFollowRef.current &&
        contentHeight > prevHeight + 1
      ) {
        scrollVoiceToBottom(true);
      }
    },
    [hasDetectedVoiceWords, isVoiceListening, scrollVoiceToBottom]
  );

  useEffect(() => {
    if (isVoiceListening && hasDetectedVoiceWords && voiceAutoFollowRef.current) {
      scrollVoiceToBottom(true);
    }
  }, [
    hasDetectedVoiceWords,
    isVoiceListening,
    latestVoiceAyahNumber,
    scrollVoiceToBottom,
    tilawa.furthestWordIndex,
    tilawa.heardWordCount,
    visibleVoiceAyahs.length,
  ]);

  useEffect(() => {
    voiceAutoFollowRef.current = true;
    setIsVoiceAutoFollowing(true);
    lastScrollYRef.current = 0;
    isProgrammaticScrollRef.current = false;
    if (programmaticScrollTimerRef.current) {
      clearTimeout(programmaticScrollTimerRef.current);
      programmaticScrollTimerRef.current = null;
    }
    if (scrollRafRef.current !== null && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(scrollRafRef.current);
      scrollRafRef.current = null;
    }
    scrollViewRef.current?.scrollTo({ y: 0, animated: false });
  }, [stage, activeAyahKey]);

  const completedLetterAyahs: CompletedLetterQuizAyah[] =
    stage === 'letter-quiz' && activeAyah
      ? (() => {
          const byAyah = new Map<number, CompletedLetterQuizAyah>();
          for (const rec of records) {
            if (
              rec.surahNumber === activeAyah.surahNumber &&
              rec.ayahNumber < activeAyah.ayahNumber
            ) {
              byAyah.set(rec.ayahNumber, {
                ayahNumber: rec.ayahNumber,
                ayahText: rec.ayahText,
                textSource: rec.textSource,
                logs: rec.logs,
                wordTranslations: activeAyah.ayahWordTranslations?.[rec.ayahNumber],
              });
            }
          }
          return Array.from(byAyah.values()).sort((a, b) => a.ayahNumber - b.ayahNumber);
        })()
      : [];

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
        ref={scrollViewRef}
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + Spacing.five },
        ]}
        scrollEventThrottle={32}
        onScroll={handleScroll}
        onScrollBeginDrag={handleUserScrollStart}
        onTouchMove={handleUserScrollStart}
        onContentSizeChange={handleContentSizeChange}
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
                    surahTotalVerses={activeAyah.surahTotalVerses}
                    ayahNumber={activeAyah.ayahNumber}
                    totalWords={activeAyah.totalWords}
                    wordBaseLengths={activeAyah.wordBaseLengths}
                    ayahWordBaseLengths={activeAyah.ayahWordBaseLengths}
                    ayahWords={activeAyah.ayahWords}
                    ayahMaskedWords={activeAyah.ayahMaskedWords}
                    ayahWordTranslations={activeAyah.ayahWordTranslations}
                    textSource={activeAyah.textSource}
                    previousAyahs={activeAyah.previousAyahs}
                    verifiedAyahCount={records.length}
                    selectedQari={settings.defaultQari}
                    onChangeQari={handleChangeQari}
                    showPreviousAyahCueByDefault={settings.showPreviousAyahCue}
                    arabicFontScale={settings.arabicFontScale}
                    skipLetterVerification={settings.skipLetterVerification}
                    onToggleSkipLetterVerification={(skip) => {
                      void updateSettings({ skipLetterVerification: skip });
                    }}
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
                    ayahProgressList={tilawa.ayahProgressList}
                    activeTrackingAyah={tilawa.activeTrackingAyah}
                    audioLevelDb={tilawa.audioLevelDb}
                    liveMistakeCount={tilawa.liveMistakeCount}
                    errorMessage={tilawa.errorMessage}
                    lastResult={tilawa.lastResult}
                    onStartListening={() => {
                      stopRecitation();
                      ensureVoiceWakeLock();
                      voiceAutoFollowRef.current = true;
                      setIsVoiceAutoFollowing(true);
                      void tilawa.startListening(
                        activeAyah.surahNumber,
                        activeAyah.ayahNumber,
                        activeAyah.surahTotalVerses,
                        activeAyah.ayahWordCounts,
                        settings.tilawaTier
                      );
                    }}
                    onStopAndEvaluate={() => void tilawa.stopAndEvaluate()}
                    onCancelListening={() => void tilawa.cancelListening()}
                    onSkipToLetterQuiz={handleSkipToLetterQuiz}
                    onFinishSession={() => {
                      stopRecitation();
                      setQuizQueue([]);
                      setQuizQueueIndex(0);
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
                    textSource={activeAyah.textSource}
                    totalWords={activeAyah.totalWords}
                    wordTranslations={activeAyah.wordTranslations}
                    completedAyahs={completedLetterAyahs}
                    questions={activeAyah.questions}
                    voiceVerified={activeAyah.voiceVerified}
                    voiceMistakeCount={activeAyah.voiceMistakeCount}
                    batchIndex={quizQueueIndex}
                    batchTotal={quizQueue.length || 1}
                    autoAdvance={settings.autoAdvanceLetterQuiz}
                    arabicFontScale={settings.arabicFontScale}
                    onCompleteAyah={handleCompleteLetterQuiz}
                    onFinishEarly={
                      quizQueue.length > 1
                        ? () => {
                            setQuizQueue([]);
                            setQuizQueueIndex(0);
                            setStage('summary');
                          }
                        : undefined
                    }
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
                  continueLabel={summaryContinueLabel}
                  onContinue={handleSummaryContinue}
                  onStartNewSession={() => {
                    seenRandomKeysRef.current.clear();
                    setQuizQueue([]);
                    setQuizQueueIndex(0);
                    setRecords([]);
                    setActiveAyah(null);
                    setStage('setup');
                    clearVerifySession();
                  }}
                />
              )}
            </>
          )}
        </View>
      </ScrollView>

      {showJumpToLatestVoice && (
        <View
          pointerEvents="box-none"
          style={[styles.jumpToLatestWrap, { bottom: insets.bottom + Spacing.three }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              latestVoiceAyahNumber
                ? `Jump to live Ayah ${latestVoiceAyahNumber}`
                : 'Jump to latest recited ayah'
            }
            onPress={() => {
              voiceAutoFollowRef.current = true;
              setIsVoiceAutoFollowing(true);
              scrollVoiceToBottom(true);
            }}
            style={({ pressed }) => [
              styles.jumpToLatestBtn,
              { backgroundColor: theme.primary, borderColor: theme.surface },
              pressed && styles.pressed,
            ]}>
            <Ionicons name="arrow-down" size={16} color={theme.primaryText} />
            <Text
              style={[
                styles.jumpToLatestText,
                { color: theme.primaryText, fontFamily: Fonts.sans },
              ]}>
              {latestVoiceAyahNumber ? `Live · Ayah ${latestVoiceAyahNumber}` : 'Jump to latest'}
            </Text>
          </Pressable>
        </View>
      )}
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
  jumpToLatestWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 20,
  },
  jumpToLatestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 5,
  },
  jumpToLatestText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
  },
});
