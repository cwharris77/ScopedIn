// web/app/(app)/upgrade/components/PaywallPurchaseView.tsx
'use client';

import Link from 'next/link';
import type { Package } from '@revenuecat/purchases-js';
import { PRO_FEATURES } from '../proFeatures';
import { PaywallPackageCard } from './PaywallPackageCard';
import { PAYWALL_FEATURE_CONTEXT, type PaywallFeature } from '@shared/constants/paywallContext';

interface Props {
  packages: Package[];
  selectedPkg: Package | null;
  onSelect: (pkg: Package) => void;
  onPurchase: () => Promise<void>;
  purchasing: boolean;
  loading: boolean;
  error: string | null;
  userId: string | null;
  feature?: PaywallFeature;
}

function PackageList({
  loading,
  error,
  packages,
  selectedPkg,
  onSelect,
}: Pick<Props, 'loading' | 'error' | 'packages' | 'selectedPkg' | 'onSelect'>) {
  if (loading)
    return <div className="text-center text-text-muted text-sm py-8">Loading pricing…</div>;
  if (error && packages.length === 0)
    return <div className="text-center text-danger text-sm py-4">{error}</div>;
  return (
    <div className="space-y-3">
      {packages.map((pkg) => (
        <PaywallPackageCard
          key={pkg.identifier}
          pkg={pkg}
          selected={selectedPkg?.identifier === pkg.identifier}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

function SubscribeButton({
  userId,
  purchasing,
  selectedPkg,
  onPurchase,
}: Pick<Props, 'userId' | 'purchasing' | 'selectedPkg' | 'onPurchase'>) {
  const price =
    selectedPkg?.webBillingProduct?.currentPrice?.formattedPrice ??
    selectedPkg?.rcBillingProduct?.currentPrice?.formattedPrice ??
    '';

  if (!userId) {
    return (
      <Link
        href="/login"
        className="block w-full rounded-xl bg-primary py-4 font-bold text-white text-center hover:bg-primary/90 transition">
        Sign in to subscribe
      </Link>
    );
  }

  let label = 'Subscribe';
  if (purchasing) label = 'Processing…';
  else if (selectedPkg) label = `Subscribe · ${price}`;

  return (
    <button
      type="button"
      onClick={onPurchase}
      disabled={purchasing || !selectedPkg}
      className="w-full rounded-xl bg-primary py-4 font-bold text-white hover:bg-primary/90 disabled:opacity-50 transition">
      {label}
    </button>
  );
}

export function PaywallPurchaseView({
  packages,
  selectedPkg,
  onSelect,
  onPurchase,
  purchasing,
  loading,
  error,
  userId,
  feature,
}: Props) {
  const ctx = feature ? PAYWALL_FEATURE_CONTEXT[feature] : null;
  return (
    <div className="max-w-lg mx-auto py-8 md:py-12 space-y-8">
      <div className="text-center space-y-3">
        <span className="inline-block rounded-md border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-bold tracking-widest text-primary uppercase">
          Pro
        </span>
        <h1 className="text-2xl font-bold text-white">{ctx?.headline ?? 'Unlock ScopedIn Pro'}</h1>
        <p className="text-text-secondary text-sm">
          {ctx?.description ??
            'Deeper insights, powerful tools, and total control over your productivity.'}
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

      <PackageList
        loading={loading}
        error={error}
        packages={packages}
        selectedPkg={selectedPkg}
        onSelect={onSelect}
      />

      {error && packages.length > 0 && <p className="text-danger text-sm text-center">{error}</p>}

      <SubscribeButton
        userId={userId}
        purchasing={purchasing}
        selectedPkg={selectedPkg}
        onPurchase={onPurchase}
      />

      <p className="text-xs text-text-muted text-center leading-relaxed">
        Subscriptions renew automatically. Cancel anytime in your account settings. By subscribing
        you agree to our Terms of Service and Privacy Policy.
      </p>
    </div>
  );
}
