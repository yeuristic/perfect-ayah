export type RecitationPlaybackStatus = 'idle' | 'loading' | 'playing' | 'error';

export type AudioQueueItem = {
  ayahNumber: number;
  url: string;
};

export type AudioQueueCallbacks = {
  onStatusChange: (status: RecitationPlaybackStatus) => void;
  onActiveAyahChange: (ayahNumber: number | null) => void;
  onError: (message: string) => void;
};

export interface RecitationAudioPlayerAdapter {
  readonly isSupported: boolean;
  getUnsupportedReason(): string | null;
  playQueue(items: AudioQueueItem[], callbacks: AudioQueueCallbacks): Promise<void>;
  stop(): void;
}
