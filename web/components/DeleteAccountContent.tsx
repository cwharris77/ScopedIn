'use client';

import { getSupportMailtoUrl, SUPPORT_EMAIL } from '@shared/constants/support';
import Link from 'next/link';

const LOGIN_REDIRECT = '/login?redirect=/settings';

export default function DeleteAccountContent() {
  return (
    <div className="min-h-screen bg-background text-text-secondary">
      <div className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="pageheader mb-2">Account Deletion</h1>
        <p className="text-lg text-text-muted mb-8">
          ScopedIn — Request deletion of your account and data
        </p>

        <div className="space-y-8 leading-relaxed mb-10">
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">
              How to Request Account Deletion
            </h2>
            <p className="mb-4">
              You can permanently delete your ScopedIn account and all associated data at any time.
              Follow these steps:
            </p>
            <ol className="list-decimal pl-6 space-y-3 text-white">
              <li>
                <strong>From the mobile app:</strong> Open ScopedIn → Settings tab → scroll to
                &quot;Delete Account&quot; → tap and confirm.
              </li>
              <li>
                <strong>From the web:</strong>{' '}
                <Link href={LOGIN_REDIRECT} className="text-primary hover:underline">
                  Sign in
                </Link>
                , then go to Settings and click &quot;Delete Account&quot;.
              </li>
              <li>
                <strong>Need help?</strong> Contact us at{' '}
                <a href={getSupportMailtoUrl()} className="text-primary hover:underline">
                  {SUPPORT_EMAIL}
                </a>{' '}
                and we will process your deletion request.
              </li>
            </ol>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-4">Data That Is Deleted</h2>
            <p className="mb-3">
              When you delete your account, we permanently remove the following from our systems:
            </p>
            <ul className="list-disc pl-6 space-y-1">
              <li>Your account and authentication record (email, password hash)</li>
              <li>All tasks, projects, and tags</li>
              <li>Goals, milestones, and daily logs</li>
              <li>Task analyses and AI-generated insights</li>
              <li>User profile and settings</li>
              <li>Templates</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-4">Data That May Be Retained</h2>
            <p className="mb-3">The following may be retained by third-party services we use:</p>
            <ul className="list-disc pl-6 space-y-1">
              <li>
                <strong className="text-white">Analytics (PostHog):</strong> Aggregated usage events
                (e.g., screen views, feature usage) may remain in our analytics platform. We reset
                your identifier at deletion, but historical event data may persist per our analytics
                provider&apos;s retention policy.
              </li>
              <li>
                <strong className="text-white">Backups:</strong> Database backups may retain your
                data for a short period (typically up to 30 days) before being purged.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-4">Retention Period</h2>
            <p>
              Account deletion is processed immediately. Your data is removed from our primary
              database right away. Any data in backups is purged when those backups expire
              (typically within 30 days). We do not retain your personal data for any additional
              period after deletion.
            </p>
          </section>
        </div>

        <div className="pt-4">
          <Link
            href={LOGIN_REDIRECT}
            className="inline-block rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-white hover:bg-primary/80 transition">
            Sign in to delete your account
          </Link>
        </div>
      </div>
    </div>
  );
}
