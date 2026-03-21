import { describe, it, expect } from 'vitest';
import { calculateNextDueDate, calculateNextDueDateFromPattern } from '@shared/utils/recurrence';

describe('calculateNextDueDate', () => {
  it('daily: advances by 1 day', () => {
    expect(calculateNextDueDate('2026-03-15', 'daily')).toBe('2026-03-16');
  });

  it('weekly: advances by 7 days', () => {
    expect(calculateNextDueDate('2026-03-15', 'weekly')).toBe('2026-03-22');
  });

  it('monthly: normal case advances same day next month', () => {
    expect(calculateNextDueDate('2026-01-15', 'monthly')).toBe('2026-02-15');
  });

  it('monthly overflow: Jan 31 → Feb 28', () => {
    expect(calculateNextDueDate('2026-01-31', 'monthly')).toBe('2026-02-28');
  });

  it('monthly overflow: Mar 31 → Apr 30', () => {
    expect(calculateNextDueDate('2026-03-31', 'monthly')).toBe('2026-04-30');
  });

  it('monthly overflow: Jan 31 → Feb 29 in a leap year', () => {
    expect(calculateNextDueDate('2024-01-31', 'monthly')).toBe('2024-02-29');
  });

  it('strips T suffix from input', () => {
    expect(calculateNextDueDate('2026-03-15T', 'daily')).toBe('2026-03-16');
  });

  it('output is always YYYY-MM-DD format', () => {
    const result = calculateNextDueDate('2026-01-05', 'daily');
    expect(result).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(result).toBe('2026-01-06');
  });
});

describe('calculateNextDueDateFromPattern', () => {
  describe('every_n_days', () => {
    it('n=1: advances by 1 day', () => {
      expect(
        calculateNextDueDateFromPattern('2026-03-15', { type: 'every_n_days', n: 1 }),
      ).toBe('2026-03-16');
    });

    it('n=3: advances by 3 days', () => {
      expect(
        calculateNextDueDateFromPattern('2026-03-15', { type: 'every_n_days', n: 3 }),
      ).toBe('2026-03-18');
    });

    it('n=14: advances by 14 days', () => {
      expect(
        calculateNextDueDateFromPattern('2026-03-15', { type: 'every_n_days', n: 14 }),
      ).toBe('2026-03-29');
    });
  });

  describe('weekdays', () => {
    // 2026-03-16 is a Monday (ISO 1)
    // 2026-03-17 is a Tuesday (ISO 2)
    // 2026-03-18 is a Wednesday (ISO 3)
    // 2026-03-19 is a Thursday (ISO 4)
    // 2026-03-20 is a Friday (ISO 5)
    // 2026-03-23 is the next Monday

    it('Mon-Fri from a Monday → Tuesday', () => {
      expect(
        calculateNextDueDateFromPattern('2026-03-16', { type: 'weekdays', days: [1, 2, 3, 4, 5] }),
      ).toBe('2026-03-17');
    });

    it('Mon-Fri from a Friday → next Monday', () => {
      expect(
        calculateNextDueDateFromPattern('2026-03-20', { type: 'weekdays', days: [1, 2, 3, 4, 5] }),
      ).toBe('2026-03-23');
    });

    it('Monday only from a Monday → next Monday (7 days later)', () => {
      expect(
        calculateNextDueDateFromPattern('2026-03-16', { type: 'weekdays', days: [1] }),
      ).toBe('2026-03-23');
    });

    it('Mon/Wed/Fri from a Monday → Wednesday', () => {
      expect(
        calculateNextDueDateFromPattern('2026-03-16', { type: 'weekdays', days: [1, 3, 5] }),
      ).toBe('2026-03-18');
    });

    it('Mon/Wed/Fri from a Wednesday → Friday', () => {
      expect(
        calculateNextDueDateFromPattern('2026-03-18', { type: 'weekdays', days: [1, 3, 5] }),
      ).toBe('2026-03-20');
    });

    it('Mon/Wed/Fri from a Friday → next Monday', () => {
      expect(
        calculateNextDueDateFromPattern('2026-03-20', { type: 'weekdays', days: [1, 3, 5] }),
      ).toBe('2026-03-23');
    });
  });
});
