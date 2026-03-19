'use client';

import { GOALS_UI_COPY } from '@shared/constants/goalsUi';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import { useGoals } from '@shared/hooks/useGoals';
import { useProfile } from '@shared/hooks/useProfile';
import { formatGoalLabel } from '@shared/utils/goals';
import { getTierLimits } from '@shared/utils/tierGating';
import posthog from 'posthog-js';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Target, Trophy } from 'lucide-react';

export function GoalCards() {
  const router = useRouter();
  const { goals, loading, getLatestCheckpoint, getStreakForGoal, deactivateGoal, addGoal } =
    useGoals();
  const { tier } = useProfile();
  const tierLimits = getTierLimits(tier);
  const goalsAtLimit = goals.length >= tierLimits.maxActiveGoals;
  const isFree = tier !== 'pro';

  const [newGoalType, setNewGoalType] = useState<'accuracy' | 'cadence'>('accuracy');
  const [newGoalValue, setNewGoalValue] = useState('85');
  const [addingGoal, setAddingGoal] = useState(false);

  let addGoalLabel = 'Add';
  if (goalsAtLimit) addGoalLabel = 'Upgrade';
  else if (addingGoal) addGoalLabel = '…';

  const handleRemove = async (goalId: string, goalType: string) => {
    posthog.capture(POSTHOG_EVENTS.GOAL_REMOVED, { goal_type: goalType });
    await deactivateGoal(goalId);
  };

  const addForm = !loading && (
    <div className="mt-3 pt-3 border-t border-border space-y-2">
      {goalsAtLimit ? (
        <Link
          href="/upgrade"
          className="inline-flex text-xs font-semibold text-primary hover:underline">
          Unlock more goals on Pro →
        </Link>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setNewGoalType('accuracy')}
              className={`rounded-md px-2 py-1 text-[11px] font-medium border ${
                newGoalType === 'accuracy'
                  ? 'bg-primary/25 border-primary text-primary'
                  : 'border-border text-text-secondary hover:text-white'
              }`}>
              Accuracy
            </button>
            <button
              type="button"
              onClick={() => setNewGoalType('cadence')}
              className={`rounded-md px-2 py-1 text-[11px] font-medium border ${
                newGoalType === 'cadence'
                  ? 'bg-primary/25 border-primary text-primary'
                  : 'border-border text-text-secondary hover:text-white'
              }`}>
              Tasks/wk
            </button>
          </div>
          <input
            type="number"
            min={1}
            max={newGoalType === 'accuracy' ? 100 : 50}
            value={newGoalValue}
            onChange={(e) => setNewGoalValue(e.target.value)}
            placeholder={newGoalType === 'accuracy' ? '85' : '5'}
            className="w-14 shrink-0 rounded-md bg-background border border-border px-2 py-1.5 text-sm text-white placeholder:text-text-muted"
          />
          <button
            type="button"
            onClick={async () => {
              if (goalsAtLimit) {
                router.push('/upgrade');
                return;
              }
              const val = parseInt(newGoalValue, 10);
              if (isNaN(val) || val < 1) return;
              if (goals.some((g) => g.type === newGoalType)) return;
              setAddingGoal(true);
              await addGoal({
                type: newGoalType,
                target_value: val,
                target_unit: newGoalType === 'accuracy' ? 'percent' : 'tasks_per_week',
              });
              posthog.capture(POSTHOG_EVENTS.GOAL_ADDED, {
                goal_type: newGoalType,
                target_value: val,
              });
              setAddingGoal(false);
            }}
            disabled={addingGoal || goals.some((g) => g.type === newGoalType)}
            className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary/90 disabled:opacity-50">
            {addGoalLabel}
          </button>
        </div>
      )}
    </div>
  );

  if (loading) {
    return (
      <div className="rounded-xl bg-background-secondary p-4 min-h-0">
        <div className="flex items-center gap-2">
          <Target size={20} className="text-primary animate-pulse" />
          <p className="text-text-secondary text-sm">Loading goals…</p>
        </div>
      </div>
    );
  }

  if (goals.length === 0) {
    return (
      <div className="rounded-xl bg-background-secondary p-4 min-h-0">
        <div className="mb-1 flex items-center gap-2">
          <Target size={18} className="text-primary shrink-0" />
          <h2 className="text-base font-semibold text-white">{GOALS_UI_COPY.sectionTitle}</h2>
        </div>
        <p className="text-xs text-text-muted leading-relaxed mb-2">{GOALS_UI_COPY.introShort}</p>
        <p className="text-xs text-text-secondary mb-2">{GOALS_UI_COPY.emptyHint}</p>
        {isFree && (
          <div className="rounded-lg border border-border/80 bg-background/50 px-2.5 py-2 mb-2">
            <p className="text-[11px] font-medium text-white">{GOALS_UI_COPY.freeLimitTitle}</p>
            <p className="text-[11px] text-text-secondary mt-0.5 leading-snug">
              {GOALS_UI_COPY.freeLimitBody}
            </p>
          </div>
        )}
        {addForm}
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-background-secondary p-4 min-h-0 max-h-64 flex flex-col">
      <div className="flex items-start justify-between gap-2 mb-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Target size={20} className="text-primary shrink-0" />
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-white leading-tight">
              {GOALS_UI_COPY.sectionTitle}
            </h2>
            <p className="text-[11px] text-text-muted leading-snug mt-0.5">
              {GOALS_UI_COPY.introShort}
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-2 overflow-y-auto min-h-0 flex-1 pr-0.5">
        {goals.map((goal) => {
          const latest = getLatestCheckpoint(goal.id);
          const streak = getStreakForGoal(goal.id);
          const met = latest?.achieved ?? false;

          return (
            <div
              key={goal.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-background p-3 border border-border">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                    met ? 'bg-success/20 text-success' : 'bg-warning/20 text-warning'
                  }`}>
                  {met ? <Trophy size={18} /> : <Target size={18} />}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-white">{formatGoalLabel(goal)}</p>
                  <p className="text-[11px] text-text-muted leading-snug">
                    {latest
                      ? `Last wk: ${latest.actual_value ?? '-'}${goal.type === 'accuracy' ? '%' : ''} · ${met ? 'Met' : 'Missed'}`
                      : 'No data yet'}
                    {streak > 0 && ` · ${streak}wk streak`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handleRemove(goal.id, goal.type)}
                className="shrink-0 text-[11px] text-text-muted hover:text-danger transition">
                Remove
              </button>
            </div>
          );
        })}
      </div>

      {addForm}
    </div>
  );
}
