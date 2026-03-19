/**
 * Focus/Pomodoro timing model (web + mobile)
 *
 * - **Task time** stays authoritative: `start_task` / `pause_task`, `task_sessions`, `actual_seconds`.
 * - **Work phase:** task is **running** so elapsed accrues like normal.
 * - **Break phase:** call `pauseTask` so break time is not billed to the task; resume work with `startTask`.
 * - **Countdown:** drive UI from client `phaseEndsAt` (deadline ms) for the active work/break segment,
 *   not from recomputing `actual_seconds`, so the Pomodoro box does not drift.
 * - **Exit focus (v1):** always `pauseTask` when leaving focus UI for predictable state.
 */

import type { FocusPresetId } from '@shared/constants/focusTimer';

export type FocusTimerPhase = 'idle' | 'work' | 'break' | 'break_ended' | 'paused';

export type FocusTimerPausedContext = {
  basePhase: 'work' | 'break';
  remainingMs: number;
};

export type FocusTimerState = {
  phase: FocusTimerPhase;
  presetId: FocusPresetId;
  /** Absolute deadline for active work or break segment */
  phaseEndsAt: number | null;
  /** Work blocks fully finished (work timer reached zero) in this focus session */
  workSegmentsCompleted: number;
  paused: FocusTimerPausedContext | null;
};
