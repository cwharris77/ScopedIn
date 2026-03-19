/**
 * Manual test triggers for each notification type.
 * Use in Settings to verify notifications work without waiting for real triggers.
 */

import { scheduleOverrunNotification } from '@/hooks/useTaskNotifications';
import { MORNING_CHANNEL_ID } from '@/notifications/morningReminder';
import { logger } from '@shared/utils';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export const TEST_DELAY_SECONDS = 3;

/** Fire long-running task alert in TEST_DELAY_SECONDS. Uses real overrun content + Pause/Keep Going. */
export async function triggerOverrunTest(): Promise<void> {
  if (Platform.OS === 'web') return;
  const startedAt = new Date(Date.now() - (75 * 1000 - TEST_DELAY_SECONDS * 1000)).toISOString();
  await scheduleOverrunNotification('test-overrun', 'Test Task', 1, startedAt);
}

/** Fire due-date reminder in TEST_DELAY_SECONDS. */
export async function triggerDueDateTest(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('due-date-reminders', {
        name: 'Task reminders',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Task due today',
        body: '"Test Task" is due today and hasn\'t been started.',
        data: { taskId: 'test-due', taskName: 'Test Task', type: 'due-date', dueDate: 'test' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: TEST_DELAY_SECONDS,
        channelId: 'due-date-reminders',
      },
    });
  } catch (e) {
    logger.warn('Failed to trigger due-date test', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
  }
}

/** Fire morning kickoff reminder in TEST_DELAY_SECONDS. */
export async function triggerMorningTest(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(MORNING_CHANNEL_ID, {
        name: 'Daily reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Time to scope your day',
        body: 'Tap to see your tasks and get started.',
        data: { type: 'morning-reminder' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: TEST_DELAY_SECONDS,
        channelId: MORNING_CHANNEL_ID,
      },
    });
  } catch (e) {
    logger.warn('Failed to trigger morning test', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
  }
}

/** Fire idle nudge in TEST_DELAY_SECONDS. */
export async function triggerIdleTest(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('idle-nudges', {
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
        seconds: TEST_DELAY_SECONDS,
        channelId: 'idle-nudges',
      },
    });
  } catch (e) {
    logger.warn('Failed to trigger idle test', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
  }
}
