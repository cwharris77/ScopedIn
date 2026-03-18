/**
 * Long-running task notifications.
 * Schedules a local notification when elapsed time exceeds 1.25x estimate (or 2hr fallback).
 * Pause / Keep Going action buttons; cancels when task is paused or completed from app.
 */

import { useAuth } from '@/contexts/AuthContext';
import { logger } from '@shared/utils';
import { useNotificationsEnabled } from '@/hooks/useNotificationsEnabled';
import { requestNotificationPermission } from '@/notifications/requestPermission';
import * as Notifications from 'expo-notifications';
import { useCallback } from 'react';
import { Platform } from 'react-native';

const OVERRUN_CHANNEL_ID = 'task-overrun';
const OVERRUN_FALLBACK_MINUTES = 120; // 2 hours
const KEEP_GOING_EXTRA_MINUTES = 30;

/** Notification identifier prefix for overrun notifications (task_id is appended) */
export const OVERRUN_NOTIFICATION_PREFIX = 'task-overrun-';

/** Schedule overrun notification when a task is started. */
export async function scheduleOverrunNotification(
  taskId: string,
  taskName: string,
  estimatedMinutes: number | null,
  startedAt: string
): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  if (!(await requestNotificationPermission())) return null;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(OVERRUN_CHANNEL_ID, {
        name: 'Task reminders',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    const thresholdMinutes = estimatedMinutes
      ? Math.ceil(estimatedMinutes * 1.25)
      : OVERRUN_FALLBACK_MINUTES;
    const triggerMs = thresholdMinutes * 60 * 1000;
    const triggerDate = new Date(new Date(startedAt).getTime() + triggerMs);

    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Task running longer than expected',
        body: `"${taskName}" has been running for ${thresholdMinutes} min. Pause or keep going?`,
        data: { taskId, taskName, type: 'overrun' },
        categoryIdentifier: 'TASK_OVERRUN',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: OVERRUN_CHANNEL_ID,
      },
    });

    return identifier;
  } catch (e) {
    logger.warn('Failed to schedule overrun notification', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
    return null;
  }
}

/** Cancel overrun notification when task is paused or completed. */
export async function cancelOverrunNotification(taskId: string): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const toCancel = scheduled.find(
      (n) => n.content.data?.taskId === taskId && n.content.data?.type === 'overrun'
    );
    if (toCancel?.identifier) {
      await Notifications.cancelScheduledNotificationAsync(toCancel.identifier);
    }
  } catch (e) {
    logger.warn('Failed to cancel overrun notification', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
  }
}

/** Reschedule overrun for "Keep Going" — 30 min from now. */
export async function rescheduleOverrunForKeepGoing(
  taskId: string,
  taskName: string,
  startedAt: string
): Promise<string | null> {
  if (Platform.OS === 'web') return null;

  const { getNotificationsOverrunEnabled } = await import('@/hooks/useNotificationsEnabled');
  if (!getNotificationsOverrunEnabled()) return null;
  if (!(await requestNotificationPermission())) return null;

  await cancelOverrunNotification(taskId);

  try {
    const triggerDate = new Date(Date.now() + KEEP_GOING_EXTRA_MINUTES * 60 * 1000);

    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Still working on this task?',
        body: `"${taskName}" — tap to pause or complete.`,
        data: { taskId, taskName, type: 'overrun' },
        categoryIdentifier: 'TASK_OVERRUN',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: OVERRUN_CHANNEL_ID,
      },
    });

    return identifier;
  } catch (e) {
    logger.warn('Failed to reschedule overrun notification', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
    return null;
  }
}

/**
 * Hook that provides notification scheduling helpers.
 * Used by TasksProvider to wrap start/pause/complete.
 */
export function useTaskNotifications() {
  const { session } = useAuth();
  const { overrun: overrunEnabled } = useNotificationsEnabled();

  const schedule = useCallback(
    async (
      taskId: string,
      taskName: string,
      estimatedMinutes: number | null,
      startedAt: string
    ) => {
      if (!session?.user.id || !overrunEnabled) return;
      return scheduleOverrunNotification(taskId, taskName, estimatedMinutes, startedAt);
    },
    [session?.user.id, overrunEnabled]
  );

  const cancel = useCallback(async (taskId: string) => {
    return cancelOverrunNotification(taskId);
  }, []);

  const rescheduleKeepGoing = useCallback(
    async (taskId: string, taskName: string, startedAt: string) => {
      if (!session?.user.id || !overrunEnabled) return null;
      return rescheduleOverrunForKeepGoing(taskId, taskName, startedAt);
    },
    [session?.user.id, overrunEnabled]
  );

  return { schedule, cancel, rescheduleKeepGoing };
}
