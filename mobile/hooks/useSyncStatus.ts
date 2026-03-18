import { useAuth } from '@/contexts/AuthContext';
import { bootstrapLocalDb, syncTasks } from '@/services/sync/service';
import { useNetworkState } from '@/hooks/useNetworkState';
import { logger } from '@shared/utils';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';

const SYNC_INTERVAL_MS = 30_000;

export function useSyncStatus({ onSyncComplete }: { onSyncComplete?: () => void } = {}) {
  const { session } = useAuth();
  const { isConnected } = useNetworkState();
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const isSyncing = useRef(false);

  const sync = useCallback(async () => {
    if (!session?.user.id || isSyncing.current || !isConnected) return;
    isSyncing.current = true;
    setSyncing(true);
    setSyncError(null);
    try {
      await syncTasks(session.user.id);
      setLastSyncedAt(new Date());
      onSyncComplete?.();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Sync failed';
      setSyncError(msg);
      logger.error(e instanceof Error ? e : new Error('Task sync failed'), {
        context: 'sync_tasks',
        error: msg,
      });
    } finally {
      isSyncing.current = false;
      setSyncing(false);
    }
  }, [session?.user.id, isConnected, onSyncComplete]);

  const bootstrapAndSync = useCallback(
    (userId: string) => {
      void bootstrapLocalDb(userId)
        .then(() => sync())
        .catch((e) => {
          const msg = e instanceof Error ? e.message : 'Bootstrap failed';
          setSyncError(msg);
          logger.error(e instanceof Error ? e : new Error('Local DB bootstrap failed'), {
            context: 'bootstrap_local_db',
            error: msg,
          });
        });
    },
    [sync]
  );

  // Bootstrap on first load when session + network are available.
  // Depends on isConnected too: session often resolves before NetInfo, so isConnected
  // may still be null when session first sets — this re-runs once it resolves.
  /* eslint-disable-next-line no-restricted-syntax -- bootstrap/sync on session+network; Phase 2: React Query */
  useEffect(() => {
    if (!session?.user.id || !isConnected) return;
    bootstrapAndSync(session.user.id);
  }, [session?.user.id, isConnected, bootstrapAndSync]);

  // Sync when network reconnects. Guard against null→true (cold start with WiFi on)
  // by treating any prior non-true state as a reconnect.
  const prevConnected = useRef<boolean | null>(null);
  /* eslint-disable-next-line no-restricted-syntax -- sync on reconnect; Phase 2 */
  useEffect(() => {
    if (isConnected === true && prevConnected.current !== true && session?.user.id) {
      bootstrapAndSync(session.user.id);
    }
    prevConnected.current = isConnected;
  }, [isConnected, bootstrapAndSync, session?.user.id]);

  // Sync when app comes to foreground
  /* eslint-disable-next-line no-restricted-syntax -- AppState subscription for sync on foreground */
  useEffect(() => {
    const handler = (state: AppStateStatus) => {
      if (state === 'active') sync();
    };
    const sub = AppState.addEventListener('change', handler);
    return () => sub.remove();
  }, [sync]);

  // Sync on 30s interval while online
  /* eslint-disable-next-line no-restricted-syntax -- setInterval for periodic sync */
  useEffect(() => {
    if (!isConnected) return;
    const id = setInterval(sync, SYNC_INTERVAL_MS);
    return () => clearInterval(id);
  }, [isConnected, sync]);

  return { syncing, lastSyncedAt, syncError };
}
