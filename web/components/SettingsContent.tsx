'use client';

import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import posthog from 'posthog-js';
import { useState } from 'react';
import { useGoals } from '@shared/hooks/useGoals';
import { useProfile } from '@shared/hooks/useProfile';
import { getTierLimits } from '@shared/utils/tierGating';
import { ExportTasksPanel } from '@/components/ExportTasksPanel';

export default function SettingsContent() {
  const supabase = createClient();
  const { session } = useAuth();
  const { goals, addGoal, deactivateGoal, loading: goalsLoading } = useGoals();
  const { tier } = useProfile();
  const tierLimits = getTierLimits(tier);
  const goalsAtLimit = goals.length >= tierLimits.maxActiveGoals;
  const router = useRouter();
  const email = session?.user?.email ?? '';
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const [newGoalType, setNewGoalType] = useState<'accuracy' | 'cadence'>('accuracy');
  const [newGoalValue, setNewGoalValue] = useState('85');
  const [addingGoal, setAddingGoal] = useState(false);

  let addGoalLabel = 'Add goal';
  if (goalsAtLimit) addGoalLabel = '⭐ Upgrade';
  else if (addingGoal) addGoalLabel = 'Adding…';

  const handleDeleteAccount = async () => {
    setDeleteError(null);
    setDeleting(true);
    try {
      if (!session) {
        setDeleteError('You must be signed in to delete your account.');
        return;
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/delete-account`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to delete account');
      }

      posthog.capture(POSTHOG_EVENTS.ACCOUNT_DELETED);
      await supabase.auth.signOut();
      router.push('/login');
      router.refresh();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Something went wrong');
    } finally {
      setDeleting(false);
      setShowConfirm(false);
    }
  };

  return (
    <div className="space-y-8">
      <h1 className="pageheader">Settings</h1>

      {tier === 'free' && (
        <a
          href="/upgrade"
          className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/10 px-4 py-3.5 hover:bg-primary/15 transition-colors">
          <div className="flex items-center gap-3">
            <span className="text-primary text-lg">★</span>
            <div>
              <p className="text-sm font-semibold text-white">Upgrade to Pro</p>
              <p className="text-xs text-text-secondary">Analytics, export, themes & more</p>
            </div>
          </div>
          <span className="text-text-muted text-sm">→</span>
        </a>
      )}

      <div className="mb-8">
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
                className="rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-50">
                {addGoalLabel}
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
                  onClick={async () => {
                    posthog.capture(POSTHOG_EVENTS.GOAL_REMOVED, { goal_type: g.type });
                    await deactivateGoal(g.id);
                  }}
                  className="text-xs text-text-muted hover:text-danger transition">
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <ExportTasksPanel />

      <div className="rounded-xl bg-background-secondary p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Account</h2>
        <div className="flex items-center gap-3 text-text-secondary">
          <span className="text-sm">Email:</span>
          <span className="text-sm text-white">{email}</span>
        </div>
        <a
          href="/upgrade"
          className="flex items-center gap-2 text-sm text-text-secondary hover:text-white transition">
          Manage subscription
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
            />
          </svg>
        </a>
      </div>

      <div className="rounded-xl bg-background-secondary p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Legal</h2>
        <div className="space-y-3">
          <a
            href="/privacy"
            target="_blank"
            className="flex items-center gap-2 text-sm text-text-secondary hover:text-white transition">
            Privacy Policy
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
          </a>
          <a
            href="/terms"
            target="_blank"
            className="flex items-center gap-2 text-sm text-text-secondary hover:text-white transition">
            Terms of Service
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
          </a>
        </div>
      </div>

      <div className="rounded-xl bg-background-secondary p-6">
        <h2 className="text-lg font-semibold text-white mb-4">Danger Zone</h2>
        <p className="text-sm text-text-muted mb-4">
          Permanently delete your account and all associated data. This action cannot be undone.
        </p>
        {deleteError && <p className="text-danger mb-3 text-sm">{deleteError}</p>}
        {!showConfirm ? (
          <button
            onClick={() => setShowConfirm(true)}
            className="rounded-lg bg-danger/10 px-4 py-2 text-sm font-medium text-danger hover:bg-danger/20 transition">
            Delete Account
          </button>
        ) : (
          <div className="flex items-center gap-3">
            <button
              onClick={handleDeleteAccount}
              disabled={deleting}
              className="rounded-lg bg-danger px-4 py-2 text-sm font-medium text-white hover:bg-danger/80 transition disabled:opacity-50">
              {deleting ? 'Deleting…' : 'Yes, delete my account'}
            </button>
            <button
              onClick={() => setShowConfirm(false)}
              className="rounded-lg px-4 py-2 text-sm font-medium text-text-secondary hover:text-white transition">
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
