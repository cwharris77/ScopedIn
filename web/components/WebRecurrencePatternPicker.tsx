'use client';

import { useState } from 'react';
import { type RecurrencePattern, formatRecurrencePattern } from '@shared/validation/taskForm';

const WEEKDAYS: RecurrencePattern = { type: 'weekdays', days: [1, 2, 3, 4, 5] };

interface Props {
  tier: string | undefined;
  pattern: RecurrencePattern | null;
  onPatternChange: (pattern: RecurrencePattern | null) => void;
}

export function WebRecurrencePatternPicker({ tier, pattern, onPatternChange }: Props) {
  const isPro = tier === 'pro';
  const [everyNInput, setEveryNInput] = useState(
    () => (pattern?.type === 'every_n_days' ? String(pattern.n) : '3')
  );

  const everyNActive = pattern?.type === 'every_n_days';
  const weekdaysActive = pattern?.type === 'weekdays';

  function handleEveryNClick() {
    if (everyNActive) {
      onPatternChange(null);
    } else {
      const n = parseInt(everyNInput, 10);
      onPatternChange({ type: 'every_n_days', n: isNaN(n) || n < 2 ? 3 : Math.min(n, 365) });
    }
  }

  function handleEveryNInputChange(val: string) {
    setEveryNInput(val);
    const n = parseInt(val, 10);
    if (!isNaN(n) && n >= 2 && n <= 365) {
      onPatternChange({ type: 'every_n_days', n });
    }
  }

  function handleWeekdaysClick() {
    onPatternChange(weekdaysActive ? null : WEEKDAYS);
  }

  const chipBase =
    'inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition';
  const chipInactive =
    'border-border bg-background-secondary text-text-muted hover:text-white hover:border-text-muted';
  const chipActive = 'border-primary bg-primary/15 text-primary';
  const chipLocked = 'border-border bg-background-secondary text-text-muted opacity-50 cursor-default';

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <span className="text-text-muted text-xs">Pro:</span>

      {/* Every N Days */}
      <button
        type="button"
        onClick={isPro ? handleEveryNClick : undefined}
        title={isPro ? undefined : 'Upgrade to Pro'}
        className={`${chipBase} ${isPro ? (everyNActive ? chipActive : chipInactive) : chipLocked}`}>
        {isPro ? null : <span className="text-primary">✦</span>}
        Every N days
      </button>

      {/* Weekdays */}
      <button
        type="button"
        onClick={isPro ? handleWeekdaysClick : undefined}
        title={isPro ? undefined : 'Upgrade to Pro'}
        className={`${chipBase} ${isPro ? (weekdaysActive ? chipActive : chipInactive) : chipLocked}`}>
        {isPro ? null : <span className="text-primary">✦</span>}
        Weekdays
      </button>

      {/* N input — inline when Every N days is active */}
      {everyNActive && (
        <div className="flex items-center gap-1.5">
          <span className="text-text-muted text-xs">every</span>
          <input
            type="text"
            inputMode="numeric"
            value={everyNInput}
            onChange={(e) => handleEveryNInputChange(e.target.value.replace(/\D/g, ''))}
            onBlur={() => {
              const n = Math.max(2, Math.min(365, parseInt(everyNInput, 10) || 3));
              setEveryNInput(String(n));
              onPatternChange({ type: 'every_n_days', n });
            }}
            className="border-primary w-12 rounded border bg-background px-2 py-0.5 text-center text-sm text-white outline-none focus-visible:ring-1 focus-visible:ring-primary"
          />
          <span className="text-text-muted text-xs">days</span>
        </div>
      )}

      {/* Active pattern label */}
      {pattern && (
        <span className="text-text-muted text-xs">({formatRecurrencePattern(pattern)})</span>
      )}
    </div>
  );
}
