'use client';

import type { ProjectTimeEntry } from '@shared/utils/advancedAnalytics';

interface TimeByProjectChartProps {
  entries: ProjectTimeEntry[];
}

function formatTime(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${mins}m`;
}

export function TimeByProjectChart({ entries }: TimeByProjectChartProps) {
  const total = entries.reduce((s, e) => s + e.actualMinutes, 0);
  const sorted = [...entries].sort((a, b) => b.actualMinutes - a.actualMinutes).slice(0, 6);

  return (
    <div className="rounded-xl bg-background-secondary p-6">
      <h3 className="text-base font-semibold text-white mb-4">Time by Project</h3>
      {sorted.length === 0 || total === 0 ? (
        <p className="text-sm text-text-muted italic">No time data available</p>
      ) : (
        <div className="flex flex-col gap-4">
          {sorted.map((entry) => {
            const pct = total > 0 ? Math.round((entry.actualMinutes / total) * 100) : 0;
            return (
              <div key={entry.projectName} className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="flex-1 truncate text-sm font-semibold text-white">
                    {entry.projectName}
                  </span>
                  <span className="ml-2 shrink-0 text-xs font-semibold text-text-secondary">
                    {formatTime(entry.actualMinutes)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-2 rounded-full bg-border overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary min-w-[4px]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-9 text-xs font-bold text-text-secondary">{pct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
