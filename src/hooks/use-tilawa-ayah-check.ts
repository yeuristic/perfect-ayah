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

export type VoiceCheckResult = {
  passed: boolean;
  reason: 'passed' | 'mistakes' | 'incomplete';
  mistakeCount: number;
  heardWords: number;
  totalWords: number;
};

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
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingStopRef = useRef<Promise<VoiceCheckResult> | null>(null);

  useEffect(() => {
    loadedTierRef.current = loadedTier;
  }, [loadedTier]);

  const targetRef = useRef<{ surah: number; ayah: number; totalWords: number }>({
    surah: 1,
    ayah: 1,
    totalWords: 1,
  });
  const heardWordsRef = useRef<Set<number>>(new Set());
  const furthestWordRef = useRef(0);
  const mistakesMapRef = useRef<Map<string, CheckerEvent>>(new Map());
  const liveMistakeCountRef = useRef(0);

  useEffect(() => {
    if (Platform.OS === 'web' && tilawaEngine.isSupported) {
      tilawaEngine.preload();
    }
  }, []);

  const clearAutoTimer = useCallback(() => {
    if (autoTimerRef.current) {
      clearTimeout(autoTimerRef.current);
      autoTimerRef.current = null;
    }
  }, []);

  const cleanupHandles = useCallback(async () => {
    clearAutoTimer();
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
  }, [clearAutoTimer]);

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
      clearAutoTimer();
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

      const confirmedMistakes = finalMistakes.filter(
        (m) => m.state === 'confirmed' || (m.state === 'suspected' && m.due === true)
      );

      const { totalWords } = targetRef.current;
      const heardCount = heardWordsRef.current.size;
      const furthest = furthestWordRef.current;
      const requiredWords =
        totalWords <= 2 ? totalWords : Math.max(1, Math.ceil(totalWords * 0.7));

      const hasCoverage = furthest >= requiredWords || heardCount >= requiredWords;
      const passed = confirmedMistakes.length === 0 && hasCoverage;
      const reason: VoiceCheckResult['reason'] =
        confirmedMistakes.length > 0 ? 'mistakes' : passed ? 'passed' : 'incomplete';

      const result: VoiceCheckResult = {
        passed,
        reason,
        mistakeCount: confirmedMistakes.length,
        heardWords: Math.max(heardCount, furthest),
        totalWords,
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
  }, [clearAutoTimer]);

  const handleEngineEvent = useCallback(
    (event: { type: string; [key: string]: any }) => {
      if (event.type === 'position') {
        setPositionState(event.state as TrackerState);

        if (event.state === 'locked' && event.observed && event.observed[0]) {
          const top = event.observed[0];
          const wordRef: WordRef = top.word;
          const target = targetRef.current;

          if (wordRef.surah === target.surah && wordRef.ayah === target.ayah) {
            heardWordsRef.current.add(wordRef.word);
            const spanStart: WordRef | undefined = top.span?.start;
            if (
              spanStart &&
              spanStart.surah === target.surah &&
              spanStart.ayah === target.ayah
            ) {
              for (let w = spanStart.word; w <= wordRef.word; w++) {
                heardWordsRef.current.add(w);
              }
            }

            if (wordRef.word > furthestWordRef.current) {
              furthestWordRef.current = wordRef.word;
              setFurthestWordIndex(wordRef.word);
            }
            setHeardWordCount(heardWordsRef.current.size);

            if (
              furthestWordRef.current >= target.totalWords &&
              target.totalWords > 0 &&
              liveMistakeCountRef.current === 0 &&
              !autoTimerRef.current
            ) {
              autoTimerRef.current = setTimeout(() => {
                void stopAndEvaluate();
              }, 900);
            }
          }
        }
      } else if (event.type === 'checker') {
        const checker = event as CheckerEvent;
        mistakesMapRef.current.set(checker.id, checker);
        const activeMistakes = Array.from(mistakesMapRef.current.values()).filter(
          (m) => m.state === 'confirmed' || (m.state === 'suspected' && m.due === true)
        ).length;
        liveMistakeCountRef.current = activeMistakes;
        setLiveMistakeCount(activeMistakes);
        if (activeMistakes > 0) {
          clearAutoTimer();
        }
      }
    },
    [clearAutoTimer, stopAndEvaluate]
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
    async (surah: number, ayah: number, totalWords: number, tier: TilawaTier = 'lite') => {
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

      targetRef.current = { surah, ayah, totalWords };
      heardWordsRef.current = new Set();
      furthestWordRef.current = 0;
      mistakesMapRef.current.clear();
      liveMistakeCountRef.current = 0;

      setPositionState('idle');
      setHeardWordCount(0);
      setFurthestWordIndex(0);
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
          fromAyah: ayah,
          toAyah: ayah,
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
  }, [cleanupHandles]);

  const clearResult = useCallback(() => {
    setLastResult(null);
    setErrorMessage(null);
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
