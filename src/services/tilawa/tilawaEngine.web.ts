import type {
  PreparedMicrophone,
  Tilawa,
  TilawaEngineAdapter,
  TilawaInitOptions,
  TilawaTier,
} from './types';

export type * from './types';

interface TilawaWebModule {
  createTilawa: (options?: Record<string, unknown>) => Promise<Tilawa>;
  prepareMicrophone: () => PreparedMicrophone;
}

let cachedModule: TilawaWebModule | null = null;
let cachedModulePromise: Promise<TilawaWebModule> | null = null;
let cachedInstance: Tilawa | null = null;
let cachedTier: TilawaTier | null = null;
let pendingInstancePromise: Promise<Tilawa> | null = null;

const TILAWA_RUNTIME_URL = '/tilawa/tilawa-runtime.mjs';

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

  async getTilawa(options: TilawaInitOptions = {}) {
    const tier: TilawaTier = options.tier ?? 'lite';

    if (cachedInstance && cachedTier === tier) {
      return cachedInstance;
    }

    if (pendingInstancePromise && cachedTier === tier) {
      return pendingInstancePromise;
    }

    if (cachedInstance && cachedTier !== tier) {
      await cachedInstance.dispose().catch(() => {});
      cachedInstance = null;
    }

    cachedTier = tier;
    pendingInstancePromise = (async () => {
      const mod = await loadWebModule();
      const instance = await mod.createTilawa({
        tier,
        threads: 1,
        onProgress: options.onProgress,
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
