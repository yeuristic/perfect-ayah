import type {
  LoadProgress,
  PreparedMicrophone,
  Tilawa,
  TilawaEngineAdapter,
  TilawaInitOptions,
  TilawaModelTier,
  TilawaTier,
} from './types';

export type * from './types';

interface TilawaWebModule {
  createTilawa: (options?: Record<string, unknown>) => Promise<Tilawa>;
  prepareMicrophone: () => PreparedMicrophone;
  getDownloadedTiers: () => Promise<TilawaModelTier[]>;
}

let cachedModule: TilawaWebModule | null = null;
let cachedModulePromise: Promise<TilawaWebModule> | null = null;
let cachedInstance: Tilawa | null = null;
let cachedTier: TilawaTier | null = null;
let pendingInstancePromise: Promise<Tilawa> | null = null;
const progressListeners = new Set<(progress: LoadProgress) => void>();

const TILAWA_RUNTIME_URL = '/tilawa/tilawa-runtime.mjs?v=2.5.1';

async function loadWebModule(): Promise<TilawaWebModule> {
  if (cachedModule) return cachedModule;
  if (!cachedModulePromise) {
    // Dynamic ESM import at browser runtime keeps Metro from parsing onnxruntime-web internals.
    const dynamicImport = new Function('u', 'return import(u)') as (
      u: string
    ) => Promise<TilawaWebModule>;
    cachedModulePromise = dynamicImport(TILAWA_RUNTIME_URL).then((mod) => {
      cachedModule = mod;
      return mod;
    });
  }
  return cachedModulePromise;
}

function getWebUnsupportedReason(): string | null {
  if (typeof window === 'undefined') {
    return 'Browser environment is unavailable.';
  }
  if (window.isSecureContext === false) {
    return 'Microphone access requires a secure connection (HTTPS or localhost).';
  }
  if (!navigator?.mediaDevices?.getUserMedia) {
    return 'This browser does not support microphone capture (getUserMedia).';
  }
  if (typeof AudioContext === 'undefined' || typeof AudioWorkletNode === 'undefined') {
    return 'This browser does not support AudioWorklet for live audio processing.';
  }
  if (typeof WebAssembly === 'undefined') {
    return 'This browser does not support WebAssembly to run the offline AI model.';
  }
  return null;
}

function awaitWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) {
    return Promise.reject(new DOMException('Aborted', 'AbortError'));
  }
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => {
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      (err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      }
    );
  });
}

export const tilawaEngine: TilawaEngineAdapter = {
  isSupported: typeof window === 'undefined' ? true : getWebUnsupportedReason() === null,

  getUnsupportedReason() {
    return getWebUnsupportedReason();
  },

  preload() {
    if (typeof window !== 'undefined' && getWebUnsupportedReason() === null) {
      void loadWebModule().catch(() => {});
    }
  },

  async getDownloadedTiers() {
    if (typeof window === 'undefined' || getWebUnsupportedReason() !== null) {
      return [];
    }
    const mod = await loadWebModule();
    return mod.getDownloadedTiers();
  },

  getLoadedTier() {
    return cachedInstance ? cachedTier : null;
  },

  async getTilawa(options: TilawaInitOptions = {}) {
    const tier: TilawaTier = options.tier ?? 'lite';

    if (cachedInstance && cachedTier === tier) {
      return cachedInstance;
    }

    if (pendingInstancePromise && cachedTier === tier) {
      const listener = options.onProgress;
      if (listener) progressListeners.add(listener);
      try {
        return await awaitWithAbort(pendingInstancePromise, options.signal);
      } finally {
        if (listener) progressListeners.delete(listener);
      }
    }

    if (pendingInstancePromise && cachedTier !== tier) {
      await pendingInstancePromise.catch(() => {});
    }

    if (cachedInstance && cachedTier !== tier) {
      await cachedInstance.dispose().catch(() => {});
      cachedInstance = null;
    }

    const listener = options.onProgress;
    if (listener) progressListeners.add(listener);

    cachedTier = tier;
    pendingInstancePromise = (async () => {
      const mod = await loadWebModule();
      const instance = await mod.createTilawa({
        tier,
        threads: 1,
        wordVerifier: false,
        onProgress: (progress: LoadProgress) => {
          for (const cb of progressListeners) {
            cb(progress);
          }
        },
        signal: options.signal,
      });
      cachedInstance = instance;
      return instance;
    })();

    try {
      return await pendingInstancePromise;
    } catch (err) {
      cachedTier = null;
      throw err;
    } finally {
      if (listener) progressListeners.delete(listener);
      pendingInstancePromise = null;
    }
  },

  prepareMicrophone() {
    if (typeof window === 'undefined') return null;
    if (cachedModule) {
      try {
        return cachedModule.prepareMicrophone();
      } catch {
        return null;
      }
    }
    void loadWebModule().catch(() => {});
    return null;
  },

  async dispose() {
    pendingInstancePromise = null;
    cachedTier = null;
    if (cachedInstance) {
      await cachedInstance.dispose().catch(() => {});
      cachedInstance = null;
    }
  },
};
