/**
 * Syncs the most recently updated task to widget state and requests widget updates.
 * Called from TasksContext when task state changes or tasks load.
 */

import { useCallback } from 'react';
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { TaskWidget } from '@/widgets/TaskWidget';
import {
  setWidgetNextTaskState,
  getWidgetNextTaskState,
  type WidgetNextTaskState,
} from '@/widgets/widgetState';

type Task = {
  id: string;
  name: string;
  priority?: number | null;
  project?: { name: string } | null;
  updated_at?: string | null;
  status: string | null;
  estimated_minutes?: number | null;
};

function pickNextTask(tasks: Task[]): WidgetNextTaskState {
  // Include all non-completed tasks (running tasks are fine to show)
  const candidates = tasks.filter((t) => t.status !== 'completed' && t.status != null);

  if (candidates.length === 0) return null;

  // Most recently updated task first
  const sorted = [...candidates].sort((a, b) => {
    const aTime = a.updated_at ?? '';
    const bTime = b.updated_at ?? '';
    return bTime.localeCompare(aTime);
  });

  const t = sorted[0];
  const priorityName: 'low' | 'medium' | 'high' =
    t.priority === 1 ? 'low' : t.priority === 10 ? 'high' : 'medium';

  return {
    taskId: t.id,
    taskName: t.name,
    priority: t.priority != null ? priorityName : undefined,
    projectName: t.project?.name ?? undefined,
    status: t.status ?? undefined,
    estimatedMinutes: t.estimated_minutes ?? undefined,
  };
}

export function useWidgetTaskSync() {
  const updateWidget = useCallback(() => {
    if (Platform.OS !== 'android') return;

    getWidgetNextTaskState().then((nextTask) => {
      requestWidgetUpdate({
        widgetName: 'Task',
        renderWidget: () => <TaskWidget nextTask={nextTask} />,
      });
    });
  }, []);

  const syncNextTask = useCallback((tasks: Task[]) => {
    if (Platform.OS !== 'android') return;

    const next = pickNextTask(tasks);
    setWidgetNextTaskState(next).then(() => {
      requestWidgetUpdate({
        widgetName: 'Task',
        renderWidget: () => <TaskWidget nextTask={next} />,
      });
    });
  }, []);

  return { updateWidget, syncNextTask };
}
