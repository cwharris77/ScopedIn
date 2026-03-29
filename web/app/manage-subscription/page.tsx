import { getSupportMailtoUrl, SUPPORT_EMAIL } from '@shared/constants/support';
import { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Manage Subscription — ScopedIn',
  description:
    'How to cancel or manage your ScopedIn Pro subscription. Steps for iOS, Android, and web.',
};

export default function ManageSubscriptionPage() {
  return (
    <div className="min-h-screen bg-background text-text-secondary">
      <div className="mx-auto max-w-3xl px-6 py-12">
        <h1 className="pageheader mb-2">Manage Subscription</h1>
        <p className="text-lg text-text-muted mb-8">
          ScopedIn — Cancel or manage your Pro subscription
        </p>

        <div className="space-y-8 leading-relaxed">
          <section>
            <h2 className="text-xl font-semibold text-white mb-4">
              How to Cancel Your Subscription
            </h2>
            <p className="mb-4">
              Where you cancel depends on where you subscribed. Choose the option that matches how
              you signed up:
            </p>
            <ul className="list-disc pl-6 space-y-3 text-white">
              <li>
                <strong>Subscribed on iPhone or iPad:</strong> Settings → [Your Name] →
                Subscriptions → ScopedIn → Cancel Subscription
              </li>
              <li>
                <strong>Subscribed on Android:</strong> Play Store → Subscriptions → find ScopedIn →
                Cancel
              </li>
              <li>
                <strong>Subscribed on the web:</strong> Contact us at{' '}
                <a href={getSupportMailtoUrl()} className="text-primary hover:underline">
                  {SUPPORT_EMAIL}
                </a>{' '}
                and we&apos;ll send you a link to cancel or process it for you.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold text-white mb-4">Need Help?</h2>
            <p>
              Contact us at{' '}
              <a href={getSupportMailtoUrl()} className="text-primary hover:underline">
                {SUPPORT_EMAIL}
              </a>{' '}
              and we&apos;ll help you cancel or resolve any billing issues.
            </p>
          </section>

          <section className="pt-4">
            <Link
              href="/about"
              className="inline-block rounded-lg bg-primary px-6 py-2.5 text-sm font-medium text-white hover:bg-primary/90 transition">
              Back to ScopedIn
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
