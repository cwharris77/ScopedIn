import { vi, beforeEach, afterEach } from 'vitest';
import {
  formatTime,
  msToDisplay,
  secondsToDisplay,
  minutesToDisplay,
  getPercentageStatus,
  getElapsedSeconds,
  getElapsedSecondsWithNow,
  secondsToHoursMinsSecs,
  hoursMinsSecondsToSeconds,
  hoursMinsToSeconds,
  secondsToHoursMins,
  getTimeEfficiencyStatus,
  formatDueUrgency,
  getCompletionQualityLabel,
  formatSessionForDisplay,
  getTimeToCompletionStory,
  formatLocalCalendarYyyyMmDd,
} from '@shared/utils/time';

describe('formatTime', () => {
  it('formats 0ms as "0s"', () => {
    expect(formatTime(0)).toBe('0s');
  });

  it('formats seconds only', () => {
    expect(formatTime(45000)).toBe('45s');
  });

  it('formats minutes and seconds', () => {
    expect(formatTime(125000)).toBe('2m 5s');
  });

  it('formats hours, minutes, and seconds', () => {
    expect(formatTime(3661000)).toBe('1h 1m 1s');
  });

  it('omits zero minutes when only hours and seconds', () => {
    expect(formatTime(3601000)).toBe('1h 1s');
  });
});

describe('msToDisplay', () => {
  it('formats 0 as 00:00:00', () => {
    expect(msToDisplay(0)).toBe('00:00:00');
  });

  it('formats seconds and minutes', () => {
    expect(msToDisplay(61000)).toBe('00:01:01');
  });

  it('formats hours, minutes, and seconds', () => {
    expect(msToDisplay(3661000)).toBe('01:01:01');
  });

  it('pads single digits', () => {
    expect(msToDisplay(5000)).toBe('00:00:05');
  });
});

describe('secondsToDisplay', () => {
  it('shows seconds only when under 60', () => {
    expect(secondsToDisplay(45)).toBe('45s');
  });

  it('shows minutes and seconds when >= 60', () => {
    expect(secondsToDisplay(125)).toBe('2m 5s');
  });

  it('shows hours when >= 3600', () => {
    expect(secondsToDisplay(3661)).toBe('1h 1m 1s');
  });

  it('handles zero', () => {
    expect(secondsToDisplay(0)).toBe('0s');
  });
});

describe('minutesToDisplay', () => {
  it('shows minutes only when under 60', () => {
    expect(minutesToDisplay(45)).toBe('45m');
  });

  it('shows hours and minutes when >= 60', () => {
    expect(minutesToDisplay(90)).toBe('1h 30m');
  });

  it('handles exact hours', () => {
    expect(minutesToDisplay(120)).toBe('2h 0m');
  });

  it('handles zero', () => {
    expect(minutesToDisplay(0)).toBe('0m');
  });
});

describe('getPercentageStatus', () => {
  it('returns success when actual <= expected', () => {
    expect(getPercentageStatus(5000, 10000)).toBe('success');
  });

  it('returns success when actual equals expected', () => {
    expect(getPercentageStatus(10000, 10000)).toBe('success');
  });

  it('returns warning when actual is up to 125% of expected', () => {
    expect(getPercentageStatus(12500, 10000)).toBe('warning');
  });

  it('returns danger when actual exceeds 125% of expected', () => {
    expect(getPercentageStatus(12600, 10000)).toBe('danger');
  });

  it('returns success when expected is 0', () => {
    expect(getPercentageStatus(5000, 0)).toBe('success');
  });
});

describe('getElapsedSeconds', () => {
  it('returns actual_seconds when present and not running', () => {
    expect(
      getElapsedSeconds({ actual_seconds: 300, started_at: null, status: 'completed' })
    ).toBe(300);
  });

  it('returns 0 when actual_seconds is null and not running', () => {
    expect(
      getElapsedSeconds({ actual_seconds: null, started_at: null, status: 'completed' })
    ).toBe(0);
  });

  it('adds live delta when running with started_at', () => {
    const startedAt = new Date(Date.now() - 60 * 1000).toISOString();
    const result = getElapsedSeconds({
      actual_seconds: 0,
      started_at: startedAt,
      status: 'running',
    });
    expect(result).toBeGreaterThanOrEqual(59);
  });
});

describe('secondsToHoursMinsSecs', () => {
  it('converts 0', () => {
    expect(secondsToHoursMinsSecs(0)).toEqual({ hours: 0, minutes: 0, seconds: 0 });
  });

  it('converts 3661 to 1h 1m 1s', () => {
    expect(secondsToHoursMinsSecs(3661)).toEqual({ hours: 1, minutes: 1, seconds: 1 });
  });
});

describe('hoursMinsSecondsToSeconds', () => {
  it('converts 1h 1m 1s to 3661', () => {
    expect(hoursMinsSecondsToSeconds(1, 1, 1)).toBe(3661);
  });
});

describe('hoursMinsToSeconds', () => {
  it('converts 1h 30m to 5400', () => {
    expect(hoursMinsToSeconds(1, 30)).toBe(5400);
  });
});

describe('secondsToHoursMins', () => {
  it('converts seconds to hours and minutes', () => {
    expect(secondsToHoursMins(3661)).toEqual({ hours: 1, minutes: 1 });
  });
});

describe('getElapsedSecondsWithNow', () => {
  it('uses provided timestamp for calculation', () => {
    const nowMs = Date.parse('2024-01-15T12:00:00Z');
    const startedAt = new Date(nowMs - 5000).toISOString(); // 5 seconds before nowMs
    const result = getElapsedSecondsWithNow(
      { actual_seconds: 20, started_at: startedAt, status: 'running' },
      nowMs
    );
    expect(result).toBe(25);
  });

  it('returns actual_seconds when not running even with started_at', () => {
    const nowMs = Date.now();
    const result = getElapsedSecondsWithNow(
      {
        actual_seconds: 100,
        started_at: new Date(nowMs - 10000).toISOString(),
        status: 'paused',
      },
      nowMs
    );
    expect(result).toBe(100);
  });

  it('handles negative delta by clamping to 0', () => {
    const nowMs = Date.parse('2024-01-15T12:00:00Z');
    const futureStart = new Date(nowMs + 5000).toISOString(); // 5 seconds in future
    const result = getElapsedSecondsWithNow(
      { actual_seconds: 50, started_at: futureStart, status: 'running' },
      nowMs
    );
    expect(result).toBe(50); // base only, delta clamped to 0
  });
});

describe('getTimeEfficiencyStatus', () => {
  it('returns success status when under estimate', () => {
    const result = getTimeEfficiencyStatus(900, 30); // 15 min vs 30 min estimate
    expect(result.status).toBe('success');
    expect(result.ratio).toBe(0.5);
    expect(result.fillRatio).toBe(0.5);
  });

  it('returns warning status when slightly over estimate', () => {
    const result = getTimeEfficiencyStatus(2100, 30); // 35 min vs 30 min estimate
    expect(result.status).toBe('warning');
    expect(result.ratio).toBeCloseTo(1.167, 2);
  });

  it('returns danger status when well over estimate', () => {
    const result = getTimeEfficiencyStatus(3000, 30); // 50 min vs 30 min estimate
    expect(result.status).toBe('danger');
    expect(result.ratio).toBeCloseTo(1.667, 2);
  });

  it('clamps fillRatio to 1.5 max', () => {
    const result = getTimeEfficiencyStatus(5400, 30); // 90 min vs 30 min estimate (3×)
    expect(result.ratio).toBe(3);
    expect(result.fillRatio).toBe(1.5);
  });

  it('returns success with 0 ratio when estimate is 0 or negative', () => {
    expect(getTimeEfficiencyStatus(1000, 0)).toEqual({
      status: 'success',
      ratio: 0,
      fillRatio: 0,
    });
    expect(getTimeEfficiencyStatus(1000, -5)).toEqual({
      status: 'success',
      ratio: 0,
      fillRatio: 0,
    });
  });

  it('returns success when exactly at estimate', () => {
    const result = getTimeEfficiencyStatus(1800, 30); // 30 min vs 30 min
    expect(result.status).toBe('success');
    expect(result.ratio).toBe(1);
  });
});

describe('formatDueUrgency', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-01-15T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns "—" and none status when no due date', () => {
    expect(formatDueUrgency(null)).toEqual({ text: '—', status: 'none' });
    expect(formatDueUrgency(undefined)).toEqual({ text: '—', status: 'none' });
  });

  it('returns "Due today" for due date within 24 hours', () => {
    const dueDate = new Date('2024-01-15T20:00:00Z').toISOString(); // 8 hours from now
    expect(formatDueUrgency(dueDate)).toEqual({ text: 'Due today', status: 'today' });
  });

  it('returns "Due tomorrow" for due date 24-48 hours away', () => {
    const dueDate = new Date('2024-01-16T15:00:00Z').toISOString(); // ~27 hours from now
    expect(formatDueUrgency(dueDate)).toEqual({ text: 'Due tomorrow', status: 'soon' });
  });

  it('returns "Due in X days" for due dates 3-7 days away', () => {
    // Use a due date that yields 3 days after setHours(23,59,59) in both UTC and PST
    const dueDate = new Date('2024-01-17T18:00:00Z').toISOString();
    expect(formatDueUrgency(dueDate)).toEqual({ text: 'Due in 3 days', status: 'future' });
  });

  it('returns formatted date for due dates >7 days away', () => {
    const dueDate = new Date('2024-01-25T12:00:00Z').toISOString(); // 10 days from now
    const result = formatDueUrgency(dueDate);
    expect(result.status).toBe('future');
    expect(result.text).toMatch(/Jan 25/);
  });

  it('returns overdue status for past due dates', () => {
    const dueDate = new Date('2024-01-10T12:00:00Z').toISOString(); // 5 days ago
    expect(formatDueUrgency(dueDate)).toEqual({ text: '5 days overdue', status: 'overdue' });
  });

  it('returns "1 day overdue" for singular', () => {
    const dueDate = new Date('2024-01-14T10:00:00Z').toISOString(); // yesterday
    expect(formatDueUrgency(dueDate)).toEqual({ text: '1 day overdue', status: 'overdue' });
  });

  it('shows "Completed on time" when completed before due', () => {
    const dueDate = new Date('2024-01-20T12:00:00Z').toISOString();
    const completedAt = new Date('2024-01-18T12:00:00Z').toISOString();
    expect(formatDueUrgency(dueDate, completedAt)).toEqual({
      text: 'Completed on time',
      status: 'today',
    });
  });

  it('shows "Completed X days late" when completed after due', () => {
    const dueDate = new Date('2024-01-10T12:00:00Z').toISOString();
    const completedAt = new Date('2024-01-13T12:00:00Z').toISOString();
    expect(formatDueUrgency(dueDate, completedAt)).toEqual({
      text: 'Completed 3 days late',
      status: 'overdue',
    });
  });

  it('shows "Completed 1 day late" for singular', () => {
    const dueDate = new Date('2024-01-10T12:00:00Z').toISOString();
    const completedAt = new Date('2024-01-11T12:00:00Z').toISOString();
    expect(formatDueUrgency(dueDate, completedAt)).toEqual({
      text: 'Completed 1 day late',
      status: 'overdue',
    });
  });
});

describe('getCompletionQualityLabel', () => {
  it('returns "No estimate set" when estimate is null or 0', () => {
    expect(getCompletionQualityLabel(100, null)).toBe('No estimate set');
    expect(getCompletionQualityLabel(100, undefined)).toBe('No estimate set');
    expect(getCompletionQualityLabel(100, 0)).toBe('No estimate set');
  });

  it('returns "Completed instantly" when actual is 0', () => {
    expect(getCompletionQualityLabel(0, 30)).toBe('Completed instantly');
  });

  it('returns "Finished X under estimate" when ratio <= 0.5', () => {
    const result = getCompletionQualityLabel(600, 30); // 10 min vs 30 min
    expect(result).toContain('under estimate');
    expect(result).toContain('20m');
  });

  it('returns "Finished X ahead of estimate" when 0.5 < ratio <= 0.9', () => {
    const result = getCompletionQualityLabel(1500, 30); // 25 min vs 30 min
    expect(result).toContain('ahead of estimate');
    expect(result).toContain('5m');
  });

  it('returns "Finished right on estimate" when 0.9 < ratio <= 1.1', () => {
    expect(getCompletionQualityLabel(1800, 30)).toBe('Finished right on estimate'); // exactly 30 min
    expect(getCompletionQualityLabel(1850, 30)).toBe('Finished right on estimate'); // ~31 min
  });

  it('returns "Ran X over estimate" when 1.1 < ratio <= 2', () => {
    const result = getCompletionQualityLabel(2400, 30); // 40 min vs 30 min
    expect(result).toContain('over estimate');
    expect(result).toContain('10m');
  });

  it('returns "Ran X× over estimate" when ratio > 2', () => {
    const result = getCompletionQualityLabel(9000, 30); // 150 min vs 30 min (5×)
    expect(result).toContain('4.0×'); // ratio - 1 = 4
    expect(result).toContain('over estimate');
  });
});

describe('formatSessionForDisplay', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-01-15T14:30:00Z')); // 2:30 PM
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('formats open session with current time', () => {
    const startedAt = new Date('2024-01-15T14:00:00Z').toISOString(); // 30 min ago
    const result = formatSessionForDisplay(startedAt, null);
    expect(result.duration).toBe('30m');
    expect(result.label).toContain('Today');
  });

  it('formats closed session with provided end time', () => {
    const startedAt = new Date('2024-01-15T14:00:00Z').toISOString();
    const endedAt = new Date('2024-01-15T14:45:00Z').toISOString();
    const result = formatSessionForDisplay(startedAt, endedAt);
    expect(result.duration).toBe('45m');
    expect(result.label).toContain('Today');
  });

  it('labels today sessions with "Today at"', () => {
    const startedAt = new Date('2024-01-15T10:00:00Z').toISOString();
    const endedAt = new Date('2024-01-15T11:00:00Z').toISOString();
    const result = formatSessionForDisplay(startedAt, endedAt);
    expect(result.label).toMatch(/Today at/);
  });

  it('labels yesterday sessions with "Yesterday at"', () => {
    const startedAt = new Date('2024-01-14T10:00:00Z').toISOString();
    const endedAt = new Date('2024-01-14T11:00:00Z').toISOString();
    const result = formatSessionForDisplay(startedAt, endedAt);
    expect(result.label).toMatch(/Yesterday at/);
  });

  it('formats older sessions with date', () => {
    const startedAt = new Date('2024-01-10T10:00:00Z').toISOString();
    const endedAt = new Date('2024-01-10T11:00:00Z').toISOString();
    const result = formatSessionForDisplay(startedAt, endedAt);
    expect(result.label).toMatch(/Jan 10/);
    expect(result.duration).toBe('1h');
  });

  it('uses custom nowMs parameter', () => {
    const startedAt = new Date('2024-01-15T14:00:00Z').toISOString();
    const customNow = Date.parse('2024-01-15T15:00:00Z');
    const result = formatSessionForDisplay(startedAt, null, customNow);
    expect(result.duration).toBe('1h');
  });

  it('handles 0-second duration', () => {
    const startedAt = new Date('2024-01-15T14:30:00Z').toISOString();
    const endedAt = new Date('2024-01-15T14:30:00Z').toISOString();
    const result = formatSessionForDisplay(startedAt, endedAt);
    expect(result.duration).toBe('0s');
  });
});

describe('getTimeToCompletionStory', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-01-15T14:30:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('returns null when no started_at', () => {
    expect(getTimeToCompletionStory(100, 30, null)).toBeNull();
    expect(getTimeToCompletionStory(100, 30, undefined)).toBeNull();
  });

  it('returns simple story when no estimate', () => {
    const startedAt = new Date('2024-01-15T14:00:00Z').toISOString(); // 30 min ago
    expect(getTimeToCompletionStory(1800, null, startedAt)).toBe('Started 30m ago');
    expect(getTimeToCompletionStory(1800, 0, startedAt)).toBe('Started 30m ago');
  });

  it('includes percentage when estimate is provided', () => {
    const startedAt = new Date('2024-01-15T14:00:00Z').toISOString(); // 30 min ago
    const result = getTimeToCompletionStory(1800, 60, startedAt); // 30 min of 60 min estimate
    expect(result).toContain('Started 30m ago');
    expect(result).toContain('50% of estimate used');
  });

  it('handles over 100% usage', () => {
    const startedAt = new Date('2024-01-15T13:30:00Z').toISOString(); // 1 hour ago
    const result = getTimeToCompletionStory(3600, 30, startedAt); // 60 min of 30 min estimate
    expect(result).toContain('Started 1h ago');
    expect(result).toContain('200% of estimate used');
  });

  it('formats short durations in seconds', () => {
    const startedAt = new Date('2024-01-15T14:29:45Z').toISOString(); // 15 seconds ago
    const result = getTimeToCompletionStory(15, 30, startedAt);
    expect(result).toContain('Started 15s ago');
  });
});

describe('formatLocalCalendarYyyyMmDd', () => {
  it('formats a fixed local calendar date', () => {
    expect(formatLocalCalendarYyyyMmDd(new Date(2026, 2, 5))).toBe('2026-03-05');
  });
});

describe('edge cases and regressions', () => {
  it('handles very large time values without overflow', () => {
    const largeSeconds = 999999;
    const result = secondsToDisplay(largeSeconds);
    expect(result).toBeTruthy();
    expect(result).toContain('h');
  });

  it('handles fractional values consistently', () => {
    expect(secondsToDisplay(59.9)).toBe('59s');
    expect(secondsToHoursMinsSecs(59.9)).toEqual({ hours: 0, minutes: 0, seconds: 59 });
  });

  it('handles negative input by clamping', () => {
    expect(secondsToDisplay(-100)).toBe('0s');
    expect(secondsToHoursMinsSecs(-100)).toEqual({ hours: 0, minutes: 0, seconds: 0 });
  });

  it('getTimeEfficiencyStatus handles very small estimates', () => {
    const result = getTimeEfficiencyStatus(60, 0.5); // 1 min vs 30 sec estimate
    expect(result.ratio).toBe(2);
    expect(result.status).toBe('danger');
  });
});