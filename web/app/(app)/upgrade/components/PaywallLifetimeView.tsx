// web/app/(app)/upgrade/components/PaywallLifetimeView.tsx

import Link from 'next/link';
import { PRO_FEATURES } from '../proFeatures';

export function PaywallLifetimeView() {
  return (
    <div className="max-w-lg mx-auto py-8 md:py-12 space-y-8">
      <div className="text-center space-y-3">
        <span className="inline-block rounded-md border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-bold tracking-widest text-primary uppercase">
          Lifetime
        </span>
        <h1 className="text-2xl font-bold text-white">You&apos;re a lifetime member</h1>
        <p className="text-text-secondary text-sm">
          You have permanent access to all Pro features. No subscription required.
        </p>
      </div>
      <ul className="space-y-2.5">
        {PRO_FEATURES.map((f) => (
          <li key={f} className="flex items-center gap-3 text-sm text-white">
            <span className="text-primary text-base">✓</span>
            {f}
          </li>
        ))}
      </ul>
      <Link
        href="/"
        className="block w-full rounded-xl bg-primary py-4 font-bold text-white text-center hover:bg-primary/90 transition">
        Go to app
      </Link>
    </div>
  );
}
