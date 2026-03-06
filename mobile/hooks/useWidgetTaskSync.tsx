/**
 * Syncs the active running task and next-task suggestion to widget state.
 * Called from TasksContext when task state changes or tasks load.
 */

import { useCallback } from 'react';
import { Platform } from 'react-native';
import { requestWidgetUpdate } from 'react-native-android-widget';
import { TaskWidget } from '@/widgets/TaskWidget';
import {
  setWidgetTaskState,
  getWidgetNextTaskState,
  setWidgetNextTaskState,
  getWidgetTaskState,
  type WidgetNextTaskState,
} from '@/widgets/widgetState';

type Task = {
  id: string;
  name: string;
  priority?: number | null;
  project?: { name: string } | null;
  due_date?: string | null;
  status: string | null;
};

function pickNextTask(tasks: Task[]): WidgetNextTaskState {
  const today = new Date().toISOString().slice(0, 10);
  const candidates = tasks.filter((t) => t.status !== 'completed' && t.status !== 'running' && t.status != null);

  if (candidates.length === 0) return null;

  const sorted = [...candidates].sort((a, b) => {
    const aDueToday = a.due_date?.slice(0, 10) === today ? 1 : 0;
    const bDueToday = b.due_date?.slice(0, 10) === today ? 1 : 0;
    if (bDueToday !== aDueToday) return bDueToday - aDueToday;
    return (b.priority ?? 5) - (a.priority ?? 5);
  });

  const t = sorted[0];
  const priorityName: 'low' | 'medium' | 'high' =
    t.priority === 1 ? 'low' : t.priority === 10 ? 'high' : 'medium';

  return {
    taskId: t.id,
    taskName: t.name,
    priority: t.priority != null ? priorityName : undefined,
    projectName: t.project?.name ?? undefined,
  };
}

export function useWidgetTaskSync() {
  // Note: elapsedSeconds in WidgetTaskState is a snapshot written at start time.
  // The widget does not live-update — it shows elapsed as of the last app interaction.
  const updateWidget = useCallback((state: Parameters<typeof setWidgetTaskState>[0]) => {
    if (Platform.OS !== 'android') return;

    setWidgetTaskState(state).then(async () => {
      const nextTask = await getWidgetNextTaskState();
      requestWidgetUpdate({
        widgetName: 'Task',
        renderWidget: () => <TaskWidget state={state} nextTask={nextTask} />,
      });
    });
  }, []);

  const syncNextTask = useCallback((tasks: Task[]) => {
    if (Platform.OS !== 'android') return;

    const next = pickNextTask(tasks);
    setWidgetNextTaskState(next).then(async () => {
      const activeState = await getWidgetTaskState();
      if (!activeState) {
        requestWidgetUpdate({
          widgetName: 'Task',
          renderWidget: () => <TaskWidget state={null} nextTask={next} />,
        });
      }
    });
  }, []);

  return { updateWidget, syncNextTask };
}
