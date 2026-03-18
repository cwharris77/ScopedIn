import { z } from 'zod';

export const MAX_ESTIMATED_HOURS = 10;

export const RECURRENCE_INTERVALS = ['daily', 'weekly', 'monthly'] as const;
export type RecurrenceInterval = (typeof RECURRENCE_INTERVALS)[number];

/** Validates and parses recurrence_interval from DB/API; returns null for invalid values. */
export function parseRecurrenceInterval(
  value: unknown
): RecurrenceInterval | null {
  if (value == null || typeof value !== 'string') return null;
  return RECURRENCE_INTERVALS.includes(value as RecurrenceInterval)
    ? (value as RecurrenceInterval)
    : null;
}

/** Parse string to number, treating empty as fallback */
function toNum(s: string, defaultVal: number) {
  const n = parseInt(s, 10);
  return isNaN(n) ? defaultVal : n;
}

/**
 * Parse form strings to total estimated minutes.
 * Empty minutesStr uses defaultMins (30 for add-task, 0 for edit).
 */
export function formStringsToEstimatedMinutes(
  hoursStr: string,
  minutesStr: string,
  secondsStr = '0',
  defaultMins = 30
): number {
  const h = parseInt(hoursStr, 10) || 0;
  const m = parseInt(minutesStr, 10);
  const mins = isNaN(m) ? defaultMins : m;
  const s = parseInt(secondsStr, 10) || 0;
  return h * 60 + mins + Math.round(s / 60);
}

/** Schema for add-task form. Uses 30 as default minutes when empty. */
export const addTaskFormSchema = z
  .object({
    title: z.string().min(1, 'Please enter a task title'),
    description: z.string().optional(),
    hoursStr: z.string(),
    minutesStr: z.string(),
    secondsStr: z.string().optional(),
    recurrence_interval: z.enum(RECURRENCE_INTERVALS).nullable().optional(),
    priority: z.number().int().optional(),
    projectId: z.string().nullable().optional(),
    dueDate: z.string().optional(),
    selectedTagIds: z.array(z.string()).optional(),
  })
  .refine(
    (data) => {
      const h = toNum(data.hoursStr, 0);
      const m = toNum(data.minutesStr, 30);
      const s = toNum(data.secondsStr ?? '0', 0);
      return h + m / 60 + s / 3600 <= MAX_ESTIMATED_HOURS;
    },
    {
      message: `${MAX_ESTIMATED_HOURS} is the max value. Consider breaking this into smaller tasks.`,
      path: ['hoursStr'],
    }
  );

/** Schema for edit-task form (estimated + elapsed). */
export const editTaskFormSchema = z
  .object({
    title: z.string().min(1, 'Please enter a task title'),
    description: z.string().optional(),
    hoursStr: z.string(),
    minutesStr: z.string(),
    secondsStr: z.string().optional(),
    actualHoursStr: z.string(),
    actualMinutesStr: z.string(),
    actualSecondsStr: z.string().optional(),
    recurrence_interval: z.enum(RECURRENCE_INTERVALS).nullable().optional(),
    priority: z.number().int().optional(),
    projectId: z.string().nullable().optional(),
    dueDate: z.string().optional(),
    selectedTagIds: z.array(z.string()).optional(),
  })
  .refine(
    (data) => {
      const h = toNum(data.hoursStr, 0);
      const m = toNum(data.minutesStr, 0);
      const s = toNum(data.secondsStr ?? '0', 0);
      return h + m / 60 + s / 3600 <= MAX_ESTIMATED_HOURS;
    },
    {
      message: `${MAX_ESTIMATED_HOURS} is the max value. Consider breaking this into smaller tasks.`,
      path: ['hoursStr'],
    }
  );

export type AddTaskFormValues = z.infer<typeof addTaskFormSchema>;
export type EditTaskFormValues = z.infer<typeof editTaskFormSchema>;
