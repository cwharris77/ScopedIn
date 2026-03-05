'use client';

import { DAY_NAMES_FULL, MONTH_NAMES } from '@shared/services/calendar/service';
import type { CalendarEventColorMode } from '@shared/hooks/useCalendarColorMode';
import { ChevronDown, ChevronLeft, ChevronRight, Palette } from 'lucide-react';
import { useRef, useState } from 'react';

interface CalendarToolbarProps {
  viewYear: number;
  viewMonth: number;
  selectedDate: Date;
  currentView: 'month' | 'day';
  colorMode: CalendarEventColorMode;
  onColorModeChange?: (mode: CalendarEventColorMode) => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onViewChange: (v: 'month' | 'day') => void;
}

export function CalendarToolbar({
  viewYear,
  viewMonth,
  selectedDate,
  currentView,
  colorMode,
  onColorModeChange,
  onPrev,
  onNext,
  onToday,
  onViewChange,
}: CalendarToolbarProps) {
  const [colorPickerOpen, setColorPickerOpen] = useState(false);
  const colorPickerRef = useRef<HTMLDivElement>(null);

  const toolbarLabel =
    currentView === 'month'
      ? `${MONTH_NAMES[viewMonth]} ${viewYear}`
      : `${DAY_NAMES_FULL[selectedDate.getDay()]}, ${MONTH_NAMES[selectedDate.getMonth()]} ${selectedDate.getDate()}`;

  return (
    <div className="flex flex-shrink-0 items-center gap-1.5 sm:gap-3 border-b border-border bg-background-secondary px-3 sm:px-4 py-2.5">
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={onPrev}
          className="flex h-7 w-7 items-center justify-center rounded-md text-text-secondary transition hover:bg-background-tertiary hover:text-text"
          aria-label="Previous">
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          onClick={onToday}
          className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-text-secondary transition hover:border-primary hover:text-primary-light">
          Today
        </button>
        <button
          type="button"
          onClick={onNext}
          className="flex h-7 w-7 items-center justify-center rounded-md text-text-secondary transition hover:bg-background-tertiary hover:text-text"
          aria-label="Next">
          <ChevronRight size={18} />
        </button>
      </div>
      <span className="min-w-0 flex-1 truncate text-[13px] sm:text-[15px] font-semibold tracking-tight text-text">
        {toolbarLabel}
      </span>
      <div className="flex items-center gap-2">
        {onColorModeChange && (
          <div className="relative" ref={colorPickerRef}>
            <button
              type="button"
              onClick={() => setColorPickerOpen((o) => !o)}
              className="flex items-center gap-1 sm:gap-1.5 rounded-lg border border-border bg-background-tertiary px-2 sm:px-2.5 py-1.5 text-xs font-medium text-text-secondary transition hover:bg-background hover:text-text"
              aria-expanded={colorPickerOpen}
              aria-haspopup="listbox"
              aria-label="Event color mode">
              <Palette size={14} />
              <span className="hidden sm:inline capitalize">{colorMode}</span>
              <ChevronDown size={12} className="text-text-muted" />
            </button>
            {colorPickerOpen && (
              <div
                className="absolute right-0 top-full z-50 mt-1 min-w-[120px] rounded-lg border border-border bg-background-secondary py-1 shadow-lg"
                role="listbox">
                {/* 'origin' color mode reserved for source integrations (e.g. calendar sync) */}
                {(['priority', 'project'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="option"
                    aria-selected={colorMode === m}
                    onClick={() => {
                      onColorModeChange(m);
                      setColorPickerOpen(false);
                    }}
                    className={`w-full px-3 py-1.5 text-left text-xs font-medium capitalize transition ${
                      colorMode === m
                        ? 'bg-primary/20 text-primary-light'
                        : 'text-text-secondary hover:bg-background-tertiary hover:text-text'
                    }`}>
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        <div className="flex rounded-lg border border-border bg-background-tertiary p-0.5">
          {(['month', 'day'] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onViewChange(v)}
              className={`rounded-md px-2.5 sm:px-3 py-1 text-xs font-medium transition ${
                currentView === v
                  ? 'bg-primary text-white'
                  : 'text-text-muted hover:text-text-secondary'
              }`}>
              {v === 'month' ? 'Month' : 'Day'}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
