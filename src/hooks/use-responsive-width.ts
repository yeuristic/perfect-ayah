import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions } from 'react-native';

/**
 * Matches SSR width (0) during the initial web hydration pass so React 19
 * static hydration never throws a #418 mismatch before switching to live viewport width.
 */
export function useResponsiveWidth(): number {
  const [hasHydrated, setHasHydrated] = useState(Platform.OS !== 'web');
  const { width } = useWindowDimensions();

  useEffect(() => {
    setHasHydrated(true);
  }, []);

  return hasHydrated ? width : 0;
}
