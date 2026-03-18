import type { CalendarEventColorMode } from '@shared/services/calendar/service';
import { useCallback, useState } from 'react';
import { useMountEffect } from './useMountEffect';

export type { CalendarEventColorMode };

export const CALENDAR_COLOR_MODE_STORAGE_KEY = 'scopedin_calendar-color-mode';

export type CalendarColorModeStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
};

/**
 * Hook for persisting calendar event color mode preference.
 * Pass platform-specific storage (localStorage wrapper for web, AsyncStorage for mobile).
 *
 * NOTE: `storage` must be a stable reference (module-level or memoized). The initial
 * read runs only on mount; if `storage` changes after mount the stored value will not
 * be re-read. Current callers pass module-level adapters so this is safe.
 */
export function useCalendarColorMode(
  storage: CalendarColorModeStorage
): [CalendarEventColorMode, (mode: CalendarEventColorMode) => void] {
  const [mode, setModeState] = useState<CalendarEventColorMode>('priority');

  useMountEffect(() => {
    storage.getItem(CALENDAR_COLOR_MODE_STORAGE_KEY).then((val) => {
      if (val === 'priority' || val === 'project' || val === 'origin') {
        setModeState(val);
      }
    });
  });

  const setMode = useCallback(
    (newMode: CalendarEventColorMode) => {
      setModeState(newMode);
      storage.setItem(CALENDAR_COLOR_MODE_STORAGE_KEY, newMode);
    },
    [storage]
  );

  return [mode, setMode];
}
