import type { AudioQueueCallbacks, AudioQueueItem, RecitationAudioPlayerAdapter } from './types';

export const recitationAudioPlayer: RecitationAudioPlayerAdapter = {
  isSupported: false,
  getUnsupportedReason() {
    return 'Previous-ayah audio playback is currently available on the Web / PWA version.';
  },
  async playQueue(_items: AudioQueueItem[], callbacks: AudioQueueCallbacks): Promise<void> {
    callbacks.onActiveAyahChange(null);
    callbacks.onStatusChange('error');
    callbacks.onError(
      'Previous-ayah audio playback is currently available on the Web / PWA version.'
    );
  },
  stop() {
    // No-op on native
  },
};
