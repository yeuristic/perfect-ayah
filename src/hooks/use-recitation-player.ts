import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';

import type { QariId } from '@/data/reciters';
import { recitationAudioPlayer } from '@/services/recitation/audioPlayer';
import type { RecitationPlaybackStatus } from '@/services/recitation/types';
import { getAyahAudioUrls } from '@/utils/recitation-audio';

export function useRecitationPlayer() {
  const [status, setStatus] = useState<RecitationPlaybackStatus>('idle');
  const [activeAyahNumber, setActiveAyahNumber] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const requestSeqRef = useRef(0);

  const stop = useCallback(() => {
    requestSeqRef.current += 1;
    recitationAudioPlayer.stop();
    setStatus('idle');
    setActiveAyahNumber(null);
    setErrorMessage(null);
  }, []);

  useEffect(() => {
    const handlePageHide = () => {
      recitationAudioPlayer.stop();
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.addEventListener('pagehide', handlePageHide);
    }
    return () => {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.removeEventListener('pagehide', handlePageHide);
      }
      recitationAudioPlayer.stop();
    };
  }, []);

  const playAyahs = useCallback(
    async (surahNumber: number, ayahNumbers: number[], qariId: QariId) => {
      if (ayahNumbers.length === 0) return;

      const seq = requestSeqRef.current + 1;
      requestSeqRef.current = seq;
      recitationAudioPlayer.stop();

      if (!recitationAudioPlayer.isSupported) {
        setStatus('error');
        setActiveAyahNumber(null);
        setErrorMessage(
          recitationAudioPlayer.getUnsupportedReason() ??
            'Audio playback is unavailable on this device.'
        );
        return;
      }

      setStatus('loading');
      setActiveAyahNumber(ayahNumbers[0] ?? null);
      setErrorMessage(null);

      try {
        const items = await getAyahAudioUrls(surahNumber, ayahNumbers, qariId);
        if (requestSeqRef.current !== seq) return;

        if (!items) {
          setStatus('error');
          setActiveAyahNumber(null);
          setErrorMessage(
            'Recitation audio is not synced yet. Run `npm run sync:recitations` with your Quran Foundation API keys.'
          );
          return;
        }

        await recitationAudioPlayer.playQueue(items, {
          onStatusChange: (nextStatus) => {
            if (requestSeqRef.current !== seq) return;
            setStatus(nextStatus);
          },
          onActiveAyahChange: (ayah) => {
            if (requestSeqRef.current !== seq) return;
            setActiveAyahNumber(ayah);
          },
          onError: (msg) => {
            if (requestSeqRef.current !== seq) return;
            setErrorMessage(msg);
          },
        });
      } catch (err) {
        if (requestSeqRef.current !== seq) return;
        setStatus('error');
        setActiveAyahNumber(null);
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'Unable to load recitation audio. Please try again.'
        );
      }
    },
    []
  );

  return {
    status,
    activeAyahNumber,
    errorMessage,
    isSupported: recitationAudioPlayer.isSupported,
    unsupportedReason: recitationAudioPlayer.getUnsupportedReason(),
    playAyahs,
    stop,
  };
}
