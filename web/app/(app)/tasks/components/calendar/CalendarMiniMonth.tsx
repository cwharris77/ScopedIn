'use client';

import { DOW_LABELS, MONTH_NAMES, toDateKey } from '@shared/services/calendar/service';
import { CalendarEvent } from '@shared/types/calendar';
import { format, isSameDay, isSameMonth, isToday } from 'date-fns';

interface CalendarMiniMonthProps {
  viewYear: number;
  viewMonth: number;
  selectedDate: Date;
  miniDays: Date[];
  eventsByDate: Map<string, CalendarEvent[]>;
  onDaySelect: (d: Date) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
}

export function CalendarMiniMonth({
  viewYear,
  viewMonth,
  selectedDate,
  miniDays,
  eventsByDate,
  onDaySelect,
  onPrevMonth,
  onNextMonth,
}: CalendarMiniMonthProps) {
  return (
    <div className="border-b border-border px-3 pb-2 pt-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
          {MONTH_NAMES[viewMonth].slice(0, 3)} {viewYear}
        </span>
        <div className="flex gap-0.5">
          <button
            type="button"
            onClick={onPrevMonth}
            className="flex h-[18px] w-[18px] items-center justify-center rounded text-xs text-text-muted transition hover:bg-background-tertiary hover:text-text">
            ‹
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            className="flex h-[18px] w-[18px] items-center justify-center rounded text-xs text-text-muted transition hover:bg-background-tertiary hover:text-text">
            ›
          </button>
        </div>
      </div>
      <div className="grid grid-cols-7 gap-px">
        {DOW_LABELS.map((d, i) => (
          <div
            key={i}
            className="pb-0.5 text-center text-[9px] font-semibold uppercase text-text-muted">
            {d}
          </div>
        ))}
        {miniDays.map((d) => {
          const isOther = !isSameMonth(d, new Date(viewYear, viewMonth, 1));
          const isSel = isSameDay(d, selectedDate);
          const isTodayCell = isToday(d);
          const hasTasks = (eventsByDate.get(toDateKey(d)) ?? []).length > 0;
          let cellClass: string;
          if (isOther) {
            cellClass = 'text-text-muted opacity-35';
          } else if (isTodayCell) {
            cellClass = 'bg-primary font-semibold text-white';
          } else if (isSel) {
            cellClass = 'bg-primary/25 font-semibold text-primary-light';
          } else {
            cellClass = 'text-text-secondary hover:bg-background-tertiary hover:text-text';
          }
          const dotClass = hasTasks
            ? 'after:absolute after:bottom-0.5 after:left-1/2 after:h-[3px] after:w-[3px] after:-translate-x-1/2 after:rounded-full after:bg-primary-light'
            : '';
          const todayDotClass = isTodayCell && hasTasks ? 'after:bg-white/70' : '';
          const baseClass =
            'relative mx-auto flex h-[22px] min-w-[22px] flex-row items-center justify-center gap-0.5 rounded-full text-[10px] transition';
          const btnClass = `${baseClass} ${cellClass} ${dotClass} ${todayDotClass}`;
          return (
            <button
              key={d.toISOString()}
              type="button"
              onClick={() => onDaySelect(d)}
              className={btnClass}>
              {d.getDate() === 1 ? `${format(d, 'MMM')} ${format(d, 'd')}` : format(d, 'd')}
            </button>
          );
        })}
      </div>
    </div>
  );
}
