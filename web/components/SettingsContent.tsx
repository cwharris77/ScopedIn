'use client';

import { createClient } from '@/lib/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import posthog from 'posthog-js';
import { useState } from 'react';
import { useProfile } from '@shared/hooks/useProfile';
import { CollapsibleExportPanel } from '@/components/CollapsibleExportPanel';
import { getSupportMailtoUrl, SUPPORT_EMAIL } from '@shared/constants/support';
import { LogOut, Mail, MessageSquare } from 'lucide-react';
import Link from 'next/link';

export default function SettingsContent() {
  const supabase = createClient();
  const { session } = useAuth();
  const { tier } = useProfile();
  const router = useRouter();
  const email = session?.user?.email ?? '';
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState(false);
  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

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
        <h2 className="text-lg font-semibold text-white mb-4">Help</h2>
        <div className="space-y-3">
          <Link
            href="/contact"
            className="flex items-center gap-2 text-sm text-text-secondary hover:text-white transition">
            <MessageSquare size={16} className="shrink-0 text-text-muted" aria-hidden />
            Contact support (form)
          </Link>
          <Link
            href="/feedback"
            className="flex items-center gap-2 text-sm text-text-secondary hover:text-white transition">
            <MessageSquare size={16} className="shrink-0 text-text-muted" aria-hidden />
            Send feedback (form)
          </Link>
          <a
            href={getSupportMailtoUrl()}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 text-sm text-text-secondary hover:text-white transition">
            <Mail size={16} className="shrink-0 text-text-muted" aria-hidden />
            {SUPPORT_EMAIL}
          </a>
        </div>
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

      <div className="space-y-3">
        <h2 className="text-[13px] font-semibold text-text-muted uppercase tracking-wider">
          Actions
        </h2>
        <div className="rounded-xl bg-background-secondary overflow-hidden">
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="flex w-full items-center gap-3 px-6 py-4 text-left text-sm text-text-secondary transition hover:bg-background/50 hover:text-white">
            <LogOut size={18} className="shrink-0 text-text-muted" aria-hidden />
            Log out
          </button>
        </div>
        <div className="mt-3">
          <CollapsibleExportPanel />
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
