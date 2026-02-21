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
  const [expanded, setExpanded] = useState(true);

  const completedTasks = tasks.filter((t) => t.status === TASK_STATUS.COMPLETED);
  const completedCount = completedTasks.length;
  const totalSeconds = Math.floor(
    completedTasks.reduce(
      (sum, t) => {
        const actual = Number(t.actual_seconds) || 0;
        const estimated = (Number(t.estimated_minutes) || 0) * 60;
        return sum + (actual > 0 ? actual : estimated);
      },
      0
    )
  );
  const accuracy = calculatePerTaskAccuracy(completedTasks);

  if (completedCount === 0) return null;

  return (
    <div className="rounded-xl bg-background-secondary overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((e) => !e)}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition hover:bg-background-tertiary/50">
        <span className="text-sm text-text-muted shrink-0">All-time</span>
        {expanded ? (
          <ChevronUp size={18} className="text-text-muted shrink-0" />
        ) : (
          <ChevronDown size={18} className="text-text-muted shrink-0" />
        )}
      </button>
      {expanded && (
        <div className="border-t border-border px-4 pb-4 pt-4 w-full ">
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
