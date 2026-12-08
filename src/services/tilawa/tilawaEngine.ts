import type { TilawaEngineAdapter } from './types';

export type * from './types';

export const tilawaEngine: TilawaEngineAdapter = {
  isSupported: false,
  getUnsupportedReason() {
    return 'Offline AI voice verification is available on the Web / PWA version.';
  },
  preload() {
    // No-op on native
  },
  async getDownloadedTiers() {
    return [];
  },
  getLoadedTier() {
    return null;
  },
  async getTilawa() {
    throw new Error('Offline AI voice verification is only available on Web / PWA.');
  },
  prepareMicrophone() {
    return null;
  },
  async dispose() {
    // No-op on native
  },
};
