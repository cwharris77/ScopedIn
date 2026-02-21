import {
  formatTime,
  msToDisplay,
  secondsToDisplay,
  minutesToDisplay,
  getPercentageStatus,
  getElapsedSeconds,
  secondsToHoursMinsSecs,
  hoursMinsSecondsToSeconds,
  hoursMinsToSeconds,
  secondsToHoursMins,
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
