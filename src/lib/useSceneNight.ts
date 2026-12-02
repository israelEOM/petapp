import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { isSceneNight, nextSceneBoundary } from '@/lib/scenes';

export function useSceneNight(autoNight: boolean) {
  const [now, setNow] = useState(() => new Date());
  const refresh = useCallback(() => setNow(new Date()), []);

  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', onVisibility);
    return () => {
      listener.remove();
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refresh]);

  useEffect(() => {
    const midnight = new Date(now);
    midnight.setHours(24, 0, 0, 0);
    const next = autoNight ? Math.min(midnight.getTime(), nextSceneBoundary(now).getTime()) : midnight.getTime();
    const timer = setTimeout(refresh, Math.max(1, next - Date.now()));
    return () => clearTimeout(timer);
  }, [autoNight, now, refresh]);

  return { night: isSceneNight(autoNight, now), refresh };
}
