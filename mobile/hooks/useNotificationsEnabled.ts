/**
 * User preferences for enabling/disabling each notification type.
 * Stored in AsyncStorage so it persists and is available to background tasks.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '@shared/utils/logger';
import { requestNotificationPermission } from '@/notifications/requestPermission';
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

const KEY_OVERRUN = '@scopedin/notifications_overrun';
const KEY_DUE_DATE = '@scopedin/notifications_due_date';
const KEY_IDLE = '@scopedin/notifications_idle';

/** Default: enabled for all. User can opt out per type via Settings. */
const DEFAULT_ENABLED = true;

/** Migrate from legacy single toggle if present. */
const LEGACY_KEY = '@scopedin/notifications_enabled';

async function readBool(key: string): Promise<boolean> {
  try {
    const value = await AsyncStorage.getItem(key);
    if (value === null) return DEFAULT_ENABLED;
    return value === 'true';
  } catch {
    return DEFAULT_ENABLED;
  }
}

async function writeBool(key: string, value: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(key, value ? 'true' : 'false');
  } catch (e) {
    logger.warn(`Failed to save ${key}`, {
      key,
      errorSnapshot: e instanceof Error ? e : String(e),
    });
  }
}

/** Cancel all scheduled notifications of a given type. */
async function cancelByType(type: 'overrun' | 'due-date' | 'idle-nudge'): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    await Promise.all(
      scheduled
        .filter((n) => n.content.data?.type === type)
        .map((n) =>
          n.identifier
            ? Notifications.cancelScheduledNotificationAsync(n.identifier)
            : Promise.resolve()
        )
    );
  } catch (e) {
    logger.warn(`Failed to cancel ${type} notifications`, {
      type,
      errorSnapshot: e instanceof Error ? e : String(e),
    });
  }
}

/** Read overrun preference. Used by useTaskNotifications and rescheduleOverrunForKeepGoing. */
export async function getNotificationsOverrunEnabled(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const value = await AsyncStorage.getItem(KEY_OVERRUN);
  if (value !== null) return value === 'true';
  return readBool(LEGACY_KEY);
}

/** Read due-date preference. Used by useNudgeNotifications. */
export async function getNotificationsDueDateEnabled(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const value = await AsyncStorage.getItem(KEY_DUE_DATE);
  if (value !== null) return value === 'true';
  return readBool(LEGACY_KEY);
}

/** Read idle preference. Used by idle nudge background task. */
export async function getNotificationsIdleEnabled(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const value = await AsyncStorage.getItem(KEY_IDLE);
  if (value !== null) return value === 'true';
  return readBool(LEGACY_KEY);
}

/** Legacy: true if any type enabled. Kept for rescheduleOverrunForKeepGoing which used getNotificationsEnabled. */
export async function getNotificationsEnabled(): Promise<boolean> {
  return getNotificationsOverrunEnabled();
}

export type NotificationType = 'overrun' | 'dueDate' | 'idle';

export interface NotificationPreferences {
  overrun: boolean;
  dueDate: boolean;
  idle: boolean;
}

export function useNotificationsEnabled() {
  const [prefs, setPrefs] = useState<NotificationPreferences>({
    overrun: DEFAULT_ENABLED,
    dueDate: DEFAULT_ENABLED,
    idle: DEFAULT_ENABLED,
  });
  const [loading, setLoading] = useState(true);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const load = useCallback(async () => {
    if (Platform.OS === 'web') {
      setLoading(false);
      return;
    }
    const [{ status }, overrun, dueDate, idle] = await Promise.all([
      Notifications.getPermissionsAsync(),
      getNotificationsOverrunEnabled(),
      getNotificationsDueDateEnabled(),
      getNotificationsIdleEnabled(),
    ]);
    const denied = status === 'denied';
    setPermissionDenied(denied);
    // If OS permission is denied, show all toggles as OFF regardless of stored prefs
    setPrefs(denied ? { overrun: false, dueDate: false, idle: false } : { overrun, dueDate, idle });
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Re-check permission when the user returns from device Settings
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') load();
    });
    return () => sub.remove();
  }, [load]);

  const setOverrun = useCallback(
    async (enabled: boolean) => {
      if (enabled && !(await requestNotificationPermission())) {
        setPermissionDenied(true);
        load();
        return;
      }
      await writeBool(KEY_OVERRUN, enabled);
      if (!enabled) await cancelByType('overrun');
      setPrefs((p) => ({ ...p, overrun: enabled }));
    },
    [load]
  );

  const setDueDate = useCallback(
    async (enabled: boolean) => {
      if (enabled && !(await requestNotificationPermission())) {
        setPermissionDenied(true);
        load();
        return;
      }
      await writeBool(KEY_DUE_DATE, enabled);
      if (!enabled) await cancelByType('due-date');
      setPrefs((p) => ({ ...p, dueDate: enabled }));
    },
    [load]
  );

  const setIdle = useCallback(
    async (enabled: boolean) => {
      if (enabled && !(await requestNotificationPermission())) {
        setPermissionDenied(true);
        load();
        return;
      }
      await writeBool(KEY_IDLE, enabled);
      if (!enabled) await cancelByType('idle-nudge');
      setPrefs((p) => ({ ...p, idle: enabled }));
    },
    [load]
  );

  return {
    overrun: prefs.overrun,
    dueDate: prefs.dueDate,
    idle: prefs.idle,
    setOverrun,
    setDueDate,
    setIdle,
    loading,
    permissionDenied,
  };
}
