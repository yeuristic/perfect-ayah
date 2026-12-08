import type { AudioQueueCallbacks, AudioQueueItem, RecitationAudioPlayerAdapter } from './types';

let activeAudio: HTMLAudioElement | null = null;
let playToken = 0;

function cleanupAudioElement(audio: HTMLAudioElement | null) {
  if (!audio) return;
  audio.onplaying = null;
  audio.onended = null;
  audio.onerror = null;
  audio.onwaiting = null;
  try {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  } catch {
    // Ignore cleanup errors
  }
}

function stopCurrentPlayback() {
  playToken += 1;
  if (activeAudio) {
    cleanupAudioElement(activeAudio);
    activeAudio = null;
  }
}

export const recitationAudioPlayer: RecitationAudioPlayerAdapter = {
  isSupported: typeof window !== 'undefined' && typeof Audio !== 'undefined',

  getUnsupportedReason() {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      return 'Audio playback is unavailable in this browser environment.';
    }
    return null;
  },

  stop() {
    stopCurrentPlayback();
  },

  async playQueue(items: AudioQueueItem[], callbacks: AudioQueueCallbacks): Promise<void> {
    stopCurrentPlayback();

    if (items.length === 0) {
      callbacks.onActiveAyahChange(null);
      callbacks.onStatusChange('idle');
      return;
    }

    if (typeof window === 'undefined' || typeof Audio === 'undefined') {
      callbacks.onActiveAyahChange(null);
      callbacks.onStatusChange('error');
      callbacks.onError('Audio playback is unavailable in this browser.');
      return;
    }

    const token = playToken;

    const playIndex = async (index: number): Promise<void> => {
      if (token !== playToken) return;

      const item = items[index];
      if (!item) {
        callbacks.onActiveAyahChange(null);
        callbacks.onStatusChange('idle');
        return;
      }

      const audio = new Audio(item.url);
      audio.preload = 'auto';
      activeAudio = audio;

      callbacks.onActiveAyahChange(item.ayahNumber);
      callbacks.onStatusChange('loading');

      audio.onwaiting = () => {
        if (token !== playToken) return;
        callbacks.onStatusChange('loading');
      };

      audio.onplaying = () => {
        if (token !== playToken) return;
        callbacks.onActiveAyahChange(item.ayahNumber);
        callbacks.onStatusChange('playing');
      };

      audio.onended = () => {
        if (token !== playToken) return;
        cleanupAudioElement(audio);
        if (activeAudio === audio) {
          activeAudio = null;
        }
        if (index + 1 < items.length) {
          void playIndex(index + 1);
        } else {
          callbacks.onActiveAyahChange(null);
          callbacks.onStatusChange('idle');
        }
      };

      audio.onerror = () => {
        if (token !== playToken) return;
        cleanupAudioElement(audio);
        if (activeAudio === audio) {
          activeAudio = null;
        }
        callbacks.onActiveAyahChange(null);
        callbacks.onStatusChange('error');
        callbacks.onError('Could not load this recitation audio. Please check your connection and try again.');
      };

      try {
        await audio.play();
      } catch (err) {
        if (token !== playToken) return;
        cleanupAudioElement(audio);
        if (activeAudio === audio) {
          activeAudio = null;
        }
        const message =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Tap Play again to allow audio playback in your browser.'
            : 'Unable to play recitation audio. Please check your connection and try again.';
        callbacks.onActiveAyahChange(null);
        callbacks.onStatusChange('error');
        callbacks.onError(message);
      }
    };

    await playIndex(0);
  },
};
