import { useLayoutEffect, useState } from 'react';

/**
 * Returns a live timestamp (ms) that ticks every second while isRunning is true.
 * Immediately syncs on start to avoid a 1-second delay before the first tick.
 * Uses useLayoutEffect so the interval is cleared synchronously on stop, avoiding
 * extra ticks that make the timer "run over" by a few seconds.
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
