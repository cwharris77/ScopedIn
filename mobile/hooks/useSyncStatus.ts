import { useAuth } from '@/contexts/AuthContext';
import { bootstrapLocalDb, syncTasks } from '@/services/sync/service';
import { useNetworkState } from '@/hooks/useNetworkState';
import { logger } from '@shared/utils';
import { createElement, useCallback, useRef, useState } from 'react';
import { AppState, AppStateStatus } from 'react-native';
import { useMountEffect } from '@shared/hooks/useMountEffect';

const SYNC_INTERVAL_MS = 30_000;

function SyncManager({
  userId,
  onSyncComplete,
  setSyncing,
  setLastSyncedAt,
  setSyncError,
}: {
  userId: string;
  onSyncComplete?: () => void;
  setSyncing: (v: boolean) => void;
  setLastSyncedAt: (v: Date | null) => void;
  setSyncError: (v: string | null) => void;
}) {
  const isSyncing = useRef(false);

  const sync = useCallback(async () => {
    if (isSyncing.current) return;
    isSyncing.current = true;
    setSyncing(true);
    setSyncError(null);
    try {
      await syncTasks(userId);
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
  }, [userId, onSyncComplete, setSyncing, setLastSyncedAt, setSyncError]);

  useMountEffect(() => {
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

    const handler = (state: AppStateStatus) => {
      if (state === 'active') sync();
    };
    const sub = AppState.addEventListener('change', handler);
    const id = setInterval(sync, SYNC_INTERVAL_MS);
    return () => {
      sub.remove();
      clearInterval(id);
    };
  });

  return null;
}

export function useSyncStatus({ onSyncComplete }: { onSyncComplete?: () => void } = {}) {
  const { session } = useAuth();
  const { isConnected } = useNetworkState();
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const shouldRender = Boolean(session?.user.id && isConnected);

  return {
    syncing,
    lastSyncedAt,
    syncError,
    SyncManager: shouldRender
      ? createElement(SyncManager, {
          key: `sync-${session!.user.id}`,
          userId: session!.user.id,
          onSyncComplete,
          setSyncing,
          setLastSyncedAt,
          setSyncError,
        })
      : null,
  };
}
