'use client';

import { CalendarView } from '@/components/CalendarView';
import type { Task } from '@shared/types';

interface TasksCalendarViewProps {
  tasks: Task[];
  onEventClick?: (event: { taskId?: string }) => void;
}

/**
 * Calendar view for tasks page. Shows all tasks by date.
 * No sort/filter bar — those are for list view only.
 */
export function TasksCalendarView({ tasks, onEventClick }: TasksCalendarViewProps) {
  return (
    <div className="mt-6 flex min-h-0 flex-1 flex-col">
      <CalendarView tasks={tasks} onEventClick={onEventClick} />
    </div>
  );
}
