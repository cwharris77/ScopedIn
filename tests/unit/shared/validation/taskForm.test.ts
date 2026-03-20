import {
  addTaskFormSchema,
  editTaskFormSchema,
  formStringsToEstimatedMinutes,
  MAX_ESTIMATED_HOURS,
} from '@shared/validation/taskForm';

describe('recurrence validation', () => {
  describe('addTaskFormSchema', () => {
    it('accepts null recurrence_interval', () => {
      const result = addTaskFormSchema.safeParse({
        title: 'Test',
        hoursStr: '0',
        minutesStr: '30',
        recurrence_interval: null,
      });
      expect(result.success).toBe(true);
    });

    it('accepts valid intervals with due date', () => {
      for (const interval of ['daily', 'weekly', 'monthly']) {
        const result = addTaskFormSchema.safeParse({
          title: 'Test',
          hoursStr: '0',
          minutesStr: '30',
          recurrence_interval: interval,
          dueDate: '2026-06-15',
        });
        expect(result.success).toBe(true);
      }
    });

    it('rejects recurrence without due date', () => {
      const result = addTaskFormSchema.safeParse({
        title: 'Test',
        hoursStr: '0',
        minutesStr: '30',
        recurrence_interval: 'daily',
        dueDate: '',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.flatten().fieldErrors.dueDate?.[0]).toBe(
          'Set a due date when using repeats.'
        );
      }
    });

    it('rejects invalid interval', () => {
      const result = addTaskFormSchema.safeParse({
        title: 'Test',
        hoursStr: '0',
        minutesStr: '30',
        recurrence_interval: 'hourly',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('editTaskFormSchema', () => {
    const baseEditPayload = {
      title: 'Edit task',
      hoursStr: '0',
      minutesStr: '30',
      secondsStr: '0',
      actualHoursStr: '0',
      actualMinutesStr: '0',
      actualSecondsStr: '0',
    };

    it('accepts null recurrence_interval', () => {
      const result = editTaskFormSchema.safeParse({
        ...baseEditPayload,
        recurrence_interval: null,
      });
      expect(result.success).toBe(true);
    });

    it('accepts valid intervals with due date', () => {
      for (const interval of ['daily', 'weekly', 'monthly']) {
        const result = editTaskFormSchema.safeParse({
          ...baseEditPayload,
          recurrence_interval: interval,
          dueDate: '2026-06-15',
        });
        expect(result.success).toBe(true);
      }
    });

    it('rejects recurrence without due date', () => {
      const result = editTaskFormSchema.safeParse({
        ...baseEditPayload,
        recurrence_interval: 'weekly',
        dueDate: '',
      });
      expect(result.success).toBe(false);
    });

    it('rejects invalid interval', () => {
      const result = editTaskFormSchema.safeParse({
        ...baseEditPayload,
        recurrence_interval: 'hourly',
      });
      expect(result.success).toBe(false);
    });
  });
});

describe('formStringsToEstimatedMinutes', () => {
  it('uses default minutes when minutesStr is empty', () => {
    expect(formStringsToEstimatedMinutes('0', '', '0', 30)).toBe(30);
    expect(formStringsToEstimatedMinutes('0', '', '0', 0)).toBe(0);
  });

  it('parses valid numbers', () => {
    expect(formStringsToEstimatedMinutes('1', '30', '0', 0)).toBe(90);
    expect(formStringsToEstimatedMinutes('0', '45', '30', 0)).toBe(46); // 45 + round(30/60)
  });

  it('handles invalid strings with defaults', () => {
    expect(formStringsToEstimatedMinutes('x', '30', '', 30)).toBe(30);
  });
});

describe('taskForm validation', () => {
  describe('addTaskFormSchema', () => {
    it('accepts valid form with default minutes', () => {
      const result = addTaskFormSchema.safeParse({
        title: 'My task',
        hoursStr: '0',
        minutesStr: '',
        secondsStr: '0',
      });
      expect(result.success).toBe(true);
    });

    it('rejects empty title', () => {
      const result = addTaskFormSchema.safeParse({
        title: '',
        hoursStr: '0',
        minutesStr: '30',
        secondsStr: '0',
      });
      expect(result.success).toBe(false);
    });

    it('rejects estimated time over max hours', () => {
      const result = addTaskFormSchema.safeParse({
        title: 'Big task',
        hoursStr: String(MAX_ESTIMATED_HOURS + 1),
        minutesStr: '0',
        secondsStr: '0',
      });
      expect(result.success).toBe(false);
    });

    it('accepts exactly max estimated hours', () => {
      const result = addTaskFormSchema.safeParse({
        title: 'Max task',
        hoursStr: String(MAX_ESTIMATED_HOURS),
        minutesStr: '0',
        secondsStr: '0',
      });
      expect(result.success).toBe(true);
    });
  });

  describe('editTaskFormSchema', () => {
    it('accepts valid edit form', () => {
      const result = editTaskFormSchema.safeParse({
        title: 'Edit task',
        hoursStr: '1',
        minutesStr: '0',
        secondsStr: '0',
        actualHoursStr: '1',
        actualMinutesStr: '5',
        actualSecondsStr: '0',
      });
      expect(result.success).toBe(true);
    });

    it('rejects empty title', () => {
      const result = editTaskFormSchema.safeParse({
        title: '',
        hoursStr: '0',
        minutesStr: '0',
        secondsStr: '0',
        actualHoursStr: '0',
        actualMinutesStr: '0',
        actualSecondsStr: '0',
      });
      expect(result.success).toBe(false);
    });
  });
});
