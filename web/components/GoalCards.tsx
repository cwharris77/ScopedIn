'use client';

import { GOALS_UI_COPY } from '@shared/constants/goalsUi';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import { useGoals } from '@shared/hooks/useGoals';
import { useProfile } from '@shared/hooks/useProfile';
import { useProjects } from '@shared/hooks/useProjects';
import { useTags } from '@shared/hooks/useTags';
import {
  formatCheckpointActualSuffix,
  formatGoalHeading,
  isDuplicateActiveGoal,
} from '@shared/utils/goals';
import { getTierLimits } from '@shared/utils/tierGating';
import posthog from 'posthog-js';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Target, Trophy } from 'lucide-react';

type GoalTypePill = 'accuracy' | 'cadence' | 'hours';

function goalInputMax(type: GoalTypePill): number {
  if (type === 'accuracy') return 100;
  if (type === 'cadence') return 50;
  return 168;
}

function goalPlaceholder(type: GoalTypePill): string {
  if (type === 'accuracy') return '85';
  if (type === 'cadence') return '5';
  return '10';
}

function goalTargetUnit(type: GoalTypePill): string {
  if (type === 'accuracy') return 'percent';
  if (type === 'cadence') return 'tasks_per_week';
  return 'hours_per_week';
}

export function GoalCards() {
  const router = useRouter();
  const { goals, loading, getLatestCheckpoint, getStreakForGoal, deactivateGoal, addGoal } =
    useGoals();
  const { projects } = useProjects();
  const { tags } = useTags();
  const { tier } = useProfile();
  const tierLimits = getTierLimits(tier);
  const goalsAtLimit = goals.length >= tierLimits.maxActiveGoals;
  const isFree = tier !== 'pro';

  const [newGoalType, setNewGoalType] = useState<GoalTypePill>('accuracy');
  const [newGoalValue, setNewGoalValue] = useState('85');
  const [scopeMode, setScopeMode] = useState<'all' | 'project' | 'tag'>('all');
  const [scopeProjectId, setScopeProjectId] = useState<string | null>(null);
  const [scopeTagId, setScopeTagId] = useState<string | null>(null);
  const [addingGoal, setAddingGoal] = useState(false);

  let addGoalLabel = 'Add';
  if (goalsAtLimit) addGoalLabel = 'Upgrade';
  else if (addingGoal) addGoalLabel = '…';

  const scopeProject = scopeMode === 'project' ? scopeProjectId : null;
  const scopeTag = scopeMode === 'tag' ? scopeTagId : null;
  const scopeIncomplete =
    (scopeMode === 'project' && !scopeProjectId) || (scopeMode === 'tag' && !scopeTagId);
  const duplicateGoal = isDuplicateActiveGoal(goals, newGoalType, scopeProject, scopeTag);

  const handleRemove = async (goalId: string, goalType: string) => {
    posthog.capture(POSTHOG_EVENTS.GOAL_REMOVED, { goal_type: goalType });
    await deactivateGoal(goalId);
  };

  const parseTarget = (): number | null => {
    if (newGoalType === 'hours') {
      const v = parseFloat(newGoalValue.replace(',', '.'));
      if (Number.isNaN(v) || v < 0.5 || v > 168) return null;
      return Math.round(v * 10) / 10;
    }
    const v = parseInt(newGoalValue, 10);
    if (Number.isNaN(v) || v < 1) return null;
    if (newGoalType === 'accuracy' && v > 100) return null;
    if (newGoalType === 'cadence' && v > 50) return null;
    return v;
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
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setNewGoalType('accuracy');
                  setNewGoalValue('85');
                }}
                className={`rounded-md px-2 py-1 text-[11px] font-medium border ${
                  newGoalType === 'accuracy'
                    ? 'bg-primary/25 border-primary text-primary'
                    : 'border-border text-text-secondary hover:text-white'
                }`}>
                Accuracy
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewGoalType('cadence');
                  setNewGoalValue('5');
                }}
                className={`rounded-md px-2 py-1 text-[11px] font-medium border ${
                  newGoalType === 'cadence'
                    ? 'bg-primary/25 border-primary text-primary'
                    : 'border-border text-text-secondary hover:text-white'
                }`}>
                Tasks/wk
              </button>
              <button
                type="button"
                onClick={() => {
                  setNewGoalType('hours');
                  setNewGoalValue('10');
                }}
                className={`rounded-md px-2 py-1 text-[11px] font-medium border ${
                  newGoalType === 'hours'
                    ? 'bg-primary/25 border-primary text-primary'
                    : 'border-border text-text-secondary hover:text-white'
                }`}>
                Hours/wk
              </button>
            </div>
            <input
              type="number"
              min={newGoalType === 'hours' ? 0.5 : 1}
              max={goalInputMax(newGoalType)}
              step={newGoalType === 'hours' ? '0.5' : '1'}
              value={newGoalValue}
              onChange={(e) => setNewGoalValue(e.target.value)}
              placeholder={goalPlaceholder(newGoalType)}
              className="w-16 shrink-0 rounded-md bg-background border border-border px-2 py-1.5 text-sm text-white placeholder:text-text-muted"
            />
            <button
              type="button"
              onClick={async () => {
                if (goalsAtLimit) {
                  router.push('/upgrade');
                  return;
                }
                const val = parseTarget();
                if (val == null || scopeIncomplete || duplicateGoal) return;
                setAddingGoal(true);
                await addGoal({
                  type: newGoalType,
                  target_value: val,
                  target_unit: goalTargetUnit(newGoalType),
                  project_id: scopeProject,
                  tag_id: scopeTag,
                });
                posthog.capture(POSTHOG_EVENTS.GOAL_ADDED, {
                  goal_type: newGoalType,
                  target_value: val,
                  scope: scopeMode,
                });
                setAddingGoal(false);
              }}
              disabled={addingGoal || duplicateGoal || scopeIncomplete}
              className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary/90 disabled:opacity-50">
              {addGoalLabel}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-text-muted shrink-0">Scope</span>
            <select
              value={scopeMode}
              onChange={(e) => {
                const m = e.target.value as 'all' | 'project' | 'tag';
                setScopeMode(m);
                setScopeProjectId(null);
                setScopeTagId(null);
              }}
              className="rounded-md bg-background border border-border px-2 py-1 text-text-secondary max-w-[140px]">
              <option value="all">All tasks</option>
              <option value="project">One project</option>
              <option value="tag">One tag</option>
            </select>
            {scopeMode === 'project' && (
              <select
                value={scopeProjectId ?? ''}
                onChange={(e) => setScopeProjectId(e.target.value || null)}
                className="rounded-md bg-background border border-border px-2 py-1 text-text-secondary min-w-0 max-w-[180px]">
                <option value="">Choose…</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            )}
            {scopeMode === 'tag' && (
              <select
                value={scopeTagId ?? ''}
                onChange={(e) => setScopeTagId(e.target.value || null)}
                className="rounded-md bg-background border border-border px-2 py-1 text-text-secondary min-w-0 max-w-[180px]">
                <option value="">Choose…</option>
                {tags.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}
          </div>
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
    <div className="rounded-xl bg-background-secondary p-4 min-h-0 max-h-80 flex flex-col">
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
                  <p className="truncate text-sm font-medium text-white">
                    {formatGoalHeading(goal, {
                      projectName: goal.project_id
                        ? projects.find((p) => p.id === goal.project_id)?.name
                        : null,
                      tagName: goal.tag_id ? tags.find((t) => t.id === goal.tag_id)?.name : null,
                    })}
                  </p>
                  <p className="text-[11px] text-text-muted leading-snug">
                    {latest
                      ? `Last wk: ${formatCheckpointActualSuffix(goal, latest.actual_value)} · ${met ? 'Met' : 'Missed'}`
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
