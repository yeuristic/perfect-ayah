import type {
  CheckerEvent,
  CheckerState,
  ErrorClass,
  LoadProgress,
  MemorizationPassage,
  Microphone,
  MicrophoneErrorReason,
  PositionEvent,
  SessionPolicy,
  Tilawa,
  TilawaModelInfo,
  TilawaSession,
  TrackerState,
  WordRef,
} from '@tilawa/core';

export interface PreparedMicrophone {
  readonly context: AudioContext;
  readonly stream: Promise<MediaStream>;
  release(): void;
}

export type {
  CheckerEvent,
  CheckerState,
  ErrorClass,
  LoadProgress,
  MemorizationPassage,
  Microphone,
  MicrophoneErrorReason,
  PositionEvent,
  SessionPolicy,
  Tilawa,
  TilawaModelInfo,
  TilawaSession,
  TrackerState,
  WordRef,
};

export type TilawaTier = 'lite' | 'full' | 'auto';

export interface TilawaInitOptions {
  tier?: TilawaTier;
  onProgress?: (progress: LoadProgress) => void;
  signal?: AbortSignal;
}

export interface TilawaEngineAdapter {
  readonly isSupported: boolean;
  getUnsupportedReason(): string | null;
  preload(): void;
  getTilawa(options?: TilawaInitOptions): Promise<Tilawa>;
  prepareMicrophone(): PreparedMicrophone | null;
  dispose(): Promise<void>;
}
