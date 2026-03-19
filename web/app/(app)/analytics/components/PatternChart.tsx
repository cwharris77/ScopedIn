'use client';

import type { RatioPattern } from '@shared/utils/aiPatterns';

interface PatternChartProps {
  title: string;
  patterns: RatioPattern[];
  emptyMessage: string;
}

const ON_TARGET_THRESHOLD = 0.1; // within ±10%
// The center of the track represents 100% of the estimate (ratio = 1.0).
// Each half represents up to 1.0 ratio units, so 2× over fills the full track.
const HALF_WIDTH_PER_RATIO = 50; // 50% track width per 1.0 ratio

function PatternRow({ pattern }: { pattern: RatioPattern }) {
  const isOnTarget = Math.abs(pattern.medianRatio - 1) <= ON_TARGET_THRESHOLD;
  const isOver = pattern.medianRatio > 1;

  // Green base bar: always fills to min(ratio, 1.0) of the left half
  const baseRatio = Math.min(pattern.medianRatio, 1);
  const baseWidth = baseRatio * HALF_WIDTH_PER_RATIO;

  // Red overflow bar: only exists when ratio > 1, extends right from center
  const overflowRatio = Math.max(0, pattern.medianRatio - 1);
  const overflowWidth = Math.min(overflowRatio * HALF_WIDTH_PER_RATIO, HALF_WIDTH_PER_RATIO);

  const overMultiplier = pattern.medianRatio.toFixed(1);
  const underMultiplier = (1 / pattern.medianRatio).toFixed(1);

  let label: string;
  let labelColor: string;
  let description: string;
  if (isOnTarget) {
    label = 'on target';
    labelColor = 'text-success';
    description = 'estimates accurate';
  } else if (isOver) {
    label = `${overMultiplier}× longer`;
    labelColor = 'text-danger';
    description = `takes ${overMultiplier}× longer than estimated`;
  } else {
    label = `${underMultiplier}× faster`;
    labelColor = 'text-success';
    description = `finishes ${underMultiplier}× faster than estimated`;
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex-1 truncate text-sm font-semibold text-white">{pattern.group}</span>
      </div>
      <div className="flex items-center gap-2">
        {/* Bar track: overflow-visible so the reference tick can extend outside */}
        <div className="flex-1 relative h-2 rounded-full bg-border overflow-visible">
          {/* Green base: actual time used up to the estimate */}
          <div
            className="absolute left-0 top-0 h-full bg-success rounded-l-full overflow-hidden"
            style={{ width: `${baseWidth}%` }}
          />
          {/* Red overflow: time spent beyond the estimate */}
          {isOver && (
            <div
              className="absolute left-1/2 top-0 h-full bg-danger rounded-r-full overflow-hidden"
              style={{ width: `${overflowWidth}%` }}
            />
          )}
          {/* Reference tick at 100% of estimate — taller than the bar so it's always visible */}
          <div className="absolute left-1/2 -top-1 h-4 w-0.5 bg-white/70 -translate-x-px rounded-full" />
        </div>
        <span className={`w-20 shrink-0 text-xs font-bold ${labelColor}`}>{label}</span>
      </div>
      <p className="text-[11px] text-text-muted">
        {pattern.sampleN} task{pattern.sampleN !== 1 ? 's' : ''} · {description}
      </p>
    </div>
  );
}

export function PatternChart({ title, patterns, emptyMessage }: PatternChartProps) {
  const top = patterns.slice(0, 5);

  return (
    <div className="rounded-xl bg-background-secondary p-6">
      <h3 className="text-base font-semibold text-white mb-1">{title}</h3>
      <p className="text-xs text-text-muted mb-3">
        How actual time spent compares to your estimates, across completed tasks.
      </p>
      {top.length === 0 ? (
        <p className="text-sm text-text-muted">{emptyMessage}</p>
      ) : (
        <>
          {/* Axis label */}
          <div className="flex text-[10px] text-text-muted mb-3 pr-[5.5rem]">
            <span className="flex-1" />
            <span className="translate-x-1">estimate</span>
            <span className="flex-1 text-right">over →</span>
          </div>
          <div className="flex flex-col gap-4">
            {top.map((p) => (
              <PatternRow key={`${p.groupType}-${p.group}`} pattern={p} />
            ))}
          </div>
          <p className="text-[10px] text-text-muted mt-4 border-t border-border pt-3">
            The line marks 100% of your estimate. Red = went over.
          </p>
        </>
      )}
    </div>
  );
}
