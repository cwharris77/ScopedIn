/**
 * Syncs the active running task to widget state and requests widget updates.
 * Called from TasksContext when task is started, paused, or completed.
 */

import { useCallback } from 'react';
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { TaskWidget } from '@/widgets/TaskWidget';
import { setWidgetTaskState } from '@/widgets/widgetState';

export function useWidgetTaskSync() {
  const updateWidget = useCallback((state: Parameters<typeof setWidgetTaskState>[0]) => {
    if (Platform.OS !== 'android') return;

    setWidgetTaskState(state).then(() => {
      requestWidgetUpdate({
        widgetName: 'Task',
        renderWidget: () => <TaskWidget state={state} />,
      });
    });
  }, []);

  return { updateWidget };
}
