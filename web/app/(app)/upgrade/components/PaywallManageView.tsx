// web/app/(app)/upgrade/components/PaywallManageView.tsx

import { getSupportMailtoUrl, SUPPORT_EMAIL } from '@shared/constants/support';
import type { ReactNode } from 'react';
import { PRO_FEATURES } from '../proFeatures';

interface Props {
  managementUrl: string | null;
  expiresAt: string | null;
}

function getCancelContent(managementUrl: string | null): ReactNode {
  if (managementUrl) {
    return (
      <a
        href={managementUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="block w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-text-secondary text-center hover:text-white hover:border-border-light transition">
        Manage subscription
      </a>
    );
  }
  return (
    <p className="text-sm text-text-muted">
      To cancel, contact us at{' '}
      <a href={getSupportMailtoUrl()} className="text-primary hover:underline">
        {SUPPORT_EMAIL}
      </a>
    </p>
  );
}

export function PaywallManageView({ managementUrl, expiresAt }: Props) {
  return (
    <div className="max-w-lg mx-auto py-8 md:py-12 space-y-8">
      <div className="text-center space-y-3">
        <span className="inline-block rounded-md border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-bold tracking-widest text-primary uppercase">
          Pro
        </span>
        <h1 className="text-2xl font-bold text-white">Your subscription</h1>
        {expiresAt && (
          <p className="text-text-secondary text-sm">
            Renews{' '}
            {new Date(expiresAt).toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
          </p>
        )}
      </div>
      <ul className="space-y-2.5">
        {PRO_FEATURES.map((f) => (
          <li key={f} className="flex items-center gap-3 text-sm text-white">
            <span className="text-primary text-base">✓</span>
            {f}
          </li>
        ))}
      </ul>
      <div className="rounded-xl bg-background-secondary p-5 space-y-3">
        <p className="text-sm font-semibold text-white">Manage subscription</p>
        {getCancelContent(managementUrl)}
      </div>
    </div>
  );
}
