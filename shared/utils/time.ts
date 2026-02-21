/**
 * Time formatting utilities ported from web app
 */

/**
 * Task-like shape for elapsed time calculation
 */
export type TaskElapsedInput = {
  actual_seconds: number | null;
  started_at: string | null;
  status: string | null;
};

/**
 * Get effective elapsed seconds for a task (includes live time when running)
 */
export function getElapsedSeconds(task: TaskElapsedInput): number {
  const base = task.actual_seconds || 0;
  const startedAt = task.started_at;
  const isRunning = task.status === 'running' && startedAt;
  const liveDelta = isRunning && startedAt
    ? Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000))
    : 0;
  return base + liveDelta;
}

/**
 * Convert seconds to hours, minutes, and seconds
 */
export function secondsToHoursMinsSecs(seconds: number): {
  hours: number;
  minutes: number;
  seconds: number;
} {
  const totalSec = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return { hours, minutes, seconds: secs };
}

/**
 * Convert seconds to hours and minutes (seconds truncated)
 * @deprecated Use secondsToHoursMinsSecs for full precision
 */
export function secondsToHoursMins(seconds: number): { hours: number; minutes: number } {
  const { hours, minutes } = secondsToHoursMinsSecs(seconds);
  return { hours, minutes };
}

/**
 * Convert hours, minutes, and seconds to total seconds
 */
export function hoursMinsSecondsToSeconds(
  hours: number,
  minutes: number,
  seconds: number
): number {
  return hours * 3600 + minutes * 60 + (seconds || 0);
}

/**
 * Convert hours and minutes to seconds (seconds assumed 0)
 */
export function hoursMinsToSeconds(hours: number, minutes: number): number {
  return hoursMinsSecondsToSeconds(hours, minutes, 0);
}

/**
 * Format milliseconds to human-readable string (Xh Xm Xs)
 */
export const formatTime = (ms: number): string => {
  const seconds = Math.floor((ms / 1000) % 60);
  const minutes = Math.floor((ms / (1000 * 60)) % 60);
  const hours = Math.floor(ms / (1000 * 60 * 60));

  const h = hours > 0 ? `${hours}h ` : '';
  const m = minutes > 0 ? `${minutes}m ` : '';
  const s = `${seconds}s`;

  return `${h}${m}${s}`.trim();
};

/**
 * Format milliseconds to display format (HH:MM:SS)
 */
export const msToDisplay = (ms: number): string => {
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [
    hours.toString().padStart(2, '0'),
    minutes.toString().padStart(2, '0'),
    seconds.toString().padStart(2, '0'),
  ].join(':');
};

/**
 * Format seconds to display format - only shows hours/minutes when needed.
 * Input is truncated to integer to avoid floating-point display quirks.
 */
export const secondsToDisplay = (totalSeconds: number): string => {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(sec / 3600);
  const minutes = Math.floor((sec % 3600) / 60);
  const seconds = sec % 60;

  if (hours > 0) {
    const m = minutes > 0 ? `${minutes}m ` : '';
    const s = seconds > 0 ? `${seconds}s` : '';
    return `${hours}h ${m}${s}`.trim();
  }
  if (minutes > 0) {
    return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
  }
  return `${seconds}s`;
};

/**
 * Format minutes to display (for estimates)
 */
export const minutesToDisplay = (totalMinutes: number): string => {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
};

/**
 * Get color based on actual vs expected ratio
 * Returns color name for styling
 */
export const getPercentageStatus = (
  actualMs: number,
  expectedMs: number
): 'success' | 'warning' | 'danger' => {
  if (expectedMs === 0) return 'success';
  const ratio = actualMs / expectedMs;
  if (ratio <= 1) return 'success';
  if (ratio <= 1.25) return 'warning';
  return 'danger';
};
