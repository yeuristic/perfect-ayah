import type { KeepAwakeController } from './types';

interface WakeLockSentinelLike extends EventTarget {
  readonly released: boolean;
  readonly type: 'screen';
  release(): Promise<void>;
}

type NavigatorWithWakeLock = {
  wakeLock?: {
    request(type: 'screen'): Promise<WakeLockSentinelLike>;
  };
};

const activeTags = new Set<string>();
let sentinel: WakeLockSentinelLike | null = null;
let pendingRequest: Promise<void> | null = null;
let listenersAttached = false;
let retryTimer: ReturnType<typeof setTimeout> | null = null;

function isDomAvailable(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    typeof navigator !== 'undefined'
  );
}

function clearRetryTimer(): void {
  if (retryTimer !== null) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
}

async function releaseSentinel(): Promise<void> {
  clearRetryTimer();
  const current = sentinel;
  sentinel = null;
  if (current && !current.released) {
    await current.release().catch(() => {});
  }
}

async function acquireSentinel(): Promise<void> {
  if (!isDomAvailable()) return;
  if (activeTags.size === 0) return;
  if (sentinel && !sentinel.released) return;
  if (document.visibilityState !== 'visible') return;
  if (pendingRequest) return pendingRequest;

  const nav = navigator as unknown as NavigatorWithWakeLock;
  if (!nav.wakeLock?.request) return;

  const requestPromise = (async () => {
    try {
      const acquired = await nav.wakeLock!.request('screen');
      if (activeTags.size === 0) {
        await acquired.release().catch(() => {});
        return;
      }

      if (sentinel && sentinel !== acquired && !sentinel.released) {
        await sentinel.release().catch(() => {});
      }

      sentinel = acquired;
      acquired.addEventListener(
        'release',
        () => {
          if (sentinel === acquired) {
            sentinel = null;
          }
        },
        { once: true }
      );
    } catch {
      // Ignore rejections (e.g., Low Power Mode, non-HTTPS, missing user gesture, or transition state)
    }
  })();

  pendingRequest = requestPromise;
  try {
    await requestPromise;
  } finally {
    if (pendingRequest === requestPromise) {
      pendingRequest = null;
    }
  }
}

function handleVisibilityChange(): void {
  if (!isDomAvailable()) return;
  if (activeTags.size === 0 || document.visibilityState !== 'visible') return;

  void acquireSentinel();
  clearRetryTimer();
  retryTimer = setTimeout(() => {
    retryTimer = null;
    if (activeTags.size > 0 && (!sentinel || sentinel.released) && document.visibilityState === 'visible') {
      void acquireSentinel();
    }
  }, 350);
}

function handleUserInteraction(): void {
  if (!isDomAvailable()) return;
  if (activeTags.size === 0) return;
  if (sentinel && !sentinel.released) return;
  if (document.visibilityState !== 'visible') return;

  void acquireSentinel();
}

function handlePageHide(): void {
  void releaseSentinel();
}

function handlePageShow(): void {
  if (!isDomAvailable()) return;
  if (activeTags.size > 0 && document.visibilityState === 'visible') {
    void acquireSentinel();
  }
}

function attachListeners(): void {
  if (!isDomAvailable() || listenersAttached) return;
  listenersAttached = true;
  document.addEventListener('visibilitychange', handleVisibilityChange);
  document.addEventListener('pointerdown', handleUserInteraction, { passive: true, capture: true });
  document.addEventListener('keydown', handleUserInteraction, { passive: true, capture: true });
  window.addEventListener('pagehide', handlePageHide);
  window.addEventListener('pageshow', handlePageShow);
}

function detachListeners(): void {
  if (!isDomAvailable() || !listenersAttached) return;
  listenersAttached = false;
  clearRetryTimer();
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  document.removeEventListener('pointerdown', handleUserInteraction, { capture: true });
  document.removeEventListener('keydown', handleUserInteraction, { capture: true });
  window.removeEventListener('pagehide', handlePageHide);
  window.removeEventListener('pageshow', handlePageShow);
}

export const keepAwakeController: KeepAwakeController = {
  async activate(tag: string): Promise<void> {
    activeTags.add(tag);
    attachListeners();
    await acquireSentinel();
  },

  async deactivate(tag: string): Promise<void> {
    activeTags.delete(tag);
    if (activeTags.size === 0) {
      detachListeners();
      await releaseSentinel();
    }
  },
};
