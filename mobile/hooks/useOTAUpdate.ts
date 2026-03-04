import * as Updates from 'expo-updates';
import { useEffect, useState } from 'react';

type OTAStatus = 'checking' | 'downloading' | 'up-to-date' | 'error';

export function useOTAUpdate() {
  const [status, setStatus] = useState<OTAStatus>('checking');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Skip update checks in development
    if (__DEV__) {
      setStatus('up-to-date');
      setReady(true);
      return;
    }

    let cancelled = false;

    async function run() {
      try {
        const result = await Updates.checkForUpdateAsync();
        if (cancelled) return;

        if (result.isAvailable) {
          setStatus('downloading');
          await Updates.fetchUpdateAsync();
          // reloadAsync() restarts the app — code after this never runs
          if (!cancelled) await Updates.reloadAsync();
        } else {
          if (!cancelled) {
            setStatus('up-to-date');
            setReady(true);
          }
        }
      } catch {
        // Don't block app launch on update failures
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
  }, []);

  return { status, ready };
}
