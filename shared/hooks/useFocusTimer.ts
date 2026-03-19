'use client';

import { FOCUS_PRESETS, type FocusPresetId } from '@shared/constants/focusTimer';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import type { FocusTimerState } from '@shared/utils/focusTimer';
import {
  formatFocusCountdown,
  getBreakDurationMsAfterWork,
  getFocusRemainingMs,
  getWorkDurationMs,
} from '@shared/utils/focusTimer';
import { useCallback, useEffect, useRef, useState } from 'react';

function initialState(presetId: FocusPresetId = 'pomodoro'): FocusTimerState {
  return {
    phase: 'idle',
    presetId,
    phaseEndsAt: null,
    workSegmentsCompleted: 0,
    paused: null,
  };
}

function hasRpcError(result: unknown): boolean {
  return (
    typeof result === 'object' &&
    result !== null &&
    'error' in result &&
    Boolean((result as { error?: unknown }).error)
  );
}

export type UseFocusTimerOptions = {
  taskId: string;
  startTask: (id: string) => Promise<unknown>;
  pauseTask: (id: string) => Promise<unknown>;
  getNow?: () => number;
  onAnalytics?: (event: string, props: Record<string, unknown>) => void;
  /** Fired when a work or break segment ends and the next phase begins (automatic boundary only). */
  onPhaseBoundaryAlert?: () => void;
};

/**
 * Pomodoro-style focus timer layered on task start/pause RPCs.
 * Countdown uses client phase deadlines; work = task running, break = task paused.
 */
export function useFocusTimer({
  taskId,
  startTask,
  pauseTask,
  getNow: getNowOption,
  onAnalytics,
  onPhaseBoundaryAlert,
}: UseFocusTimerOptions) {
  /** Stable default — avoid `() => Date.now` default param (new ref every render → effect loops). */
  const getNow = getNowOption ?? Date.now;
  const [state, setState] = useState<FocusTimerState>(() => initialState());
  const stateRef = useRef(state);
  stateRef.current = state;

  const transitionLockRef = useRef(false);
  const taskIdRef = useRef(taskId);
  taskIdRef.current = taskId;

  const onPhaseBoundaryAlertRef = useRef(onPhaseBoundaryAlert);
  onPhaseBoundaryAlertRef.current = onPhaseBoundaryAlert;

  const [uiNow, setUiNow] = useState(() => Date.now());
  const isActiveUi = state.phase !== 'idle';

  useEffect(() => {
    if (!isActiveUi) return;
    setUiNow(getNow());
    /* eslint-disable-next-line no-restricted-syntax -- 1s UI refresh for countdown display */
    const id = setInterval(() => setUiNow(getNow()), 1000);
    return () => clearInterval(id);
  }, [isActiveUi, getNow]);

  const preset = FOCUS_PRESETS[state.presetId];
  const remainingMs = getFocusRemainingMs(state.phase, state.phaseEndsAt, state.paused, uiNow);
  const countdownLabel = formatFocusCountdown(remainingMs);

  /* eslint-disable-next-line no-restricted-syntax -- frequent boundary check vs phaseEndsAt */
  useEffect(() => {
    const s = stateRef.current;
    if (s.phase !== 'work' && s.phase !== 'break') return;
    if (s.phaseEndsAt === null) return;

    let cancelled = false;

    const tick = async () => {
      if (cancelled || transitionLockRef.current) return;
      const cur = stateRef.current;
      if (cur.phase !== 'work' && cur.phase !== 'break') return;
      if (cur.phaseEndsAt === null || getNow() < cur.phaseEndsAt) return;

      transitionLockRef.current = true;
      try {
        const tid = taskIdRef.current;
        if (!tid) return;
        if (cur.phase === 'work') {
          const r = await pauseTask(tid);
          if (hasRpcError(r)) return;
          const done = cur.workSegmentsCompleted + 1;
          const p = FOCUS_PRESETS[cur.presetId];
          const breakMs = getBreakDurationMsAfterWork(done, p);
          onPhaseBoundaryAlertRef.current?.();
          setState({
            ...cur,
            phase: 'break',
            phaseEndsAt: getNow() + breakMs,
            workSegmentsCompleted: done,
            paused: null,
          });
        } else {
          const r = await startTask(tid);
          if (hasRpcError(r)) return;
          const p = FOCUS_PRESETS[cur.presetId];
          onPhaseBoundaryAlertRef.current?.();
          setState({
            ...cur,
            phase: 'work',
            phaseEndsAt: getNow() + getWorkDurationMs(p),
            paused: null,
          });
        }
      } finally {
        transitionLockRef.current = false;
      }
    };

    const interval = setInterval(() => {
      void tick();
    }, 250);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [state.phase, state.phaseEndsAt, startTask, pauseTask, getNow]);

  const setPresetId = useCallback((id: FocusPresetId) => {
    setState((s) => (s.phase === 'idle' ? { ...s, presetId: id } : s));
  }, []);

  const startSession = useCallback(async (): Promise<boolean> => {
    const tid = taskIdRef.current;
    if (!tid) return false;
    const snap = stateRef.current;
    const p = FOCUS_PRESETS[snap.presetId];
    const r = await startTask(tid);
    if (hasRpcError(r)) return false;
    const now = getNow();
    setState({
      phase: 'work',
      presetId: snap.presetId,
      phaseEndsAt: now + getWorkDurationMs(p),
      workSegmentsCompleted: 0,
      paused: null,
    });
    onAnalytics?.(POSTHOG_EVENTS.FOCUS_SESSION_STARTED, { preset_id: snap.presetId, task_id: tid });
    return true;
  }, [startTask, getNow, onAnalytics]);

  const endSession = useCallback(async () => {
    const tid = taskIdRef.current;
    if (!tid) return;
    const s = stateRef.current;
    if (s.phase === 'idle') return;
    await pauseTask(tid);
    const presetId = s.presetId;
    if (s.workSegmentsCompleted > 0) {
      onAnalytics?.(POSTHOG_EVENTS.FOCUS_SESSION_COMPLETED, {
        preset_id: presetId,
        work_segments_completed: s.workSegmentsCompleted,
        task_id: tid,
      });
    } else {
      onAnalytics?.(POSTHOG_EVENTS.FOCUS_SESSION_ABANDONED, { phase: s.phase, task_id: tid });
    }
    setState(initialState(presetId));
  }, [pauseTask, onAnalytics]);

  const pauseFocus = useCallback(async () => {
    const tid = taskIdRef.current;
    if (!tid) return;
    const s = stateRef.current;
    if (s.phase === 'work' && s.phaseEndsAt !== null) {
      await pauseTask(tid);
      const rem = Math.max(0, s.phaseEndsAt - getNow());
      setState({ ...s, phase: 'paused', paused: { basePhase: 'work', remainingMs: rem }, phaseEndsAt: null });
    } else if (s.phase === 'break' && s.phaseEndsAt !== null) {
      const rem = Math.max(0, s.phaseEndsAt - getNow());
      setState({ ...s, phase: 'paused', paused: { basePhase: 'break', remainingMs: rem }, phaseEndsAt: null });
    }
  }, [pauseTask, getNow]);

  const resumeFocus = useCallback(async () => {
    const tid = taskIdRef.current;
    if (!tid) return;
    const s = stateRef.current;
    if (s.phase !== 'paused' || !s.paused) return;
    if (s.paused.basePhase === 'work') {
      const r = await startTask(tid);
      if (hasRpcError(r)) return;
      setState({
        ...s,
        phase: 'work',
        phaseEndsAt: getNow() + s.paused.remainingMs,
        paused: null,
      });
    } else {
      setState({
        ...s,
        phase: 'break',
        phaseEndsAt: getNow() + s.paused.remainingMs,
        paused: null,
      });
    }
  }, [startTask, getNow]);

  const skipBreak = useCallback(async () => {
    const tid = taskIdRef.current;
    if (!tid) return;
    const s = stateRef.current;
    if (s.phase === 'break') {
      const r = await startTask(tid);
      if (hasRpcError(r)) return;
      const p = FOCUS_PRESETS[s.presetId];
      setState({
        ...s,
        phase: 'work',
        phaseEndsAt: getNow() + getWorkDurationMs(p),
        paused: null,
      });
    } else if (s.phase === 'paused' && s.paused?.basePhase === 'break') {
      const r = await startTask(tid);
      if (hasRpcError(r)) return;
      const p = FOCUS_PRESETS[s.presetId];
      setState({
        ...s,
        phase: 'work',
        phaseEndsAt: getNow() + getWorkDurationMs(p),
        paused: null,
      });
    }
  }, [startTask, getNow]);

  return {
    state,
    preset,
    remainingMs,
    countdownLabel,
    setPresetId,
    startSession,
    endSession,
    pauseFocus,
    resumeFocus,
    skipBreak,
  };
}
