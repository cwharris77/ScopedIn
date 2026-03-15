import type { RecurrenceInterval } from '@shared/validation/taskForm';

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
  const d = new Date(Date.UTC(y, m - 1, day));

  if (interval === 'daily') {
    d.setUTCDate(d.getUTCDate() + 1);
  } else if (interval === 'weekly') {
    d.setUTCDate(d.getUTCDate() + 7);
  } else if (interval === 'monthly') {
    const origDay = d.getUTCDate();
    d.setUTCMonth(d.getUTCMonth() + 1);
    const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(origDay, lastDay));
  }

  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}
