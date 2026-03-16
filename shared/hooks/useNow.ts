import { useLayoutEffect, useState } from 'react';

/**
 * Web/default implementation: timestamp that updates once per second while running.
 * No AppState — setInterval keeps firing when tab is in background.
 */
export function useNow(isRunning: boolean): number {
  const [now, setNow] = useState(() => Date.now());

  useLayoutEffect(() => {
    if (!isRunning) return;
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  return now;
}
