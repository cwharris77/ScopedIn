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
 * Compute the total elapsed seconds for a task, including live time when the task is running.
 *
 * @param task - Object containing elapsed-time fields (`actual_seconds`, `started_at`, and `status`)
 * @returns Total elapsed seconds for the task; includes seconds accumulated since `started_at` when the task is running
 */
export function getElapsedSeconds(task: TaskElapsedInput): number {
  return getElapsedSecondsWithNow(task, Date.now());
}

/**
 * Compute total elapsed seconds for a task using a provided "now" timestamp.
 *
 * @param task - TaskElapsedInput containing optional `actual_seconds`, `started_at`, and `status`
 * @param nowMs - Current time in milliseconds since the Unix epoch used to compute any running live delta
 * @returns Total elapsed seconds (integer), combining `actual_seconds` with seconds elapsed since `started_at` when `status` is `'running'`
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
 * Compute an efficiency status comparing actual elapsed seconds to an estimated duration in minutes.
 *
 * @param actualSeconds - Observed elapsed time in seconds
 * @param estimatedMinutes - Estimated duration in minutes; values <= 0 are treated as "no estimate" and return zeros/defaults
 * @returns An object with:
 *  - `status` — `'success'` when `ratio` <= 1, `'warning'` when `ratio` <= 1.25, otherwise `'danger'`.
 *  - `ratio` — `actualSeconds` divided by `estimatedMinutes * 60`.
 *  - `fillRatio` — `ratio` capped at 1.5 for display purposes.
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
 * Produce a human-readable urgency label and a corresponding status for a task's due date.
 *
 * @param dueDate - ISO/parsable date string for the task's due date; if falsy, returns a neutral response.
 * @param completedAt - Optional ISO/parsable completion timestamp; when provided the label reflects completion timing (on time or days late).
 * @returns An object with:
 *  - `text`: a display string describing urgency or completion (e.g., "Due today", "1 day overdue", "Completed on time").
 *  - `status`: one of `'overdue' | 'soon' | 'today' | 'future' | 'none'` indicating urgency category.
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
 * Produce a concise human-readable label describing how the actual duration compares to the estimate.
 *
 * @param actualSeconds - Total actual duration in seconds
 * @param estimatedMinutes - Estimated duration in minutes (may be null or undefined)
 * @returns One of:
 * - `'No estimate set'` when no valid estimate is provided
 * - `'Completed instantly'` when `actualSeconds` is 0
 * - `'Finished X under estimate'` or `'Finished X ahead of estimate'` when completed faster than estimate (different phrasing by ratio)
 * - `'Finished right on estimate'` when within ~10% of the estimate
 * - `'Ran X over estimate'` when up to 2× the estimate
 * - `'Ran Y× over estimate'` when more than 2× the estimate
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
 * Formats a task session into a display duration and a short label for the session start time.
 *
 * Label is localized to en-US and will be "Today at H:MM", "Yesterday at H:MM", or a short month/day with time for older dates.
 *
 * @param startedAt - ISO timestamp of the session start
 * @param endedAt - ISO timestamp of the session end; if `null` the session is treated as ongoing
 * @param nowMs - Reference "now" in milliseconds used to determine Today/Yesterday boundaries; defaults to current time
 * @returns An object with `duration` (compact display like "1h 2m 3s") and `label` (short start time string)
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
 * Produce a short contextual label for a running task, showing how long ago it started and how much of the estimate has been used.
 *
 * @param actualSeconds - Total elapsed time in seconds
 * @param estimatedMinutes - Estimated duration in minutes (may be null/undefined)
 * @param startedAt - ISO timestamp when the task started
 * @returns A string such as "Started 2h ago · 65% of estimate used", or `null` if `startedAt` is not provided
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

/**
 * Format an ISO 8601 date string as "Mon D, YYYY" or return a placeholder when absent.
 */
export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

/**
 * The local calendar date as YYYY-MM-DD for a given `Date` (default: now).
 * Use when sending "today" to APIs so references match the user's timezone (not UTC midnight from `toISOString()`).
 */
export function formatLocalCalendarYyyyMmDd(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
