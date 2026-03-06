/**
 * Notification setup: categories, handler, response listener.
 * Called from app root (_layout.tsx).
 * When app is in foreground: suppress system notification, show in-app toast instead.
 * When app is in background or closed: show regular system notification.
 */

import { supabase } from '@/lib/supabase';
import * as Notifications from 'expo-notifications';
import { AppState, Platform } from 'react-native';
import { rescheduleOverrunForKeepGoing } from '@/hooks/useTaskNotifications';

const TASK_OVERRUN_CATEGORY = 'TASK_OVERRUN';

export async function setupNotificationCategories(): Promise<void> {
  if (Platform.OS === 'web') return;

  await Notifications.setNotificationCategoryAsync(TASK_OVERRUN_CATEGORY, [
    {
      identifier: 'PAUSE',
      buttonTitle: 'Pause',
      options: { isDestructive: false, isAuthenticationRequired: false },
    },
    {
      identifier: 'KEEP_GOING',
      buttonTitle: 'Keep Going',
      options: { isDestructive: false, isAuthenticationRequired: false },
    },
  ]);
}

export function setupNotificationHandler(): void {
  if (Platform.OS === 'web') return;

  Notifications.setNotificationHandler({
    handleNotification: async () => {
      const inForeground = AppState.currentState === 'active';
      return {
        shouldShowBanner: !inForeground,
        shouldShowList: !inForeground,
        shouldPlaySound: true,
        shouldSetBadge: false,
      };
    },
  });
}

export type ForegroundNotification = {
  title: string;
  body: string;
  data?: Record<string, unknown>;
};

/** Register listener for notifications received while app is in foreground. Calls onForegroundNotification to show in-app toast. */
export function addForegroundNotificationListener(
  onForegroundNotification: (n: ForegroundNotification) => void
): () => void {
  if (Platform.OS === 'web') return () => {};

  const sub = Notifications.addNotificationReceivedListener((notification) => {
    if (AppState.currentState !== 'active') return;
    const { title, body, data } = notification.request.content;
    onForegroundNotification({
      title: title ?? '',
      body: body ?? '',
      data: (data as Record<string, unknown>) ?? undefined,
    });
  });

  return () => sub.remove();
}

export function addNotificationResponseListener(): () => void {
  if (Platform.OS === 'web') return () => {};

  const sub = Notifications.addNotificationResponseReceivedListener(async (response) => {
    const { actionIdentifier, notification } = response;
    const data = notification.request.content.data as {
      taskId?: string;
      taskName?: string;
      type?: string;
    };

    if (data?.type !== 'overrun' || !data.taskId) return;

    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData?.session?.user?.id;
    if (!userId) return;

    if (actionIdentifier === 'PAUSE') {
      await supabase.rpc('pause_task', {
        p_task_id: data.taskId,
        p_user_id: userId,
      });
      const { setWidgetTaskState, getWidgetNextTaskState } = await import('@/widgets/widgetState');
      const { requestWidgetUpdate } = await import('react-native-android-widget');
      const { TaskWidget } = await import('@/widgets/TaskWidget');
      const React = await import('react');
      await setWidgetTaskState(null);
      const nextTask = await getWidgetNextTaskState();
      requestWidgetUpdate({
        widgetName: 'Task',
        renderWidget: () => React.createElement(TaskWidget, { state: null, nextTask }),
      });
    } else if (actionIdentifier === 'KEEP_GOING' && data.taskName) {
      const startedAt = new Date().toISOString();
      await rescheduleOverrunForKeepGoing(data.taskId, data.taskName, startedAt);
    }
  });

  return () => sub.remove();
}
