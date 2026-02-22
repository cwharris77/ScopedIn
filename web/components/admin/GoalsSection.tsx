'use client';

import { useGoals } from '@shared/hooks/useGoals';
import { useState } from 'react';

export function GoalsSection() {
  const { goals, addGoal, deactivateGoal, loading: goalsLoading } = useGoals();
  const [newGoalType, setNewGoalType] = useState<'accuracy' | 'cadence'>('accuracy');
  const [newGoalValue, setNewGoalValue] = useState('85');
  const [addingGoal, setAddingGoal] = useState(false);

  return (
    <div>
      <h2 className="text-[13px] font-semibold text-text-muted uppercase tracking-wider mb-2 ml-1">
        Goals
      </h2>
      <p className="text-[13px] text-text-muted mb-2">
        Set scoping goals. The AI will reference them in your insights.
      </p>
      {!goalsLoading && (
        <div className="rounded-xl bg-background-secondary p-4 flex flex-col gap-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setNewGoalType('accuracy')}
              className={`rounded-lg px-3 py-2 text-[13px] font-medium transition border ${
                newGoalType === 'accuracy'
                  ? 'bg-primary/30 border-primary text-primary'
                  : 'border-border text-text-secondary hover:text-white'
              }`}>
              Accuracy %
            </button>
            <button
              type="button"
              onClick={() => setNewGoalType('cadence')}
              className={`rounded-lg px-3 py-2 text-[13px] font-medium transition border ${
                newGoalType === 'cadence'
                  ? 'bg-primary/30 border-primary text-primary'
                  : 'border-border text-text-secondary hover:text-white'
              }`}>
              Tasks/week
            </button>
          </div>
          <div className="flex gap-2 items-center">
            <input
              type="number"
              min={1}
              max={newGoalType === 'accuracy' ? 100 : 50}
              value={newGoalValue}
              onChange={(e) => setNewGoalValue(e.target.value)}
              placeholder={newGoalType === 'accuracy' ? '85' : '5'}
              className="flex-1 rounded-lg bg-background border border-border px-3 py-2.5 text-[15px] text-white placeholder:text-text-muted"
            />
            <button
              onClick={async () => {
                const val = parseInt(newGoalValue, 10);
                if (isNaN(val) || val < 1) return;
                setAddingGoal(true);
                await addGoal({
                  type: newGoalType,
                  target_value: val,
                  target_unit: newGoalType === 'accuracy' ? 'percent' : 'tasks_per_week',
                });
                setAddingGoal(false);
              }}
              disabled={addingGoal}
              className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50">
              {addingGoal ? 'Adding…' : 'Add goal'}
            </button>
          </div>
          {goals.map((g) => (
            <div
              key={g.id}
              className="flex items-center justify-between py-2 border-t border-border">
              <span className="text-sm text-white">
                {g.type === 'accuracy'
                  ? `${g.target_value}% accuracy`
                  : `${g.target_value} tasks/week`}
              </span>
              <button
                onClick={() => deactivateGoal(g.id)}
                className="text-xs text-text-muted hover:text-danger transition">
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
