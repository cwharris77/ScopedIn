'use client';

import { TASK_STATUS } from '@shared/constants';
import { useTasks } from '@shared/hooks/useTasks';
import { secondsToDisplay } from '@shared/utils';
import { getWeeklyDigestStats } from '@shared/utils/weeklyDigest';
import { Calendar, CheckCircle, Clock, Target } from 'lucide-react';

export function WeeklyDigestCard() {
  const { tasks } = useTasks();
  const completedTasks = tasks.filter((t) => t.status === TASK_STATUS.COMPLETED);
  const stats = getWeeklyDigestStats(completedTasks);

  if (stats.taskCount === 0) {
    return (
      <div className="rounded-xl border border-border bg-background-secondary p-6">
        <div className="mb-2 flex items-center gap-2">
          <Calendar size={20} className="text-primary" />
          <h2 className="text-lg font-semibold text-white">Your Week</h2>
        </div>
        <p className="text-text-muted text-sm">
          No tasks completed this week. Finish a few to see your digest.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-border bg-background-secondary p-6">
      <div className="mb-4 flex items-center gap-2">
        <Calendar size={20} className="text-primary" />
        <h2 className="text-lg font-semibold text-white">Your Week</h2>
      </div>
      <p className="text-text-muted mb-4 text-sm">{stats.weekLabel}</p>
      <div className="grid grid-cols-3 gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5">
            <CheckCircle size={16} className="text-success" />
            <span className="text-xs text-text-muted">Tasks</span>
          </div>
          <p className="text-xl font-bold text-white">{stats.taskCount}</p>
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5">
            <Target size={16} className="text-warning" />
            <span className="text-xs text-text-muted">Accuracy</span>
          </div>
          <p className="text-xl font-bold text-white">{stats.accuracy}%</p>
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-1.5">
            <Clock size={16} className="text-primary" />
            <span className="text-xs text-text-muted">Time</span>
          </div>
          <p className="text-xl font-bold text-white">{secondsToDisplay(stats.totalSeconds)}</p>
        </div>
      </div>
    </div>
  );
}
