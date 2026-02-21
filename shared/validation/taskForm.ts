import { z } from 'zod';

export const MAX_ESTIMATED_HOURS = 10;

/** Parse string to number, treating empty as fallback */
function toNum(s: string, defaultVal: number) {
  const n = parseInt(s, 10);
  return isNaN(n) ? defaultVal : n;
}

/** Schema for add-task form. Uses 30 as default minutes when empty. */
export const addTaskFormSchema = z
  .object({
    title: z.string().min(1, 'Please enter a task title'),
    description: z.string().optional(),
    hoursStr: z.string(),
    minutesStr: z.string(),
    secondsStr: z.string().optional(),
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
    }
  );

export type AddTaskFormValues = z.infer<typeof addTaskFormSchema>;
export type EditTaskFormValues = z.infer<typeof editTaskFormSchema>;
