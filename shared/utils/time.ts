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
 * Get effective elapsed seconds for a task (includes live time when running).
 * Uses Date.now() for the live delta — use getElapsedSecondsWithNow when you need
 * a ticking display (e.g. with useNow) to avoid stale values.
 */
export function getElapsedSeconds(task: TaskElapsedInput): number {
  return getElapsedSecondsWithNow(task, Date.now());
}

/**
 * Get elapsed seconds using a specific timestamp. Use with useNow(isRunning) for
 * live-updating displays — ensures the timer ticks in sync with the UI.
 */
export function getElapsedSecondsWithNow(task: TaskElapsedInput, nowMs: number): number {
  const base = task.actual_seconds || 0;
  const startedAt = task.started_at;
  const isRunning = task.status === 'running' && startedAt;
  const liveDelta = isRunning
    ? Math.max(0, Math.floor((nowMs - new Date(startedAt!).getTime()) / 1000))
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

/**
 * Get time efficiency status for actual vs estimated comparison.
 * Returns status and clamped fill ratio (0–1.5) for progress bar display.
 */
export function getTimeEfficiencyStatus(
  actualSeconds: number,
  estimatedMinutes: number
): { status: 'success' | 'warning' | 'danger'; ratio: number; fillRatio: number } {
  if (estimatedMinutes <= 0) return { status: 'success', ratio: 0, fillRatio: 0 };
  const estimatedSeconds = estimatedMinutes * 60;
  const ratio = actualSeconds / estimatedSeconds;
  const fillRatio = Math.min(ratio, 1.5);
  const status = ratio <= 1 ? 'success' : ratio <= 1.25 ? 'warning' : 'danger';
  return { status, ratio, fillRatio };
}

/**
 * Human-readable label for due date urgency.
 * When completedAt is provided, shows "Completed on time/late/early" instead.
 */
export function formatDueUrgency(
  dueDate: string | null | undefined,
  completedAt?: string | null
): { text: string; status: 'overdue' | 'soon' | 'today' | 'future' | 'none' } {
  if (!dueDate) return { text: '—', status: 'none' };

  const due = new Date(dueDate);
  due.setHours(23, 59, 59, 999); // end of due day

  if (completedAt) {
    const completed = new Date(completedAt);
    const diffDays = Math.ceil((completed.getTime() - due.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays <= 0) return { text: 'Completed on time', status: 'today' };
    if (diffDays === 1) return { text: 'Completed 1 day late', status: 'overdue' };
    return { text: `Completed ${diffDays} days late`, status: 'overdue' };
  }

  const now = Date.now();
  const diffMs = due.getTime() - now;
  const diffHours = diffMs / (1000 * 60 * 60);
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffMs < 0) {
    const overdueDays = Math.ceil(Math.abs(diffMs) / (1000 * 60 * 60 * 24));
    if (overdueDays === 1) return { text: '1 day overdue', status: 'overdue' };
    return { text: `${overdueDays} days overdue`, status: 'overdue' };
  }
  if (diffHours < 24) return { text: 'Due today', status: 'today' };
  if (diffHours < 48) return { text: 'Due tomorrow', status: 'soon' };
  if (diffDays <= 7) return { text: `Due in ${diffDays} days`, status: 'future' };
  return {
    text: `Due ${due.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`,
    status: 'future',
  };
}

/**
 * Human-readable completion quality label for a finished task.
 */
export function getCompletionQualityLabel(
  actualSeconds: number,
  estimatedMinutes: number | null | undefined
): string {
  if (!estimatedMinutes || estimatedMinutes <= 0) return 'No estimate set';
  if (actualSeconds === 0) return 'Completed instantly';
  const estimatedSeconds = estimatedMinutes * 60;
  const ratio = actualSeconds / estimatedSeconds;
  const diffSeconds = Math.abs(actualSeconds - estimatedSeconds);

  if (ratio <= 0.5) return `Finished ${secondsToDisplay(diffSeconds)} under estimate`;
  if (ratio <= 0.9) return `Finished ${secondsToDisplay(diffSeconds)} ahead of estimate`;
  if (ratio <= 1.1) return 'Finished right on estimate';
  if (ratio <= 2) return `Ran ${secondsToDisplay(diffSeconds)} over estimate`;
  return `Ran ${(ratio - 1).toFixed(1)}× over estimate`;
}

/**
 * Format a task session for display.
 * Returns { duration, label } where label is a short date/time string.
 */
export function formatSessionForDisplay(
  startedAt: string,
  endedAt: string | null,
  nowMs: number = Date.now()
): { duration: string; label: string } {
  const start = new Date(startedAt);
  const end = endedAt ? new Date(endedAt) : new Date(nowMs);
  const durationSeconds = Math.max(0, Math.floor((end.getTime() - start.getTime()) / 1000));

  // Derive today/yesterday from nowMs for consistent timezone handling
  const refDate = new Date(nowMs);
  const todayY = refDate.getFullYear();
  const todayM = refDate.getMonth();
  const todayD = refDate.getDate();
  const startY = start.getFullYear();
  const startM = start.getMonth();
  const startD = start.getDate();

  let label: string;
  const yesterdayD = todayD - 1;
  const yesterdayDate = new Date(todayY, todayM, yesterdayD);

  if (startY === todayY && startM === todayM && startD === todayD) {
    label = `Today at ${start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  } else if (
    startY === yesterdayDate.getFullYear() &&
    startM === yesterdayDate.getMonth() &&
    startD === yesterdayDate.getDate()
  ) {
    label = `Yesterday at ${start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
  } else {
    label = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  return { duration: secondsToDisplay(durationSeconds), label };
}

/**
 * Contextual story for a running task: "Started 2h ago · 65% of estimate used"
 */
export function getTimeToCompletionStory(
  actualSeconds: number,
  estimatedMinutes: number | null | undefined,
  startedAt: string | null | undefined
): string | null {
  if (!startedAt) return null;
  const startedAgo = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
  const agoLabel = secondsToDisplay(startedAgo);

  if (!estimatedMinutes || estimatedMinutes <= 0) return `Started ${agoLabel} ago`;
  const estimatedSeconds = estimatedMinutes * 60;
  const pct = Math.round((actualSeconds / estimatedSeconds) * 100);
  return `Started ${agoLabel} ago · ${pct}% of estimate used`;
}
