import { describe, expect, it } from 'vitest';
import { FOCUS_PRESETS } from '@shared/constants/focusTimer';
import {
  computePhaseEndMs,
  formatFocusCountdown,
  getBreakDurationMsAfterWork,
  getFocusRemainingMs,
  getWorkDurationMs,
} from '@shared/utils/focusTimer';

describe('computePhaseEndMs', () => {
  it('adds duration to start', () => {
    expect(computePhaseEndMs(1000, 25 * 60_000)).toBe(1000 + 25 * 60_000);
  });
});

describe('getWorkDurationMs', () => {
  it('converts minutes to ms', () => {
    expect(getWorkDurationMs(FOCUS_PRESETS.pomodoro)).toBe(25 * 60_000);
  });
});

describe('getBreakDurationMsAfterWork', () => {
  const preset = FOCUS_PRESETS.pomodoro;

  it('uses short break after first work block', () => {
    expect(getBreakDurationMsAfterWork(1, preset)).toBe(5 * 60_000);
  });

  it('uses short break after second and third work blocks', () => {
    expect(getBreakDurationMsAfterWork(2, preset)).toBe(5 * 60_000);
    expect(getBreakDurationMsAfterWork(3, preset)).toBe(5 * 60_000);
  });

  it('uses long break after fourth work block (sessionsBeforeLongBreak)', () => {
    expect(getBreakDurationMsAfterWork(4, preset)).toBe(15 * 60_000);
  });

  it('uses short break after fifth work block', () => {
    expect(getBreakDurationMsAfterWork(5, preset)).toBe(5 * 60_000);
  });

  it('uses long break again after eighth work block', () => {
    expect(getBreakDurationMsAfterWork(8, preset)).toBe(15 * 60_000);
  });

  it('treats non-positive completed count as short break', () => {
    expect(getBreakDurationMsAfterWork(0, preset)).toBe(5 * 60_000);
  });
});

describe('formatFocusCountdown', () => {
  it('formats mm:ss with leading zeros', () => {
    expect(formatFocusCountdown(125_000)).toBe('02:05');
  });

  it('clamps negative to zero', () => {
    expect(formatFocusCountdown(-1000)).toBe('00:00');
  });

  it('ceil partial seconds', () => {
    expect(formatFocusCountdown(100)).toBe('00:01');
  });
});

describe('getFocusRemainingMs', () => {
  it('returns remainingMs when phase is paused and paused context exists', () => {
    expect(getFocusRemainingMs('paused', null, { basePhase: 'work', remainingMs: 45_000 }, 1000)).toBe(45_000);
  });

  it('clamps to 0 when paused remainingMs is negative', () => {
    expect(getFocusRemainingMs('paused', null, { basePhase: 'work', remainingMs: -500 }, 1000)).toBe(0);
  });

  it('returns phaseEndsAt - now when phase is work', () => {
    expect(getFocusRemainingMs('work', 6000, null, 1000)).toBe(5000);
  });

  it('returns phaseEndsAt - now when phase is break', () => {
    expect(getFocusRemainingMs('break', 4500, null, 1000)).toBe(3500);
  });

  it('clamps to 0 when now > phaseEndsAt', () => {
    expect(getFocusRemainingMs('work', 500, null, 1000)).toBe(0);
  });

  it('returns 0 when phase is idle', () => {
    expect(getFocusRemainingMs('idle', null, null, 1000)).toBe(0);
  });

  it('returns 0 when phase is break_ended', () => {
    expect(getFocusRemainingMs('break_ended', null, null, 1000)).toBe(0);
  });

  it('returns 0 when phaseEndsAt is null during work phase', () => {
    expect(getFocusRemainingMs('work', null, null, 1000)).toBe(0);
  });
});
