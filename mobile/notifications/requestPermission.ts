/**
 * Request notification permission. Call when user engages with a notification-related feature
 * (e.g. enabling a toggle in Settings, adding a task with due date, starting a task).
 * Returns true if granted, false otherwise.
 */

import { logger } from '@shared/utils/logger';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch (e) {
    logger.warn('Failed to request notification permission', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
    return false;
  }
}
