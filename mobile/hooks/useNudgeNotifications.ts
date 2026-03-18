/**
 * Nudge notifications: due-date reminder (9am day-of) and idle nudge (10am/2pm).
 * Due-date: schedule when task has due_date; cancel when started, completed, or due_date removed.
 * Idle: background fetch checks if any task running/completed today; if not, show nudge.
 */

import { supabase } from '@/lib/supabase-client';
import { logger } from '@shared/utils';
import { useAuth } from '@/contexts/AuthContext';
import {
  getNotificationsIdleEnabled,
  useNotificationsEnabled,
} from '@/hooks/useNotificationsEnabled';
import { requestNotificationPermission } from '@/notifications/requestPermission';
import * as Notifications from 'expo-notifications';
import * as BackgroundTask from 'expo-background-task';
import * as TaskManager from 'expo-task-manager';
import { useCallback } from 'react';
import { Platform } from 'react-native';

const DUE_DATE_CHANNEL_ID = 'due-date-reminders';
const IDLE_CHANNEL_ID = 'idle-nudges';
const IDLE_BACKGROUND_TASK = 'idle-nudge-check';

/** Schedule due-date nudge for 9am on the given date (YYYY-MM-DD). */
export async function scheduleDueDateNudge(
  taskId: string,
  taskName: string,
  dueDate: string
): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  if (!(await requestNotificationPermission())) return null;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(DUE_DATE_CHANNEL_ID, {
        name: 'Task reminders',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    const [y, m, d] = dueDate.split('-').map(Number);
    const triggerDate = new Date(y, m - 1, d, 9, 0, 0);
    if (triggerDate.getTime() <= Date.now()) return null;

    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Task due today',
        body: `"${taskName}" is due today and hasn't been started.`,
        data: { taskId, taskName, type: 'due-date', dueDate },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: triggerDate,
        channelId: DUE_DATE_CHANNEL_ID,
      },
    });

    return identifier;
  } catch (e) {
    logger.warn('Failed to schedule due-date nudge', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
    return null;
  }
}

/** Cancel due-date nudge for a task. */
export async function cancelDueDateNudge(taskId: string): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    const toCancel = scheduled.find(
      (n) => n.content.data?.taskId === taskId && n.content.data?.type === 'due-date'
    );
    if (toCancel?.identifier) {
      await Notifications.cancelScheduledNotificationAsync(toCancel.identifier);
    }
  } catch (e) {
    logger.warn('Failed to cancel due-date nudge', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
  }
}

/** Check if we should show idle nudge (no task running or completed today). */
async function shouldShowIdleNudge(userId: string): Promise<boolean> {
  const today = new Date().toISOString().split('T')[0];
  const startOfDay = `${today}T00:00:00.000Z`;

  const { data: running } = await supabase
    .from('tasks')
    .select('id')
    .eq('user_id', userId)
    .eq('status', 'running')
    .limit(1);

  if (running && running.length > 0) return false;

  const { data: completed } = await supabase
    .from('tasks')
    .select('id')
    .eq('user_id', userId)
    .gte('completed_at', startOfDay)
    .limit(1);

  if (completed && completed.length > 0) return false;

  return true;
}

/** Present idle nudge notification. */
async function presentIdleNudge(): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(IDLE_CHANNEL_ID, {
        name: 'Productivity reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title: "You haven't tracked any time today",
        body: 'Tap to get started.',
        data: { type: 'idle-nudge' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 1,
        channelId: IDLE_CHANNEL_ID,
      },
    });
  } catch (e) {
    logger.warn('Failed to present idle nudge', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
  }
}

/** Define and register the idle nudge background task. */
export async function registerIdleNudgeTask(): Promise<void> {
  if (Platform.OS === 'web') return;

  TaskManager.defineTask(IDLE_BACKGROUND_TASK, async () => {
    if (!getNotificationsIdleEnabled()) return;

    const hour = new Date().getHours();
    if (hour < 9 || hour > 18) return;

    const { data } = await supabase.auth.getSession();
    const userId = data?.session?.user?.id;
    if (!userId) return;

    const shouldShow = await shouldShowIdleNudge(userId);
    if (shouldShow) {
      await presentIdleNudge();
    }
  });

  await BackgroundTask.registerTaskAsync(IDLE_BACKGROUND_TASK, {
    minimumInterval: 60 * 60,
  });
}

/**
 * Hook that provides nudge scheduling helpers.
 * Used by TasksProvider to schedule/cancel due-date nudges on add/update.
 */
export function useNudgeNotifications() {
  const { session } = useAuth();
  const { dueDate: dueDateEnabled } = useNotificationsEnabled();

  const scheduleDueDate = useCallback(
    async (taskId: string, taskName: string, dueDate: string) => {
      if (!session?.user.id || !dueDateEnabled) return null;
      return scheduleDueDateNudge(taskId, taskName, dueDate);
    },
    [session?.user.id, dueDateEnabled]
  );

  const cancelDueDate = useCallback(async (taskId: string) => {
    return cancelDueDateNudge(taskId);
  }, []);

  return { scheduleDueDate, cancelDueDate };
}
