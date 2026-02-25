'use client';

import {
  getEventsForRange,
  getMonthGridRange,
  getTasksForDate,
  groupEventsByDate,
} from '@shared/services/calendar/service';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import type { CalendarEvent } from '@shared/types/calendar';
import type { Project, Task } from '@shared/types';
import { addDays, addMonths, eachDayOfInterval, isSameMonth, subDays, subMonths } from 'date-fns';
import { useCallback, useMemo, useState } from 'react';
import CalendarToolbar from '../app/(app)/tasks/components/calendar/CalendarToolbar';
import { CalendarDayView } from '../app/(app)/tasks/components/calendar/CalendarDayView';
import { CalendarMonthGrid } from '../app/(app)/tasks/components/calendar/CalendarMonthGrid';
import { CalendarSidebar } from '../app/(app)/tasks/components/calendar/CalendarSidebar';
import { CalendarTaskModal } from '../app/(app)/tasks/components/calendar/CalendarTaskModal';

type CalendarViewProps = {
  tasks: Task[];
  projects?: Project[];
  colorMode?: CalendarEventColorMode;
  onColorModeChange?: (mode: CalendarEventColorMode) => void;
  onEventClick?: (event: CalendarEvent) => void;
};

export function CalendarView({
  tasks,
  projects = [],
  colorMode = 'priority',
  onColorModeChange,
  onEventClick,
}: CalendarViewProps) {
  const today = useMemo(() => new Date(), []);
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(() => new Date(today));
  const [currentView, setCurrentView] = useState<'month' | 'day'>('month');
  const [modalTask, setModalTask] = useState<{ task: Task; event: CalendarEvent } | null>(null);

  const rangeStart = useMemo(() => new Date(viewYear, viewMonth - 1, 1), [viewYear, viewMonth]);
  const rangeEnd = useMemo(() => new Date(viewYear, viewMonth + 2, 0), [viewYear, viewMonth]);

  const events = useMemo(
    () => getEventsForRange(tasks, rangeStart, rangeEnd),
    [tasks, rangeStart, rangeEnd]
  );

  const eventsByDate = useMemo(() => groupEventsByDate(events), [events]);

  const tasksForDate = useCallback((d: Date) => getTasksForDate(tasks, events, d), [tasks, events]);

  const selectedTasks = useMemo(() => tasksForDate(selectedDate), [tasksForDate, selectedDate]);

  const handlePrev = useCallback(() => {
    if (currentView === 'month') {
      const d = subMonths(new Date(viewYear, viewMonth, 1), 1);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
      const newMonthStart = new Date(d.getFullYear(), d.getMonth(), 1);
      setSelectedDate(
        isSameMonth(today, newMonthStart)
          ? new Date(today)
          : new Date(d.getFullYear(), d.getMonth(), 1)
      );
    } else {
      const next = subDays(selectedDate, 1);
      setSelectedDate(next);
      setViewYear(next.getFullYear());
      setViewMonth(next.getMonth());
    }
  }, [currentView, viewYear, viewMonth, selectedDate, today]);

  const handleNext = useCallback(() => {
    if (currentView === 'month') {
      const d = addMonths(new Date(viewYear, viewMonth, 1), 1);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
      const newMonthStart = new Date(d.getFullYear(), d.getMonth(), 1);
      setSelectedDate(
        isSameMonth(today, newMonthStart)
          ? new Date(today)
          : new Date(d.getFullYear(), d.getMonth(), 1)
      );
    } else {
      const next = addDays(selectedDate, 1);
      setSelectedDate(next);
      setViewYear(next.getFullYear());
      setViewMonth(next.getMonth());
    }
  }, [currentView, viewYear, viewMonth, selectedDate, today]);

  const handleToday = useCallback(() => {
    setSelectedDate(new Date(today));
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  }, [today]);

  const handleDaySelect = useCallback(
    (d: Date) => {
      setSelectedDate(d);
      const isOther = !isSameMonth(d, new Date(viewYear, viewMonth, 1));
      if (isOther) {
        setViewYear(d.getFullYear());
        setViewMonth(d.getMonth());
      }
    },
    [viewYear, viewMonth]
  );

  const handleMiniPrevMonth = useCallback(() => {
    const m = viewMonth - 1;
    if (m < 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
      const newMonthStart = new Date(viewYear - 1, 11, 1);
      setSelectedDate(
        isSameMonth(today, newMonthStart) ? new Date(today) : new Date(viewYear - 1, 11, 1)
      );
    } else {
      setViewMonth(m);
      const newMonthStart = new Date(viewYear, m, 1);
      setSelectedDate(
        isSameMonth(today, newMonthStart) ? new Date(today) : new Date(viewYear, m, 1)
      );
    }
  }, [viewYear, viewMonth, today]);

  const handleMiniNextMonth = useCallback(() => {
    const m = viewMonth + 1;
    if (m > 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
      const newMonthStart = new Date(viewYear + 1, 0, 1);
      setSelectedDate(
        isSameMonth(today, newMonthStart) ? new Date(today) : new Date(viewYear + 1, 0, 1)
      );
    } else {
      setViewMonth(m);
      const newMonthStart = new Date(viewYear, m, 1);
      setSelectedDate(
        isSameMonth(today, newMonthStart) ? new Date(today) : new Date(viewYear, m, 1)
      );
    }
  }, [viewYear, viewMonth, today]);

  const handleTaskClick = useCallback((task: Task, event: CalendarEvent) => {
    setModalTask({ task, event });
  }, []);

  const handleShowMore = useCallback(
    (d: Date) => {
      handleDaySelect(d);
      setCurrentView('day');
    },
    [handleDaySelect]
  );

  const handleOpenTask = useCallback(() => {
    if (modalTask && onEventClick) {
      onEventClick(modalTask.event);
      setModalTask(null);
    }
  }, [modalTask, onEventClick]);

  const monthDays = useMemo(() => {
    const { start, end } = getMonthGridRange(viewYear, viewMonth);
    return eachDayOfInterval({ start, end });
  }, [viewYear, viewMonth]);

  const miniDays = useMemo(() => {
    const { start, end } = getMonthGridRange(viewYear, viewMonth);
    return eachDayOfInterval({ start, end });
  }, [viewYear, viewMonth]);

  return (
    <div className="calendar-mockup flex min-h-[calc(100vh-14rem)] flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background">
      <CalendarToolbar
        viewYear={viewYear}
        viewMonth={viewMonth}
        selectedDate={selectedDate}
        currentView={currentView}
        colorMode={colorMode}
        onColorModeChange={onColorModeChange}
        onPrev={handlePrev}
        onNext={handleNext}
        onToday={handleToday}
        onViewChange={setCurrentView}
      />
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <CalendarSidebar
          viewYear={viewYear}
          viewMonth={viewMonth}
          selectedDate={selectedDate}
          miniDays={miniDays}
          eventsByDate={eventsByDate}
          selectedTasks={selectedTasks}
          colorMode={colorMode}
          projects={projects}
          onDaySelect={handleDaySelect}
          onPrevMonth={handleMiniPrevMonth}
          onNextMonth={handleMiniNextMonth}
          onTaskClick={handleTaskClick}
        />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {currentView === 'month' ? (
            <CalendarMonthGrid
              viewYear={viewYear}
              viewMonth={viewMonth}
              monthDays={monthDays}
              selectedDate={selectedDate}
              colorMode={colorMode}
              projects={projects}
              tasksForDate={tasksForDate}
              onDaySelect={handleDaySelect}
              onTaskClick={handleTaskClick}
              onShowMore={handleShowMore}
            />
          ) : (
            <CalendarDayView
              selectedDate={selectedDate}
              selectedTasks={selectedTasks}
              colorMode={colorMode}
              projects={projects}
              onTaskClick={handleTaskClick}
            />
          )}
        </div>
      </div>
      {modalTask && (
        <CalendarTaskModal
          task={modalTask.task}
          event={modalTask.event}
          colorMode={colorMode}
          projects={projects}
          onClose={() => setModalTask(null)}
          onOpenTask={onEventClick ? handleOpenTask : undefined}
        />
      )}
    </div>
  );
}
