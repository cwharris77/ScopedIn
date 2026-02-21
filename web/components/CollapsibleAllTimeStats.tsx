'use client';

import { TASK_STATUS } from '@shared/constants';
import { useTasks } from '@shared/hooks/useTasks';
import { secondsToDisplay } from '@shared/utils';
import { calculatePerTaskAccuracy } from '@shared/utils/accuracy';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { StatsCards } from './StatsCards';

export function CollapsibleAllTimeStats() {
  const { tasks } = useTasks();
  const [expanded, setExpanded] = useState(false);

  const completedTasks = tasks.filter((t) => t.status === TASK_STATUS.COMPLETED);
  const completedCount = completedTasks.length;
  const totalSeconds = completedTasks.reduce((sum, t) => sum + (t.actual_seconds || 0), 0);
  const accuracy = calculatePerTaskAccuracy(completedTasks);

  if (completedCount === 0) return null;

  const summary = `${completedCount} tasks · ${secondsToDisplay(totalSeconds)} · ${accuracy}% accuracy`;

  return (
    <div className="rounded-xl bg-background-secondary overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-background-tertiary/50">
        <span className="text-sm text-text-muted">All-time stats</span>
        <span className="flex min-w-0 flex-1 items-center justify-end gap-2 text-right text-sm text-text-secondary sm:justify-end">
          <span className="truncate">{summary}</span>
          {expanded ? (
            <ChevronUp size={18} className="text-text-muted" />
          ) : (
            <ChevronDown size={18} className="text-text-muted" />
          )}
        </span>
      </button>
      {expanded && (
        <div className="border-t border-border px-4 pb-4 pt-4">
          <StatsCards
            completedCount={completedCount}
            totalTime={secondsToDisplay(totalSeconds)}
            accuracy={accuracy}
          />
        </div>
      )}
    </div>
  );
}
