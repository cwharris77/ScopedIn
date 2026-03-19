/**
 * Local notifications for focus / Pomodoro phase boundaries (native only).
 */

import { requestNotificationPermission } from '@/notifications/requestPermission';
import { logger } from '@shared/utils';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const FOCUS_CHANNEL_ID = 'focus-timer';

/** Data `type` for in-app chime; `setupNotificationHandler` hides banner but plays default sound. */
export const FOCUS_BOUNDARY_CHIME_NOTIFICATION_TYPE = 'focus_boundary_chime';

export type FocusNotificationKind = 'break_start' | 'work_resume';

export async function cancelFocusNotifications(taskId: string): Promise<void> {
  if (Platform.OS === 'web') return;

  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const n of scheduled) {
      const data = n.content.data as { type?: string; taskId?: string } | undefined;
      if (data?.type === 'focus' && data?.taskId === taskId) {
        await Notifications.cancelScheduledNotificationAsync(n.identifier);
      }
    }
  } catch (e) {
    logger.warn('Failed to cancel focus notifications', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
  }
}

/**
 * Schedule a single phase-boundary notification. Cancels other focus notifications for this task first.
 */
export async function scheduleFocusBoundaryNotification(
  taskId: string,
  taskName: string,
  fireAt: Date,
  kind: FocusNotificationKind
): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  if (!(await requestNotificationPermission())) return null;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(FOCUS_CHANNEL_ID, {
        name: 'Focus timer',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    await cancelFocusNotifications(taskId);

    const title = kind === 'break_start' ? 'Break time' : 'Back to focus';
    const body =
      kind === 'break_start' ? `Take a break from “${taskName}”.` : `Resume work on “${taskName}”.`;

    return await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        data: { type: 'focus', taskId, kind },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fireAt,
        channelId: FOCUS_CHANNEL_ID,
      },
    });
  } catch (e) {
    logger.warn('Failed to schedule focus notification', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
    return null;
  }
}

/**
 * Plays the platform default notification alert when a focus segment ends (work↔break).
 * Uses an immediate local notification with sound only (no banner) via notification handler.
 */
export async function playFocusPhaseBoundaryAlert(): Promise<void> {
  if (Platform.OS === 'web') return;
  if (!(await requestNotificationPermission())) return;

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(FOCUS_CHANNEL_ID, {
        name: 'Focus timer',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        // Minimal visible text; banner suppressed for this `data.type` in app notification handler.
        title: ' ',
        body: ' ',
        sound: 'default',
        data: { type: FOCUS_BOUNDARY_CHIME_NOTIFICATION_TYPE },
      },
      trigger:
        Platform.OS === 'android'
          ? {
              type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
              seconds: 0,
              channelId: FOCUS_CHANNEL_ID,
            }
          : null,
    });
  } catch (e) {
    logger.warn('Failed to play focus boundary alert', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
  }
}
