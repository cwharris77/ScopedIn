import type { FocusPreset } from '@shared/constants/focusTimer';
import type { FocusTimerPausedContext, FocusTimerPhase } from './types';

export function computePhaseEndMs(startedAtMs: number, durationMs: number): number {
  return startedAtMs + durationMs;
}

export function getWorkDurationMs(preset: FocusPreset): number {
  return preset.workMin * 60_000;
}

/**
 * @param completedWorkSessions — count of work blocks just finished (1 = first block done, etc.)
 */
export function getBreakDurationMsAfterWork(completedWorkSessions: number, preset: FocusPreset): number {
  if (completedWorkSessions <= 0) {
    return preset.shortBreakMin * 60_000;
  }
  const isLong = completedWorkSessions % preset.sessionsBeforeLongBreak === 0;
  return (isLong ? preset.longBreakMin : preset.shortBreakMin) * 60_000;
}

export function formatFocusCountdown(remainingMs: number): string {
  const s = Math.max(0, Math.ceil(remainingMs / 1000));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function getFocusRemainingMs(
  phase: FocusTimerPhase,
  phaseEndsAt: number | null,
  paused: FocusTimerPausedContext | null,
  now: number
): number {
  if (phase === 'paused' && paused) {
    return Math.max(0, paused.remainingMs);
  }
  if ((phase === 'work' || phase === 'break') && phaseEndsAt !== null) {
    return Math.max(0, phaseEndsAt - now);
  }
  return 0;
}
