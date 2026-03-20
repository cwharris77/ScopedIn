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

// ---------------------------------------------------------------------------
// Advanced recurrence patterns (Pro)
// ---------------------------------------------------------------------------

export const recurrencePatternSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('every_n_days'),
    /** Must be ≥ 2 (1 day = use 'daily' interval) */
    n: z.number().int().min(2).max(365),
  }),
  z.object({
    type: z.literal('weekdays'),
    /** ISO weekday numbers 1=Mon … 5=Fri (Mon–Fri only) */
    days: z.array(z.number().int().min(1).max(5)).min(1).max(5),
  }),
]);

export type RecurrencePattern = z.infer<typeof recurrencePatternSchema>;

/** Parse a raw DB jsonb value into a RecurrencePattern (or null). */
export function parseRecurrencePattern(value: unknown): RecurrencePattern | null {
  if (value == null) return null;
  const result = recurrencePatternSchema.safeParse(value);
  return result.success ? result.data : null;
}

const DAY_LABELS: Record<number, string> = {
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
};

/** Human-readable label for a RecurrencePattern. */
export function formatRecurrencePattern(pattern: RecurrencePattern): string {
  if (pattern.type === 'every_n_days') return `Every ${pattern.n} days`;
  if (pattern.type === 'weekdays') {
    const sorted = [...pattern.days].sort((a, b) => a - b);
    if (
      sorted.length === 5 &&
      sorted.every((d, i) => d === i + 1)
    ) {
      return 'Weekdays (Mon–Fri)';
    }
    return sorted.map((d) => DAY_LABELS[d]).join(', ');
  }
  return 'Custom';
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

/** Cross-field rule: repeats require a due date (used only by form schemas below). */
function issueIfRepeatingWithoutDueDate(
  data: {
    recurrence_interval?: RecurrenceInterval | null;
    recurrence_pattern?: RecurrencePattern | null;
    dueDate?: string | undefined;
  },
  ctx: z.RefinementCtx
) {
  const repeating = data.recurrence_interval != null || data.recurrence_pattern != null;
  if (!repeating) return;
  const d = data.dueDate;
  if (typeof d !== 'string' || d.trim() === '') {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Set a due date when using repeats.',
      path: ['dueDate'],
    });
  }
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
    recurrence_pattern: recurrencePatternSchema.nullable().optional(),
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
  )
  .superRefine(issueIfRepeatingWithoutDueDate);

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
    recurrence_pattern: recurrencePatternSchema.nullable().optional(),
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
  )
  .superRefine(issueIfRepeatingWithoutDueDate);

export type AddTaskFormValues = z.infer<typeof addTaskFormSchema>;
export type EditTaskFormValues = z.infer<typeof editTaskFormSchema>;
