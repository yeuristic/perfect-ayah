import { useCallback, useEffect, useId } from 'react';

import { keepAwakeController } from '@/services/keep-awake/keepAwake';

export function useScreenWakeLock(active: boolean, tagPrefix = 'screen-wake-lock') {
  const reactId = useId();
  const tag = `${tagPrefix}:${reactId}`;

  useEffect(() => {
    if (!active) return;
    void keepAwakeController.activate(tag);
    return () => {
      void keepAwakeController.deactivate(tag);
    };
  }, [active, tag]);

  const ensureAwake = useCallback(() => {
    if (!active) return;
    void keepAwakeController.activate(tag);
  }, [active, tag]);

  return { ensureAwake };
}
