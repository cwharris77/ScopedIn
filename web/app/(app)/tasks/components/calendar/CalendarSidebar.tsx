'use client';

import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import type { Project, Task } from '@shared/types';
import type { CalendarEvent } from '@shared/types/calendar';
import { CalendarDayPanel } from './CalendarDayPanel';
import { CalendarMiniMonth } from './CalendarMiniMonth';

type CalendarSidebarProps = {
  viewYear: number;
  viewMonth: number;
  selectedDate: Date;
  miniDays: Date[];
  eventsByDate: Map<string, CalendarEvent[]>;
  selectedTasks: { task: Task; event: CalendarEvent }[];
  colorMode: CalendarEventColorMode;
  projects: Project[];
  onDaySelect: (d: Date) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onTaskClick: (task: Task, event: CalendarEvent) => void;
};

export function CalendarSidebar({
  viewYear,
  viewMonth,
  selectedDate,
  miniDays,
  eventsByDate,
  selectedTasks,
  colorMode,
  projects,
  onDaySelect,
  onPrevMonth,
  onNextMonth,
  onTaskClick,
}: CalendarSidebarProps) {
  return (
    <aside className="hidden w-[210px] flex-shrink-0 flex-col border-r border-border bg-background-secondary md:flex">
      <CalendarMiniMonth
        viewYear={viewYear}
        viewMonth={viewMonth}
        selectedDate={selectedDate}
        miniDays={miniDays}
        eventsByDate={eventsByDate}
        onDaySelect={onDaySelect}
        onPrevMonth={onPrevMonth}
        onNextMonth={onNextMonth}
      />
      <CalendarDayPanel
        selectedDate={selectedDate}
        selectedTasks={selectedTasks}
        colorMode={colorMode}
        projects={projects}
        onTaskClick={onTaskClick}
      />
    </aside>
  );
}
