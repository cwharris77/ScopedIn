import { useLayoutEffect, useState } from 'react';

/**
 * Provide a timestamp in milliseconds that updates once per second while running.
 *
 * Synchronizes immediately when `isRunning` becomes true (no initial delay) and stops updating synchronously when `isRunning` becomes false.
 *
 * @param isRunning - When `true`, the returned timestamp updates every 1000 ms; when `false`, updates stop.
 * @returns The current timestamp in milliseconds that reflects the latest tick.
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
