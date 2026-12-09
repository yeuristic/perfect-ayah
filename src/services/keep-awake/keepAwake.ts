import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

import type { KeepAwakeController } from './types';

const activeTags = new Set<string>();

export const keepAwakeController: KeepAwakeController = {
  async activate(tag: string): Promise<void> {
    if (activeTags.has(tag)) return;
    activeTags.add(tag);

    try {
      await activateKeepAwakeAsync(tag);
      if (!activeTags.has(tag)) {
        await deactivateKeepAwake(tag).catch(() => {});
      }
    } catch {
      activeTags.delete(tag);
    }
  },

  async deactivate(tag: string): Promise<void> {
    if (!activeTags.delete(tag)) return;
    try {
      await deactivateKeepAwake(tag);
    } catch {
      // Ignore deactivation errors if native lock was already released
    }
  },
};
