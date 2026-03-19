/**
 * Morning kickoff reminder — a daily scheduled notification at a user-configured time.
 * Uses a DAILY trigger (OS-scheduled, AlarmManager on Android) which is far more reliable
 * than the background-task-based idle nudge.
 *
 * This is the fix for "Core Problem: forget to start task in ScopedIn" — a proactive
 * morning prompt before the user starts working, rather than a reactive idle check.
 */

import { logger } from '@shared/utils';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export const MORNING_CHANNEL_ID = 'morning-reminders';
/** Fixed identifier so we can cancel by ID without scanning all scheduled notifications. */
export const MORNING_REMINDER_ID = 'morning-reminder-daily';

export const MORNING_REMINDER_TIMES: { label: string; hour: number; minute: number }[] = [
  { label: '6:00 AM', hour: 6, minute: 0 },
  { label: '6:30 AM', hour: 6, minute: 30 },
  { label: '7:00 AM', hour: 7, minute: 0 },
  { label: '7:30 AM', hour: 7, minute: 30 },
  { label: '8:00 AM', hour: 8, minute: 0 },
  { label: '8:30 AM', hour: 8, minute: 30 },
  { label: '9:00 AM', hour: 9, minute: 0 },
  { label: '9:30 AM', hour: 9, minute: 30 },
  { label: '10:00 AM', hour: 10, minute: 0 },
];

export const DEFAULT_MORNING_HOUR = 8;
export const DEFAULT_MORNING_MINUTE = 30;

export function formatMorningTime(hour: number, minute: number): string {
  const period = hour < 12 ? 'AM' : 'PM';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  const m = String(minute).padStart(2, '0');
  return `${h}:${m} ${period}`;
}

export async function scheduleMorningReminder(hour: number, minute: number): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    await cancelMorningReminder();

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(MORNING_CHANNEL_ID, {
        name: 'Daily reminders',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }

    await Notifications.scheduleNotificationAsync({
      identifier: MORNING_REMINDER_ID,
      content: {
        title: 'Time to scope your day',
        body: 'Tap to see your tasks and get started.',
        data: { type: 'morning-reminder' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        channelId: MORNING_CHANNEL_ID,
      } as Notifications.DailyTriggerInput,
    });
  } catch (e) {
    logger.warn('Failed to schedule morning reminder', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
  }
}

export async function cancelMorningReminder(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelScheduledNotificationAsync(MORNING_REMINDER_ID);
  } catch {
    // Notification may not exist yet — ignore.
  }
}
