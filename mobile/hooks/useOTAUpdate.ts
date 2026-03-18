import * as Updates from 'expo-updates';
import { useState } from 'react';
import { useMountEffect } from '@shared/hooks/useMountEffect';

type OTAStatus = 'checking' | 'downloading' | 'up-to-date' | 'error';

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<never>((_, reject) => {
      const id = setTimeout(() => reject(new Error(`OTA timeout after ${ms}ms`)), ms);
      promise.then(
        () => clearTimeout(id),
        () => clearTimeout(id)
      );
    }),
  ]);
}

export function useOTAUpdate() {
  const [status, setStatus] = useState<OTAStatus>('checking');
  const [ready, setReady] = useState(false);

  useMountEffect(() => {
    // Skip update checks in development
    if (__DEV__) {
      setStatus('up-to-date');
      setReady(true);
      return;
    }

    let cancelled = false;

    async function run() {
      try {
        const result = await withTimeout(Updates.checkForUpdateAsync(), 10_000);
        if (cancelled) return;

        if (result.isAvailable) {
          setStatus('downloading');
          await withTimeout(Updates.fetchUpdateAsync(), 15_000);
          // reloadAsync() restarts the app — code after this never runs
          if (!cancelled) await Updates.reloadAsync();
        } else {
          if (!cancelled) {
            setStatus('up-to-date');
            setReady(true);
          }
        }
      } catch {
        // Don't block app launch on update failures (includes timeouts)
        if (!cancelled) {
          setStatus('error');
          setReady(true);
        }
      }
    }

    run();
    return () => {
      cancelled = true;
    };
  });

  return { status, ready };
}
