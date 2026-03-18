import { useEffect, useLayoutEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

/**
 * Native implementation: refreshes when app returns to foreground so the display
 * catches up after setInterval was paused in the background.
 */
export function useNow(isRunning: boolean): number {
  const [now, setNow] = useState(() => Date.now());

   
  useLayoutEffect(() => {
    if (!isRunning) return;
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  /* eslint-disable-next-line no-restricted-syntax -- AppState listener for foreground refresh when isRunning */
  useEffect(() => {
    if (!isRunning) return;
    const handler = (state: AppStateStatus) => {
      if (state === 'active') setNow(Date.now());
    };
    const sub = AppState.addEventListener('change', handler);
    return () => sub.remove();
  }, [isRunning]);

  return now;
}
