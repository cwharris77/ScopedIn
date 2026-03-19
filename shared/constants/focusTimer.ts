/**
 * Focus / Pomodoro presets. Durations in minutes for UI and conversion to ms in helpers.
 */
/** Display order: Sprint · Pomodoro (default) · Deep work */
export const FOCUS_PRESET_IDS = ['sprint', 'pomodoro', 'deep'] as const;

export type FocusPresetId = (typeof FOCUS_PRESET_IDS)[number];

export type FocusPreset = {
  id: FocusPresetId;
  label: string;
  workMin: number;
  shortBreakMin: number;
  longBreakMin: number;
  /** After this many completed work blocks, the next break uses longBreakMin */
  sessionsBeforeLongBreak: number;
};

export const FOCUS_PRESETS: Record<FocusPresetId, FocusPreset> = {
  pomodoro: {
    id: 'pomodoro',
    label: 'Pomodoro',
    workMin: 25,
    shortBreakMin: 5,
    longBreakMin: 15,
    sessionsBeforeLongBreak: 4,
  },
  deep: {
    id: 'deep',
    label: 'Deep work',
    workMin: 50,
    shortBreakMin: 10,
    longBreakMin: 20,
    sessionsBeforeLongBreak: 3,
  },
  sprint: {
    id: 'sprint',
    label: 'Sprint',
    workMin: 15,
    shortBreakMin: 3,
    longBreakMin: 10,
    sessionsBeforeLongBreak: 6,
  },
};
