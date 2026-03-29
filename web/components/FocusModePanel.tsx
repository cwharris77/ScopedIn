'use client';

import { playFocusBoundaryWebAlert } from '@/lib/playFocusBoundaryWebAlert';
import { FOCUS_PRESETS, FOCUS_PRESET_IDS, type FocusPresetId } from '@shared/constants/focusTimer';
import { useFocusTimer } from '@shared/hooks/useFocusTimer';
import type { FocusTimerPhase } from '@shared/utils/focusTimer';
import { X } from 'lucide-react';
import posthog from 'posthog-js';
import { useCallback } from 'react';

function focusPhaseLabel(phase: FocusTimerPhase, pausedBase: 'work' | 'break' | undefined): string {
  if (phase === 'idle') return 'Ready';
  if (phase === 'work') return 'Focus';
  if (phase === 'break') return 'Break';
  if (phase === 'break_ended') return 'Break done';
  if (pausedBase === 'work') return 'Paused · Focus';
  return 'Paused · Break';
}

type Props = {
  taskId: string;
  taskName: string;
  isOpen: boolean;
  onClose: () => void;
  startTask: (id: string) => Promise<unknown>;
  pauseTask: (id: string) => Promise<unknown>;
  allFocusPresets: boolean;
};

/**
 * In-page focus / Pomodoro panel (Pro). Same timing model as mobile; no separate route in v1.
 */
export function FocusModePanel({
  taskId,
  taskName,
  isOpen,
  onClose,
  startTask,
  pauseTask,
  allFocusPresets,
}: Props) {
  const onAnalytics = useCallback((event: string, props: Record<string, unknown>) => {
    posthog.capture(event, props);
  }, []);

  const onPhaseBoundaryAlert = useCallback(() => {
    playFocusBoundaryWebAlert();
  }, []);

  const {
    state,
    preset,
    countdownLabel,
    setPresetId,
    startSession,
    endSession,
    pauseFocus,
    resumeFocus,
    skipBreak,
  } = useFocusTimer({
    taskId,
    startTask,
    pauseTask,
    onAnalytics,
    onPhaseBoundaryAlert,
  });

  const handleEnd = useCallback(async () => {
    await endSession();
    onClose();
  }, [endSession, onClose]);

  if (!isOpen) return null;

  const phaseLabel = focusPhaseLabel(state.phase, state.paused?.basePhase);

  function renderPrimaryAction() {
    if (state.phase === 'paused') {
      return (
        <button
          type="button"
          onClick={() => void resumeFocus()}
          className="bg-primary text-background hover:bg-primary/90 rounded-xl py-3 text-center text-base font-extrabold transition">
          Resume
        </button>
      );
    }
    if (state.phase === 'break_ended') {
      return (
        <button
          type="button"
          onClick={() => void skipBreak()}
          className="bg-primary text-background hover:bg-primary/90 rounded-xl py-3 text-center text-base font-extrabold transition">
          Start focus
        </button>
      );
    }
    return (
      <button
        type="button"
        onClick={() => void pauseFocus()}
        className="border-border text-text hover:bg-background rounded-xl border py-3 text-center text-sm font-bold transition">
        Pause
      </button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center"
      role="presentation"
      onClick={() => void handleEnd()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="focus-mode-title"
        className="border-border bg-background-secondary w-full max-w-md rounded-2xl border p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <p id="focus-mode-title" className="text-text text-lg font-extrabold">
              Focus mode
            </p>
            <p className="text-text-secondary mt-1 line-clamp-2 text-sm font-semibold">
              {taskName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleEnd()}
            className="text-text-secondary hover:text-text rounded-lg p-2 transition"
            aria-label="Close focus mode">
            <X size={22} />
          </button>
        </div>

        <div className="flex justify-center">
          <span
            className={`rounded-full px-4 py-1.5 text-xs font-extrabold text-white ${
              state.phase === 'break' || state.phase === 'break_ended' ? 'bg-success' : 'bg-primary'
            }`}>
            {phaseLabel}
          </span>
        </div>

        <p className="text-text mt-6 text-center text-5xl font-extrabold tabular-nums tracking-tight">
          {state.phase === 'idle' ? '—:—' : countdownLabel}
        </p>
        <p className="text-text-muted mt-2 text-center text-sm font-semibold">
          {preset.label} · {preset.workMin}m work
        </p>

        {state.phase === 'idle' ? (
          <div className="mt-5 flex w-full gap-2">
            {FOCUS_PRESET_IDS.map((pid) => {
              const on = pid === state.presetId;
              const locked = !allFocusPresets && pid !== 'pomodoro';
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => !locked && setPresetId(pid as FocusPresetId)}
                  aria-disabled={locked}
                  className={[
                    'min-h-[2.75rem] min-w-0 flex-1 rounded-xl border px-2 py-2 text-center',
                    'text-xs font-bold leading-snug transition sm:text-sm',
                    locked && 'border-border/50 text-text-muted cursor-default opacity-50',
                    !locked && on && 'border-primary bg-primary/15 text-primary',
                    !locked && !on && 'border-border text-text-secondary hover:border-primary/40',
                  ]
                    .filter(Boolean)
                    .join(' ')}>
                  {FOCUS_PRESETS[pid].label}
                  {locked ? ' · Pro' : ''}
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="mt-8 flex flex-col gap-2">
          {state.phase === 'idle' ? (
            <button
              type="button"
              onClick={() => void startSession()}
              className="bg-primary text-background hover:bg-primary/90 rounded-xl py-3 text-center text-base font-extrabold transition">
              Start focus
            </button>
          ) : (
            <>
              {renderPrimaryAction()}
              {(state.phase === 'break' ||
                (state.phase === 'paused' && state.paused?.basePhase === 'break')) && (
                <button
                  type="button"
                  onClick={() => void skipBreak()}
                  className="text-primary py-2 text-center text-sm font-bold hover:underline">
                  Skip break
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleEnd()}
                className="text-danger py-2 text-center text-sm font-bold hover:underline">
                End focus
              </button>
            </>
          )}
        </div>

        {state.phase !== 'idle' && state.workSegmentsCompleted > 0 ? (
          <p className="text-text-muted mt-4 text-center text-xs font-semibold">
            Work blocks this session: {state.workSegmentsCompleted}
          </p>
        ) : null}

        <p className="text-text-muted mt-4 text-center text-[11px] leading-relaxed">
          Timer uses your task start/pause clock. Break time is not billed to the task. Click
          outside or use End focus to exit and pause.
        </p>
      </div>
    </div>
  );
}
