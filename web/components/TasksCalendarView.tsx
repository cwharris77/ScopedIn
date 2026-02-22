'use client';

import { CalendarView } from '@/components/CalendarView';
import type { Project, Task } from '@shared/types';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';

interface TasksCalendarViewProps {
  tasks: Task[];
  projects: Project[];
  colorMode: CalendarEventColorMode;
  onColorModeChange: (mode: CalendarEventColorMode) => void;
  onEventClick?: (event: { taskId?: string }) => void;
}

/**
 * Calendar view for tasks page. Shows all tasks by date.
 * No sort/filter bar — those are for list view only.
 */
export function TasksCalendarView({
  tasks,
  projects,
  colorMode,
  onColorModeChange,
  onEventClick,
}: TasksCalendarViewProps) {
  return (
    <div className="mt-6 flex min-h-0 flex-1 flex-col">
      <CalendarView
        tasks={tasks}
        projects={projects}
        colorMode={colorMode}
        onColorModeChange={onColorModeChange}
        onEventClick={onEventClick}
      />
    </div>
  );
}
