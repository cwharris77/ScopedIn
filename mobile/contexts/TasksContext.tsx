import { useTasks as useTasksHook } from '@shared/hooks/useTasks';
import { useTaskNotifications } from '@/hooks/useTaskNotifications';
import { useNudgeNotifications } from '@/hooks/useNudgeNotifications';
import { useWidgetTaskSync } from '@/hooks/useWidgetTaskSync';
import { createContext, ReactNode, useCallback, useContext, useEffect } from 'react';

const TasksContext = createContext<ReturnType<typeof useTasksHook> | null>(null);

export function TasksProvider({ children }: { children: ReactNode }) {
  const tasksValue = useTasksHook();
  const { schedule: scheduleOverrun, cancel: cancelOverrun } = useTaskNotifications();
  const { scheduleDueDate, cancelDueDate } = useNudgeNotifications();
  const { updateWidget, syncNextTask } = useWidgetTaskSync();

  useEffect(() => {
    if (tasksValue.tasks) {
      syncNextTask(tasksValue.tasks);
    }
  }, [tasksValue.tasks, syncNextTask]);

  const startTask = useCallback(
    async (id: string) => {
      const result = await tasksValue.startTask(id);
      if (result.data) {
        const task = result.data;
        if (task.started_at) {
          await scheduleOverrun(task.id, task.name, task.estimated_minutes, task.started_at);
          const priorityName: 'low' | 'medium' | 'high' =
            task.priority === 1 ? 'low' : task.priority === 10 ? 'high' : 'medium';
          updateWidget({
            taskId: task.id,
            taskName: task.name,
            priority: priorityName,
            estimatedMinutes: task.estimated_minutes ?? undefined,
            elapsedSeconds: 0,
            startedAt: task.started_at,
          });
        }
        await cancelDueDate(task.id);
      }
      return result;
    },
    [tasksValue, scheduleOverrun, cancelDueDate, updateWidget]
  );

  const pauseTask = useCallback(
    async (id: string) => {
      const result = await tasksValue.pauseTask(id);
      if (!result.error) {
        await cancelOverrun(id);
        updateWidget(null);
      }
      return result;
    },
    [tasksValue, cancelOverrun, updateWidget]
  );

  const completeTask = useCallback(
    async (id: string, options?: { completion_notes?: string }) => {
      const result = await tasksValue.completeTask(id, options);
      if (!result.error) {
        await cancelOverrun(id);
        updateWidget(null);
      }
      if (result.data) await cancelDueDate(result.data.id);
      return result;
    },
    [tasksValue, cancelOverrun, cancelDueDate, updateWidget]
  );

  const addTask = useCallback(
    async (taskData: Parameters<typeof tasksValue.addTask>[0]) => {
      const result = await tasksValue.addTask(taskData);
      if (!result.error && result.data?.due_date) {
        await scheduleDueDate(result.data.id, result.data.name, result.data.due_date);
      }
      return result;
    },
    [tasksValue, scheduleDueDate]
  );

  const updateTask = useCallback(
    async (id: string, updates: Parameters<typeof tasksValue.updateTask>[1]) => {
      const task = tasksValue.tasks.find((t) => t.id === id);
      if (task?.due_date && (updates.due_date === null || updates.due_date === undefined)) {
        await cancelDueDate(id);
      }
      const result = await tasksValue.updateTask(id, updates);
      if (!result.error && result.data) {
        if (result.data.due_date) {
          await cancelDueDate(id);
          await scheduleDueDate(result.data.id, result.data.name, result.data.due_date);
        } else {
          await cancelDueDate(id);
        }
      }
      return result;
    },
    [tasksValue, scheduleDueDate, cancelDueDate]
  );

  const value = {
    ...tasksValue,
    startTask,
    pauseTask,
    completeTask,
    addTask,
    updateTask,
  };

  return <TasksContext.Provider value={value}>{children}</TasksContext.Provider>;
}

export function useTasks() {
  const context = useContext(TasksContext);
  if (!context) {
    throw new Error('useTasks must be used within TasksProvider');
  }
  return context;
}
