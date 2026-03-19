/**
 * Notification setup: categories, handler, response listener.
 * Called from app root (_layout.tsx).
 * Always shows system notifications regardless of app state.
 */

import { FOCUS_BOUNDARY_CHIME_NOTIFICATION_TYPE } from '@/notifications/focusNotifications';
import { rescheduleOverrunForKeepGoing } from '@/hooks/useTaskNotifications';
import { supabase } from '@/lib/supabase-client';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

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
    handleNotification: async (notification) => {
      const data = notification.request.content.data as { type?: string } | undefined;
      if (data?.type === FOCUS_BOUNDARY_CHIME_NOTIFICATION_TYPE) {
        return {
          shouldShowBanner: false,
          shouldShowList: false,
          shouldPlaySound: true,
          shouldSetBadge: false,
        };
      }
      if (data?.type === 'focus') {
        // Foreground: phase UI + `playFocusPhaseBoundaryAlert` handle sound — skip duplicate ding
        // from the scheduled boundary notification. Background delivery still uses system presentation.
        return {
          shouldShowBanner: false,
          shouldShowList: false,
          shouldPlaySound: false,
          shouldSetBadge: false,
        };
      }
      return {
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      };
    },
  });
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
      const { getWidgetNextTaskState } = await import('@/widgets/widgetState');
      const { requestWidgetUpdate } = await import('react-native-android-widget');
      const { TaskWidget } = await import('@/widgets/TaskWidget');
      const React = await import('react');
      const nextTask = getWidgetNextTaskState();
      requestWidgetUpdate({
        widgetName: 'Task',
        renderWidget: () => React.createElement(TaskWidget, { nextTask }),
      });
    } else if (actionIdentifier === 'KEEP_GOING' && data.taskName) {
      const startedAt = new Date().toISOString();
      await rescheduleOverrunForKeepGoing(data.taskId, data.taskName, startedAt);
    }
  });

  return () => sub.remove();
}
