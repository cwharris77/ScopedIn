'use client';

import { PartyPopper } from 'lucide-react';
import { useGoals } from '@shared/hooks/useGoals';

function formatMilestoneType(type: string): string {
  const m = type.match(/first_(\d+)_accuracy/);
  if (m) return `First time you hit ${m[1]}% accuracy!`;
  const m2 = type.match(/first_(\d+)_tasks_week/);
  if (m2) return `First time you completed ${m2[1]} tasks in a week!`;
  return type.replace(/_/g, ' ');
}

export function MilestoneCallouts() {
  const { milestones, loading } = useGoals();

  if (loading || milestones.length === 0) return null;

  return (
    <div className="rounded-xl bg-primary/10 border border-primary/30 p-6">
      <div className="flex items-center gap-2 mb-3">
        <PartyPopper size={20} className="text-primary" />
        <h2 className="text-lg font-semibold text-white">Milestones</h2>
      </div>
      <ul className="space-y-2">
        {milestones.slice(0, 3).map((m) => (
          <li key={m.id} className="flex items-center gap-2 text-sm">
            <span className="text-primary">★</span>
            <span className="text-text-secondary">
              {formatMilestoneType(m.milestone_type)}
              {m.achieved_at && (
                <span className="text-text-muted ml-1">
                  ({new Date(m.achieved_at).toLocaleDateString()})
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
