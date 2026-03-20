'use client';

import { RECURRENCE_TOOLTIP } from '@shared/constants/recurrenceUi';
import {
  RECURRENCE_INTERVALS,
  type RecurrenceInterval,
  type RecurrencePattern,
} from '@shared/validation/taskForm';
import { Info } from 'lucide-react';
import { useState } from 'react';
import { InfoTooltip } from '@/components/ui/Tooltip';

const WEEKDAYS: RecurrencePattern = { type: 'weekdays', days: [1, 2, 3, 4, 5] };

const INTERVAL_LABELS: Record<RecurrenceInterval, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

interface Props {
  tier: string | undefined;
  interval: RecurrenceInterval | null;
  pattern: RecurrencePattern | null;
  onIntervalChange: (v: RecurrenceInterval | null) => void;
  onPatternChange: (v: RecurrencePattern | null) => void;
  /** Classes for the "Repeats" label (default matches Add Task modal) */
  labelClassName?: string;
  /** When false, repeat options are disabled until a due date is set */
  dueDateReady?: boolean;
}

export function RecurrenceChipGroup({
  tier,
  interval,
  pattern,
  onIntervalChange,
  onPatternChange,
  labelClassName = 'text-text-secondary text-sm font-medium',
  dueDateReady = true,
}: Props) {
  const isPro = tier === 'pro';
  const blocked = !dueDateReady;
  const [everyNInput, setEveryNInput] = useState(() =>
    pattern?.type === 'every_n_days' ? String(pattern.n) : '3'
  );

  const everyNActive = pattern?.type === 'every_n_days';
  const weekdaysActive = pattern?.type === 'weekdays';
  const noneActive = !interval && !pattern;

  function selectInterval(v: RecurrenceInterval | null) {
    if (blocked) return;
    onIntervalChange(v);
    onPatternChange(null);
  }

  function handleEveryNClick() {
    if (blocked || !isPro) return;
    if (everyNActive) {
      onIntervalChange(null);
      onPatternChange(null);
    } else {
      const n = parseInt(everyNInput, 10);
      onIntervalChange(null);
      onPatternChange({ type: 'every_n_days', n: isNaN(n) || n < 2 ? 3 : Math.min(n, 365) });
    }
  }

  function handleWeekdaysClick() {
    if (blocked || !isPro) return;
    onIntervalChange(null);
    onPatternChange(weekdaysActive ? null : WEEKDAYS);
  }

  function handleEveryNInputChange(val: string) {
    if (blocked) return;
    setEveryNInput(val);
    const n = parseInt(val, 10);
    if (!isNaN(n) && n >= 2 && n <= 365) {
      onPatternChange({ type: 'every_n_days', n });
    }
  }

  const base =
    'inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-medium transition' +
    ' disabled:cursor-not-allowed disabled:opacity-45';
  const inactive =
    `${base} border-border bg-background-secondary text-text-muted` +
    ` hover:border-text-muted hover:text-white cursor-pointer` +
    ` disabled:hover:border-border disabled:hover:text-text-muted`;
  const active = `${base} border-primary bg-primary/15 text-primary cursor-pointer`;
  const locked = `${base} border-border bg-background-secondary text-text-muted opacity-50 cursor-default`;

  function proChipClass(isActive: boolean) {
    if (!isPro) return locked;
    return isActive ? active : inactive;
  }

  return (
    <div className="space-y-2">
      <div className="mb-1.5 flex items-center gap-1.5">
        <span className={labelClassName}>Repeats</span>
        <InfoTooltip
          content={<p className="text-left leading-snug">{RECURRENCE_TOOLTIP}</p>}
          side="top">
          <button
            type="button"
            className="text-text-muted hover:text-white rounded-full p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
            aria-label="How repeating tasks work">
            <Info className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
          </button>
        </InfoTooltip>
      </div>
      {blocked && (
        <p className="text-text-muted text-xs">
          Set a due date above to choose how this task repeats.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={blocked}
          onClick={() => selectInterval(null)}
          className={noneActive ? active : inactive}>
          None
        </button>

        {RECURRENCE_INTERVALS.map((iv) => (
          <button
            key={iv}
            type="button"
            disabled={blocked}
            onClick={() => selectInterval(iv)}
            className={interval === iv && !pattern ? active : inactive}>
            {INTERVAL_LABELS[iv]}
          </button>
        ))}

        <button
          type="button"
          disabled={blocked}
          onClick={isPro ? handleEveryNClick : undefined}
          title={isPro ? undefined : 'Upgrade to Pro'}
          className={proChipClass(everyNActive)}>
          {!isPro && <span className="text-[10px] text-primary">✦</span>}
          Every N days
        </button>

        <button
          type="button"
          disabled={blocked}
          onClick={isPro ? handleWeekdaysClick : undefined}
          title={isPro ? undefined : 'Upgrade to Pro'}
          className={proChipClass(weekdaysActive)}>
          {!isPro && <span className="text-[10px] text-primary">✦</span>}
          Weekdays
        </button>
      </div>

      {/* N input — shown inline below when Every N days is active */}
      {everyNActive && !blocked && (
        <div className="flex items-center gap-2 pl-1">
          <span className="text-text-muted text-xs">Repeat every</span>
          <input
            type="text"
            inputMode="numeric"
            disabled={blocked}
            value={pattern?.type === 'every_n_days' ? String(pattern.n) : everyNInput}
            onChange={(e) => handleEveryNInputChange(e.target.value.replace(/\D/g, ''))}
            onBlur={() => {
              if (blocked) return;
              const n = Math.max(2, Math.min(365, parseInt(everyNInput, 10) || 3));
              setEveryNInput(String(n));
              onPatternChange({ type: 'every_n_days', n });
            }}
            className="w-12 rounded border border-primary bg-background px-2 py-0.5 text-center text-sm text-white outline-none focus-visible:ring-1 focus-visible:ring-primary"
          />
          <span className="text-text-muted text-xs">days</span>
        </div>
      )}
    </div>
  );
}
