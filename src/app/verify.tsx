import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  AyahCompleteCard,
  type VerifiedAyahRecord,
} from '@/components/verify/ayah-complete-card';
import { LetterQuizStep, type AyahLetterLogEntry } from '@/components/verify/letter-quiz-step';
import { ModeSetup, type VerifyMode } from '@/components/verify/mode-setup';
import { SessionSummary } from '@/components/verify/session-summary';
import { VoiceCheckStep } from '@/components/verify/voice-check-step';
import { Fonts, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { getPreviousAyahNumbers } from '@/data/duplicate-ayahs';
import { DEFAULT_QARI_ID, type QariId } from '@/data/reciters';
import { getSurahByNumber } from '@/data/surah-catalog';
import { usePwaInstall } from '@/hooks/use-pwa-install';
import { useRecitationPlayer } from '@/hooks/use-recitation-player';
import { useTheme } from '@/hooks/use-theme';
import { useTilawaAyahCheck } from '@/hooks/use-tilawa-ayah-check';
import type { TilawaTier } from '@/services/tilawa/types';
import { generateAyahQuestions, type AyahLetterQuestion } from '@/utils/letter-quiz';
import { loadMemorizedSurahs, saveMemorizedSurahs } from '@/utils/memorized-storage';
import { loadSurahAyahs, type UthmaniAyah } from '@/utils/quran-text';
import { loadSelectedQari, saveSelectedQari } from '@/utils/reciter-storage';

type VerifyStage = 'setup' | 'loading-ayah' | 'voice-check' | 'letter-quiz' | 'ayah-complete' | 'summary';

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
  previousAyahs: PreviousAyahCue[];
  questions: AyahLetterQuestion[];
  voiceVerified: boolean;
};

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
  const insets = useSafeAreaInsets();
  const { canInstall, promptInstall } = usePwaInstall();
  const tilawa = useTilawaAyahCheck();
  const recitationPlayer = useRecitationPlayer();
  const stopRecitation = recitationPlayer.stop;

  const [mode, setMode] = useState<VerifyMode>('specific');
  const [selectedSurah, setSelectedSurah] = useState<number>(1);
  const [startAyah, setStartAyah] = useState<number>(1);
  const [memorizedSurahs, setMemorizedSurahs] = useState<number[] | null>(null);
  const [loadingStorage, setLoadingStorage] = useState(true);
  const [tier, setTier] = useState<TilawaTier>('lite');
  const [selectedQari, setSelectedQari] = useState<QariId>(DEFAULT_QARI_ID);

  const [stage, setStage] = useState<VerifyStage>('setup');
  const [activeAyah, setActiveAyah] = useState<ActiveAyahContext | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [records, setRecords] = useState<VerifiedAyahRecord[]>([]);

  const seenRandomKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let cancelled = false;
    Promise.all([loadMemorizedSurahs(), loadSelectedQari()])
      .then(([saved, savedQari]) => {
        if (!cancelled) {
          setMemorizedSurahs(saved);
          setSelectedQari(savedQari);
          setLoadingStorage(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMemorizedSurahs(null);
          setLoadingStorage(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (stage !== 'voice-check') {
      stopRecitation();
    }
  }, [stage, stopRecitation]);

  const handleChangeQari = useCallback(
    (nextQari: QariId) => {
      stopRecitation();
      setSelectedQari(nextQari);
      void saveSelectedQari(nextQari);
    },
    [stopRecitation]
  );

  const prepareSpecificAyah = useCallback(
    async (surahNum: number, ayahNum: number) => {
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

        setActiveAyah({
          surahNumber: surahNum,
          surahName,
          ayahNumber: ayahNum,
          ayahText: target.rawText,
          totalWords: target.words.length,
          previousAyahs,
          questions,
          voiceVerified: false,
        });
        setStage('voice-check');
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

  const handleHeaderBack = () => {
    if (stage === 'setup') {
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
      setRecords([]);
      setActiveAyah(null);
      setStage('setup');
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
              {stage === 'setup' ? 'Home' : 'Exit'}
            </Text>
          </Pressable>

          <Text style={[styles.headerTitle, { color: theme.text, fontFamily: Fonts.serif }]}>
            Perfect Ayah
          </Text>

          <View style={[styles.modePill, { backgroundColor: theme.primarySoft }]}>
            <Text style={[styles.modePillText, { color: theme.primary, fontFamily: Fonts.sans }]}>
              {mode === 'random' ? 'Random' : 'Surah'}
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

          {stage === 'setup' &&
            (loadingStorage ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color={theme.primary} />
              </View>
            ) : (
              <ModeSetup
                mode={mode}
                onChangeMode={setMode}
                selectedSurah={selectedSurah}
                onChangeSurah={setSelectedSurah}
                startAyah={startAyah}
                onChangeStartAyah={setStartAyah}
                memorizedSurahs={memorizedSurahs}
                onSaveMemorizedSurahs={async (nums) => {
                  await saveMemorizedSurahs(nums);
                  setMemorizedSurahs(nums);
                }}
                tier={tier}
                onChangeTier={setTier}
                selectedQari={selectedQari}
                onChangeQari={handleChangeQari}
                canInstallPwa={canInstall}
                onInstallPwa={() => void promptInstall()}
                onStartSpecific={() => {
                  setRecords([]);
                  void prepareSpecificAyah(selectedSurah, startAyah);
                }}
                onStartRandom={(overridePool) => {
                  setRecords([]);
                  seenRandomKeysRef.current.clear();
                  void prepareRandomAyah(overridePool);
                }}
              />
            ))}

          {stage === 'loading-ayah' && (
            <View style={styles.centerBox}>
              <ActivityIndicator size="large" color={theme.primary} />
              <Text style={[styles.loadingLabel, { color: theme.textSecondary, fontFamily: Fonts.sans }]}>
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
              previousAyahs={activeAyah.previousAyahs}
              verifiedAyahCount={records.length}
              selectedQari={selectedQari}
              onChangeQari={handleChangeQari}
              audioStatus={recitationPlayer.status}
              playingAyahNumber={recitationPlayer.activeAyahNumber}
              audioError={recitationPlayer.errorMessage}
              isAudioSupported={recitationPlayer.isSupported}
              onPlayPreviousAyahs={() =>
                void recitationPlayer.playAyahs(
                  activeAyah.surahNumber,
                  activeAyah.previousAyahs.map((item) => item.ayahNumber),
                  selectedQari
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
                  tier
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
              onCompleteAyah={handleCompleteLetterQuiz}
            />
          )}

          {stage === 'ayah-complete' && records.length > 0 && (
            <AyahCompleteCard
              record={records[records.length - 1]!}
              totalAyahsVerified={records.length}
              isRandomMode={mode === 'random'}
              hasNextInSurah={hasNextInSurah}
              onContinue={handleContinueNextAyah}
              onFinishSession={() => setStage('summary')}
            />
          )}

          {stage === 'summary' && (
            <SessionSummary
              records={records}
              onStartNewSession={() => {
                setRecords([]);
                setActiveAyah(null);
                setStage('setup');
              }}
              onGoHome={() => router.replace('/')}
            />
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
