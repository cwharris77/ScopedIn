/**
 * Calendar utilities: date range, layout calculations, helpers.
 */

import { Colors } from '@/constants/colors';
import { TaskPriorityValueName, type TaskPriorityValue } from '@shared/constants';
import type { CalendarEvent } from '@shared/types/calendar';
import { format } from 'date-fns';

const _baseYear = new Date().getFullYear();
export const START_YEAR = _baseYear - 10;
export const END_YEAR = _baseYear + 10;
export const TOTAL_MONTHS = (END_YEAR - START_YEAR + 1) * 12;

export const DOW_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

export function monthIndexToDate(monthIndex: number): Date {
  const year = START_YEAR + Math.floor(monthIndex / 12);
  const month = monthIndex % 12;
  return new Date(year, month, 1);
}

export function dateToMonthIndex(d: Date): number {
  return (d.getFullYear() - START_YEAR) * 12 + d.getMonth();
}

export function toDateKey(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

/** Matches monthSubheading: fontSize 16 (~20 line) + marginBottom 8 */
const SUBHEADING_HEIGHT = 28;
/** Matches weekRow: paddingVertical 10*2 + dayNum 32 + border ~1 */
const WEEK_ROW_HEIGHT = 53;
/** Matches monthSection marginBottom */
const MONTH_SECTION_MARGIN = 24;

export function getWeeksInMonth(year: number, month: number): number {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const startDow = first.getDay();
  const days = last.getDate();
  const cells = startDow + days;
  return Math.ceil(cells / 7);
}

const monthHeightCache: number[] = [];

export function getMonthHeight(monthIndex: number): number {
  if (monthHeightCache[monthIndex] != null) {
    return monthHeightCache[monthIndex];
  }
  const d = monthIndexToDate(monthIndex);
  const weeks = getWeeksInMonth(d.getFullYear(), d.getMonth());
  const h = SUBHEADING_HEIGHT + weeks * WEEK_ROW_HEIGHT + MONTH_SECTION_MARGIN;
  monthHeightCache[monthIndex] = h;
  return h;
}

const offsetCache: number[] = [0];

export function getCumulativeOffset(index: number): number {
  if (index <= 0) return 0;
  while (offsetCache.length <= index) {
    const i = offsetCache.length - 1;
    offsetCache.push(offsetCache[i] + getMonthHeight(i));
  }
  return offsetCache[index];
}

export function getMonthItemLayout(
  _data: ArrayLike<{ monthIndex: number }> | null | undefined,
  index: number
): { length: number; offset: number; index: number } {
  const offset = getCumulativeOffset(index);
  const length = getMonthHeight(index);
  return { length, offset, index };
}

export function priorityName(
  priority: number | null | undefined
): 'low' | 'medium' | 'high' {
  if (priority == null) return 'medium';
  const name = TaskPriorityValueName[priority as TaskPriorityValue];
  return (name ?? 'medium') as 'low' | 'medium' | 'high';
}

export function sourceLabel(origin: CalendarEvent['origin']): string | null {
  if (origin === 'scopedin') return null;
  if (origin === 'google') return 'Google Cal';
  if (origin === 'outlook') return 'Outlook';
  if (origin === 'apple') return 'Apple';
  return null;
}

export const PRIORITY_COLORS = {
  low: Colors.success,
  medium: Colors.warning,
  high: Colors.danger,
} as const;

export const MONTH_DATA = Array.from({ length: TOTAL_MONTHS }, (_, i) => ({
  monthIndex: i,
}));
