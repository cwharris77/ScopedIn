'use client';

import type { RatioPattern } from '@shared/utils/aiPatterns';

const CONFIDENCE_LABEL: Record<RatioPattern['confidence'], string> = {
  high: 'High',
  medium: 'Med',
  low: 'Low',
};

const CONFIDENCE_COLOR: Record<RatioPattern['confidence'], string> = {
  high: 'text-success border-success',
  medium: 'text-warning border-warning',
  low: 'text-text-muted border-text-muted',
};

interface PatternChartProps {
  title: string;
  patterns: RatioPattern[];
  emptyMessage: string;
}

function PatternRow({ pattern }: { pattern: RatioPattern }) {
  const pct = Math.round(Math.abs(pattern.medianRatio - 1) * 100);
  const isOver = pattern.medianRatio > 1;
  const barColor = isOver ? 'bg-danger' : 'bg-success';
  const labelColor = isOver ? 'text-danger' : 'text-success';
  const barWidth = Math.min(100, pct);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="flex-1 truncate text-sm font-semibold text-white">{pattern.group}</span>
        <span
          className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${CONFIDENCE_COLOR[pattern.confidence]}`}>
          {CONFIDENCE_LABEL[pattern.confidence]}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <div className="flex-1 h-2 rounded-full bg-border overflow-hidden">
          <div
            className={`h-full rounded-full min-w-[4px] ${barColor}`}
            style={{ width: `${barWidth}%` }}
          />
        </div>
        <span className={`w-10 text-xs font-bold ${labelColor}`}>
          {isOver ? '+' : '-'}
          {pct}%
        </span>
      </div>
      <p className="text-[11px] text-text-muted">
        {pattern.sampleN} task{pattern.sampleN !== 1 ? 's' : ''} ·{' '}
        {isOver ? 'takes longer than estimated' : 'faster than estimated'}
      </p>
    </div>
  );
}

export function PatternChart({ title, patterns, emptyMessage }: PatternChartProps) {
  const top = patterns.slice(0, 5);

  return (
    <div className="rounded-xl bg-background-secondary p-6">
      <h3 className="text-base font-semibold text-white mb-4">{title}</h3>
      {top.length === 0 ? (
        <p className="text-sm text-text-muted italic">{emptyMessage}</p>
      ) : (
        <div className="flex flex-col gap-4">
          {top.map((p) => (
            <PatternRow key={`${p.groupType}-${p.group}`} pattern={p} />
          ))}
        </div>
      )}
    </div>
  );
}
