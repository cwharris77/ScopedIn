import type { EventOrigin } from '@shared/types/calendar';

/** Month names for display (January, February, ...). */
export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** Full day names for display (Sunday, Monday, ...). */
export const DAY_NAMES_FULL = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

/** Short day names for grid headers (Sun, Mon, ...). */
export const DAY_NAMES_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

/** Single-letter day labels for compact grids (S, M, T, ...). */
export const DOW_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

const _baseYear = new Date().getFullYear();
export const START_YEAR = _baseYear - 10;
export const END_YEAR = _baseYear + 10;
export const TOTAL_MONTHS = (END_YEAR - START_YEAR + 1) * 12;

/** Hex colors for priority styling — matches theme (low/medium/high). */
export const PRIORITY_COLORS_HEX = {
  low: '#10b981',
  medium: '#f59e0b',
  high: '#EF4444',
} as const satisfies Record<string, string>;

/** Default colors by origin — tasks created in ScopedIn vs imported from Google/Outlook. */
export const ORIGIN_COLORS = {
  scopedin: '#087f8c',
  google: '#4285f4',
  outlook: '#0078d4',
  apple: '#555555',
} as const satisfies Record<EventOrigin, string>;

/** Layout constants for mobile FlatList month virtualization. */
export const MONTH_GRID_LAYOUT = {
  /** Matches monthSubheading: fontSize 16 (~20 line) + marginBottom 8 */
  SUBHEADING_HEIGHT: 28,
  /** Matches weekRow: paddingVertical 10*2 + dayNum 32 + border ~1 */
  WEEK_ROW_HEIGHT: 53,
  /** Matches monthSection marginBottom */
  MONTH_SECTION_MARGIN: 24,
} as const;

export const MONTH_DATA = Array.from({ length: TOTAL_MONTHS }, (_, i) => ({
  monthIndex: i,
}));
