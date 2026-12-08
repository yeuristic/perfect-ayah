import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { tilawaEngine } from '@/services/tilawa/tilawaEngine';
import type {
  CheckerEvent,
  LoadProgress,
  Microphone,
  TilawaModelTier,
  TilawaSession,
  TilawaTier,
  TrackerState,
  WordRef,
} from '@/services/tilawa/types';

export type EngineStatus = 'idle' | 'loading' | 'ready' | 'error';
export type ListenStatus = 'idle' | 'starting' | 'listening' | 'checking';

export type AyahVoiceProgress = {
  ayahNumber: number;
  heardWords: number;
  furthestWord: number;
  totalWords: number;
  mistakeCount: number;
  voicePassed: boolean;
};

export type VoiceCheckResult = {
  passed: boolean;
  reason: 'passed' | 'incomplete';
  recitedAyahs: AyahVoiceProgress[];
  totalMistakeCount: number;
  heardWords: number;
  totalWords: number;
};

function groupActiveMistakesByAyah(
  mistakes: Iterable<CheckerEvent>,
  surah: number
): Map<number, number> {
  const byAyah = new Map<number, number>();
  for (const m of mistakes) {
    const isActive = m.state === 'confirmed' || (m.state === 'suspected' && m.due === true);
    if (!isActive || m.location.surah !== surah) continue;
    byAyah.set(m.location.ayah, (byAyah.get(m.location.ayah) ?? 0) + 1);
  }
  return byAyah;
}

function formatTilawaError(err: unknown): string {
  const name = err instanceof Error ? err.name : '';
  const message = err instanceof Error ? err.message : String(err ?? '');
  const reason = (err as { reason?: string } | null)?.reason;
  const stage = (err as { stage?: string } | null)?.stage;

  if (name === 'MicrophoneError') {
    if (reason === 'denied') {
      return 'Microphone permission was denied. Please allow microphone access in your browser settings and try again.';
    }
    if (reason === 'insecure-context') {
      return 'Microphone access requires a secure connection (HTTPS or localhost).';
    }
    return 'Microphone not found or unsupported by this browser.';
  }

  if (name === 'ModelIntegrityError') {
    return 'The AI model checksum could not be verified. Please check your internet connection and try again.';
  }

  if (name === 'TilawaLoadError') {
    if (stage === 'model') {
      return 'Failed to download the offline Tilawa AI model. Please check your connection and try again.';
    }
    if (stage === 'reference') {
      return 'Failed to load the Quran reference index for voice tracking.';
    }
    return 'Failed to initialize the WebAssembly AI runtime in this browser.';
  }

  if (name === 'AbortError') {
    return 'AI model loading was canceled.';
  }

  return message || 'Could not start voice verification. Please try again.';
}

export function useTilawaAyahCheck() {
  const [loadedTier, setLoadedTier] = useState<TilawaTier | null>(() =>
    tilawaEngine.getLoadedTier()
  );
  const [engineStatus, setEngineStatus] = useState<EngineStatus>(() =>
    tilawaEngine.getLoadedTier() ? 'ready' : 'idle'
  );
  const [listenStatus, setListenStatus] = useState<ListenStatus>('idle');
  const [loadProgress, setLoadProgress] = useState<LoadProgress | null>(null);
  const [stageProgress, setStageProgress] = useState<
    Partial<Record<LoadProgress['stage'], LoadProgress>>
  >({});
  const [positionState, setPositionState] = useState<TrackerState | 'idle'>('idle');
  const [heardWordCount, setHeardWordCount] = useState(0);
  const [furthestWordIndex, setFurthestWordIndex] = useState(0);
  const [ayahProgressList, setAyahProgressList] = useState<AyahVoiceProgress[]>([]);
  const [activeTrackingAyah, setActiveTrackingAyah] = useState<number | null>(null);
  const [audioLevelDb, setAudioLevelDb] = useState(-60);
  const [liveMistakeCount, setLiveMistakeCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<VoiceCheckResult | null>(null);

  const sessionRef = useRef<TilawaSession | null>(null);
  const micRef = useRef<Microphone | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const preloadAbortRef = useRef<AbortController | null>(null);
  const loadedTierRef = useRef<TilawaTier | null>(loadedTier);
  const cancelRequestedRef = useRef(false);
  const pendingStopRef = useRef<Promise<VoiceCheckResult> | null>(null);

  useEffect(() => {
    loadedTierRef.current = loadedTier;
  }, [loadedTier]);

  const targetRef = useRef<{
    surah: number;
    startAyah: number;
    toAyah: number;
    wordCounts: Record<number, number>;
  }>({
    surah: 1,
    startAyah: 1,
    toAyah: 1,
    wordCounts: { 1: 1 },
  });
  const ayahHeardRef = useRef<Map<number, { heardWords: Set<number>; furthestWord: number }>>(
    new Map()
  );
  const mistakesMapRef = useRef<Map<string, CheckerEvent>>(new Map());

  useEffect(() => {
    if (Platform.OS === 'web' && tilawaEngine.isSupported) {
      tilawaEngine.preload();
    }
  }, []);

  const buildProgressList = useCallback((mistakesByAyah: Map<number, number>): AyahVoiceProgress[] => {
    const wordCounts = targetRef.current.wordCounts;
    const sortedAyahs = Array.from(ayahHeardRef.current.keys()).sort((a, b) => a - b);

    return sortedAyahs.map((ayahNum) => {
      const entry = ayahHeardRef.current.get(ayahNum)!;
      const totalWords = wordCounts[ayahNum] ?? Math.max(1, entry.furthestWord);
      const mistakeCount = mistakesByAyah.get(ayahNum) ?? 0;
      return {
        ayahNumber: ayahNum,
        heardWords: entry.heardWords.size,
        furthestWord: entry.furthestWord,
        totalWords,
        mistakeCount,
        voicePassed: mistakeCount === 0,
      };
    });
  }, []);

  const cleanupHandles = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (unsubRef.current) {
      unsubRef.current();
      unsubRef.current = null;
    }
    const mic = micRef.current;
    micRef.current = null;
    if (mic) {
      try {
        await mic.stop();
      } catch {
        // Ignore cleanup errors
      }
    }
    const sess = sessionRef.current;
    sessionRef.current = null;
    if (sess && sess.state === 'active') {
      try {
        await sess.end();
      } catch {
        // Ignore cleanup errors
      }
    }
  }, []);

  useEffect(() => {
    const handlePageHide = () => {
      preloadAbortRef.current?.abort();
      preloadAbortRef.current = null;
      void cleanupHandles();
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('pagehide', handlePageHide);
    }
    return () => {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('pagehide', handlePageHide);
      }
      preloadAbortRef.current?.abort();
      preloadAbortRef.current = null;
      void cleanupHandles();
    };
  }, [cleanupHandles]);

  const stopAndEvaluate = useCallback(async (): Promise<VoiceCheckResult> => {
    if (pendingStopRef.current) {
      return pendingStopRef.current;
    }

    const run = (async (): Promise<VoiceCheckResult> => {
      cancelRequestedRef.current = true;
      setListenStatus('checking');

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }

      const mic = micRef.current;
      micRef.current = null;
      const sess = sessionRef.current;
      sessionRef.current = null;

      let finalMistakes: CheckerEvent[] = [];
      try {
        if (mic) {
          await mic.stop();
        }
        if (sess) {
          finalMistakes = sess.mistakes();
        }
      } catch {
        // Use accumulated mistakes if session already ended
        finalMistakes = Array.from(mistakesMapRef.current.values());
      } finally {
        if (unsubRef.current) {
          unsubRef.current();
          unsubRef.current = null;
        }
      }

      const target = targetRef.current;
      const mistakesByAyah = groupActiveMistakesByAyah(finalMistakes, target.surah);
      const progressList = buildProgressList(mistakesByAyah);

      const furthestReachedAyah =
        progressList.length > 0 ? progressList[progressList.length - 1]!.ayahNumber : target.startAyah;

      const recitedAyahs = progressList.filter((item) => {
        if (item.ayahNumber < furthestReachedAyah) {
          return true;
        }
        const requiredWords =
          item.totalWords <= 2 ? item.totalWords : Math.max(1, Math.ceil(item.totalWords * 0.6));
        return Math.max(item.heardWords, item.furthestWord) >= requiredWords;
      });

      const totalMistakeCount = recitedAyahs.reduce((sum, item) => sum + item.mistakeCount, 0);
      const passed = recitedAyahs.length > 0;
      const startEntry = ayahHeardRef.current.get(target.startAyah);
      const startTotalWords = target.wordCounts[target.startAyah] ?? 1;
      const startHeardWords = startEntry
        ? Math.max(startEntry.heardWords.size, startEntry.furthestWord)
        : 0;

      const result: VoiceCheckResult = {
        passed,
        reason: passed ? 'passed' : 'incomplete',
        recitedAyahs,
        totalMistakeCount,
        heardWords: startHeardWords,
        totalWords: startTotalWords,
      };

      setAudioLevelDb(-60);
      setListenStatus('idle');
      setLastResult(result);
      return result;
    })();

    pendingStopRef.current = run;
    try {
      return await run;
    } finally {
      pendingStopRef.current = null;
    }
  }, [buildProgressList]);

  const handleEngineEvent = useCallback(
    (event: { type: string; [key: string]: any }) => {
      const target = targetRef.current;

      if (event.type === 'position') {
        setPositionState(event.state as TrackerState);

        if (event.state === 'locked' && event.observed && event.observed[0]) {
          const top = event.observed[0];
          const wordRef: WordRef = top.word;

          if (
            wordRef.surah === target.surah &&
            wordRef.ayah >= target.startAyah &&
            wordRef.ayah <= target.toAyah
          ) {
            const spanStart: WordRef | undefined = top.span?.start;
            const fromAyah =
              spanStart && spanStart.surah === target.surah
                ? Math.max(target.startAyah, spanStart.ayah)
                : wordRef.ayah;

            for (let ayahNum = fromAyah; ayahNum <= wordRef.ayah; ayahNum++) {
              let entry = ayahHeardRef.current.get(ayahNum);
              if (!entry) {
                entry = { heardWords: new Set<number>(), furthestWord: 0 };
                ayahHeardRef.current.set(ayahNum, entry);
              }
              const maxW = target.wordCounts[ayahNum] ?? wordRef.word;
              const startW =
                spanStart && spanStart.surah === target.surah && ayahNum === spanStart.ayah
                  ? Math.max(1, spanStart.word)
                  : 1;
              const endW = ayahNum === wordRef.ayah ? Math.min(maxW, wordRef.word) : maxW;

              for (let w = startW; w <= endW; w++) {
                entry.heardWords.add(w);
              }
              if (endW > entry.furthestWord) {
                entry.furthestWord = endW;
              }
            }

            const mistakesByAyah = groupActiveMistakesByAyah(
              mistakesMapRef.current.values(),
              target.surah
            );
            const nextList = buildProgressList(mistakesByAyah);
            const totalHeard = nextList.reduce((sum, item) => sum + item.heardWords, 0);
            const totalFurthest = nextList.reduce((sum, item) => sum + item.furthestWord, 0);

            setActiveTrackingAyah(wordRef.ayah);
            setAyahProgressList(nextList);
            setHeardWordCount(totalHeard);
            setFurthestWordIndex(totalFurthest);
          }
        }
      } else if (event.type === 'checker') {
        const checker = event as CheckerEvent;
        mistakesMapRef.current.set(checker.id, checker);
        const mistakesByAyah = groupActiveMistakesByAyah(
          mistakesMapRef.current.values(),
          target.surah
        );
        let activeMistakes = 0;
        for (const count of mistakesByAyah.values()) {
          activeMistakes += count;
        }
        setLiveMistakeCount(activeMistakes);
        setAyahProgressList(buildProgressList(mistakesByAyah));
      }
    },
    [buildProgressList]
  );

  const prepareModel = useCallback(async (tier: TilawaModelTier): Promise<boolean> => {
    if (!tilawaEngine.isSupported) {
      setErrorMessage(
        tilawaEngine.getUnsupportedReason() ?? 'This device does not support voice checks.'
      );
      setEngineStatus('error');
      return false;
    }

    if (tilawaEngine.getLoadedTier() === tier) {
      loadedTierRef.current = tier;
      setLoadedTier(tier);
      setEngineStatus('ready');
      setErrorMessage(null);
      return true;
    }

    if (preloadAbortRef.current) {
      preloadAbortRef.current.abort();
      preloadAbortRef.current = null;
    }

    const controller = new AbortController();
    preloadAbortRef.current = controller;

    setStageProgress({});
    setLoadProgress(null);
    setErrorMessage(null);
    setEngineStatus('loading');

    try {
      await tilawaEngine.getTilawa({
        tier,
        signal: controller.signal,
        onProgress: (progress) => {
          if (controller.signal.aborted) return;
          setLoadProgress(progress);
          setStageProgress((prev) => ({ ...prev, [progress.stage]: progress }));
        },
      });

      if (controller.signal.aborted) {
        return false;
      }

      loadedTierRef.current = tier;
      setLoadedTier(tier);
      setEngineStatus('ready');
      return true;
    } catch (err) {
      if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
        const currentLoaded = tilawaEngine.getLoadedTier();
        loadedTierRef.current = currentLoaded;
        setLoadedTier(currentLoaded);
        setEngineStatus(currentLoaded ? 'ready' : 'idle');
        setLoadProgress(null);
        setStageProgress({});
        return false;
      }
      setErrorMessage(formatTilawaError(err));
      setEngineStatus('error');
      return false;
    } finally {
      if (preloadAbortRef.current === controller) {
        preloadAbortRef.current = null;
      }
    }
  }, []);

  const cancelModelPrepare = useCallback(() => {
    if (preloadAbortRef.current) {
      preloadAbortRef.current.abort();
      preloadAbortRef.current = null;
    }
  }, []);

  const startListening = useCallback(
    async (
      surah: number,
      startAyah: number,
      toAyah: number,
      wordCounts: Record<number, number>,
      tier: TilawaTier = 'lite'
    ) => {
      if (!tilawaEngine.isSupported) {
        setErrorMessage(
          tilawaEngine.getUnsupportedReason() ?? 'This device does not support voice checks.'
        );
        setEngineStatus('error');
        return;
      }

      // Must acquire AudioContext + stream synchronously inside the user tap gesture (iOS Safari PWA)
      const prepared = tilawaEngine.prepareMicrophone();
      cancelRequestedRef.current = false;

      await cleanupHandles();

      targetRef.current = { surah, startAyah, toAyah, wordCounts };
      ayahHeardRef.current = new Map();
      mistakesMapRef.current.clear();

      setPositionState('idle');
      setHeardWordCount(0);
      setFurthestWordIndex(0);
      setAyahProgressList([]);
      setActiveTrackingAyah(null);
      setLiveMistakeCount(0);
      setAudioLevelDb(-60);
      setErrorMessage(null);
      setLastResult(null);
      setListenStatus('starting');
      setEngineStatus(loadedTierRef.current === tier ? 'ready' : 'loading');

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const tilawa = await tilawaEngine.getTilawa({
          tier,
          signal: controller.signal,
          onProgress: (progress) => {
            setLoadProgress(progress);
            setStageProgress((prev) => ({ ...prev, [progress.stage]: progress }));
          },
        });

        if (cancelRequestedRef.current) {
          prepared?.release();
          setListenStatus('idle');
          return;
        }

        loadedTierRef.current = tier;
        setLoadedTier(tier);
        setEngineStatus('ready');

        const session = tilawa.startMemorization({
          surah,
          fromAyah: startAyah,
          toAyah,
        });

        sessionRef.current = session;
        unsubRef.current = session.subscribe(handleEngineEvent);

        const mic = await tilawa.listen(session, {
          prepared: prepared ?? undefined,
          onLevel: (db) => setAudioLevelDb(db),
          onError: (err) => {
            console.error('Tilawa listen error:', err);
          },
        });

        if (cancelRequestedRef.current) {
          await mic.stop().catch(() => {});
          setListenStatus('idle');
          return;
        }

        micRef.current = mic;
        setListenStatus('listening');
        setPositionState('acquiring');
      } catch (err) {
        prepared?.release();
        if (unsubRef.current) {
          unsubRef.current();
          unsubRef.current = null;
        }
        if (!cancelRequestedRef.current) {
          setErrorMessage(formatTilawaError(err));
          setEngineStatus((prev) => (prev === 'loading' ? 'error' : prev));
        }
        setListenStatus('idle');
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
      }
    },
    [cleanupHandles, handleEngineEvent]
  );

  const cancelListening = useCallback(async () => {
    cancelRequestedRef.current = true;
    await cleanupHandles();
    setAudioLevelDb(-60);
    setPositionState('idle');
    setListenStatus('idle');
    setAyahProgressList([]);
    setActiveTrackingAyah(null);
  }, [cleanupHandles]);

  const clearResult = useCallback(() => {
    setLastResult(null);
    setErrorMessage(null);
    setAyahProgressList([]);
    setActiveTrackingAyah(null);
  }, []);

  return {
    isSupported: tilawaEngine.isSupported,
    unsupportedReason: tilawaEngine.getUnsupportedReason(),
    loadedTier,
    engineStatus,
    listenStatus,
    loadProgress,
    stageProgress,
    positionState,
    heardWordCount,
    furthestWordIndex,
    ayahProgressList,
    activeTrackingAyah,
    audioLevelDb,
    liveMistakeCount,
    errorMessage,
    lastResult,
    prepareModel,
    cancelModelPrepare,
    startListening,
    stopAndEvaluate,
    cancelListening,
    clearResult,
  };
}
