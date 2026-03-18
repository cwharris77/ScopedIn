import type { CalendarEventColorMode } from '@shared/services/calendar/service';
import { useCallback, useEffect, useState } from 'react';

export type { CalendarEventColorMode };

export const CALENDAR_COLOR_MODE_STORAGE_KEY = 'scopedin_calendar-color-mode';

export type CalendarColorModeStorage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
};

/**
 * Hook for persisting calendar event color mode preference.
 * Pass platform-specific storage (localStorage wrapper for web, AsyncStorage for mobile).
 */
export function useCalendarColorMode(
  storage: CalendarColorModeStorage
): [CalendarEventColorMode, (mode: CalendarEventColorMode) => void] {
  const [mode, setModeState] = useState<CalendarEventColorMode>('priority');

  /* eslint-disable-next-line no-restricted-syntax -- load from storage on mount; Phase 2: useSyncExternalStore */
  useEffect(() => {
    storage.getItem(CALENDAR_COLOR_MODE_STORAGE_KEY).then((val) => {
      if (val === 'priority' || val === 'project' || val === 'origin') {
        setModeState(val);
      }
    });
  }, [storage]);

  const setMode = useCallback(
    (newMode: CalendarEventColorMode) => {
      setModeState(newMode);
      storage.setItem(CALENDAR_COLOR_MODE_STORAGE_KEY, newMode);
    },
    [storage]
  );

  return [mode, setMode];
}
