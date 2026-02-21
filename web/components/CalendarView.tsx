'use client';

import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { enUS } from 'date-fns/locale/en-US';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { getEventsForRange, getEventSourceColor } from '@shared/services/calendar';
import type { Task } from '@shared/types';
import type { CalendarEvent } from '@shared/types/calendar';

const locales = { 'en-US': enUS };
const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

type CalendarViewProps = {
  tasks: Task[];
  onEventClick?: (event: CalendarEvent) => void;
};

export function CalendarView({ tasks, onEventClick }: CalendarViewProps) {
  const events = getEventsForRange(
    tasks,
    new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    new Date(new Date().getFullYear(), new Date().getMonth() + 2, 0)
  );

  return (
    <div className="h-[600px]">
      <Calendar
        localizer={localizer}
        events={events}
        startAccessor="start"
        endAccessor="end"
        titleAccessor="title"
        onSelectEvent={(evt) => onEventClick?.(evt as CalendarEvent)}
        eventPropGetter={(event) => ({
          style: { backgroundColor: getEventSourceColor(event as CalendarEvent) },
        })}
        views={['month', 'week']}
        defaultView="month"
      />
    </div>
  );
}
