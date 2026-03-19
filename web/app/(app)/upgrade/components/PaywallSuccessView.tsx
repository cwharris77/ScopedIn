// web/app/(app)/upgrade/components/PaywallSuccessView.tsx

import Link from 'next/link';

export function PaywallSuccessView() {
  return (
    <div className="max-w-lg mx-auto py-16 text-center space-y-4">
      <div className="text-5xl">🎉</div>
      <h1 className="text-2xl font-bold text-white">Welcome to Pro!</h1>
      <p className="text-text-secondary">Your subscription is now active.</p>
      <Link
        href="/"
        className="inline-block mt-4 rounded-xl bg-primary px-6 py-3 font-semibold text-white hover:bg-primary/90">
        Get started
      </Link>
    </div>
  );
}
