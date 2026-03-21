import type { RecurrenceInterval, RecurrencePattern } from '@shared/validation/taskForm';

/**
 * Compute the next due date for a recurring task.
 *
 * @param currentDueDate - Current due date as YYYY-MM-DD (may contain a T suffix which is stripped)
 * @param interval - Recurrence interval: 'daily', 'weekly', or 'monthly'
 * @returns Next due date as YYYY-MM-DD string
 */
export function calculateNextDueDate(
  currentDueDate: string,
  interval: RecurrenceInterval
): string {
  const [y, m, day] = currentDueDate.split('T')[0].split('-').map(Number);
  let d = new Date(Date.UTC(y, m - 1, day));

  if (interval === 'daily') {
    d.setUTCDate(d.getUTCDate() + 1);
  } else if (interval === 'weekly') {
    d.setUTCDate(d.getUTCDate() + 7);
  } else if (interval === 'monthly') {
    const origDay = d.getUTCDate();
    const targetMonth = d.getUTCMonth() + 1;
    const targetYear = targetMonth > 11 ? d.getUTCFullYear() + 1 : d.getUTCFullYear();
    const normalizedMonth = targetMonth > 11 ? 0 : targetMonth;
    const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
    d = new Date(Date.UTC(targetYear, normalizedMonth, Math.min(origDay, lastDay)));
  }

  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

function toYmd(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Compute the next due date for an advanced recurrence pattern.
 * pattern.days uses ISO weekday numbers 1=Mon … 5=Fri (weekdays only; 6/7 not allowed by schema).
 *
 * @param currentDueDate - Current due date as YYYY-MM-DD (T suffix stripped)
 * @param pattern - Advanced recurrence pattern
 */
export function calculateNextDueDateFromPattern(
  currentDueDate: string,
  pattern: RecurrencePattern
): string {
  const [y, m, day] = currentDueDate.split('T')[0].split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, day));

  if (pattern.type === 'every_n_days') {
    const next = new Date(start);
    next.setUTCDate(next.getUTCDate() + pattern.n);
    return toYmd(next);
  }

  if (pattern.type === 'weekdays') {
    const allowed = new Set(pattern.days);
    const next = new Date(start);
    // Advance at least 1 day, then keep going until we land on an allowed day
    next.setUTCDate(next.getUTCDate() + 1);
    // getUTCDay(): 0=Sun,1=Mon,...,6=Sat → convert to ISO 1=Mon…7=Sun
    const toIso = (d: Date) => d.getUTCDay() === 0 ? 7 : d.getUTCDay();
    for (let i = 0; i < 7; i++) {
      if (allowed.has(toIso(next))) return toYmd(next);
      next.setUTCDate(next.getUTCDate() + 1);
    }
    return toYmd(next); // fallback (shouldn't happen with valid days)
  }

  // Unreachable with current pattern types, but keeps TS happy
  return currentDueDate;
}
