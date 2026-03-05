import { useEffect, useState } from 'react';

/**
 * Returns a live timestamp (ms) that ticks every second while isRunning is true.
 * Immediately syncs on start to avoid a 1-second delay before the first tick.
 */
export function useNow(isRunning: boolean): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!isRunning) return;
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  return now;
}
