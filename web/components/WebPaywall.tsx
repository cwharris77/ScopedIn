'use client';

import { useAuth } from '@/contexts/AuthContext';
import { configureRevenueCatWeb, getWebCustomerInfo } from '@/lib/revenuecat';
import { logger } from '@shared/utils';
import { useCallback, useState, type ReactNode } from 'react';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { useQuery } from '@tanstack/react-query';
import { useProfile } from '@shared/hooks/useProfile';
import { isLifetime as checkIsLifetime } from '@shared/utils/tierGating';
import type { Offerings, Package } from '@revenuecat/purchases-js';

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
      <a href="mailto:support@scopedin.app" className="text-primary hover:underline">
        support@scopedin.app
      </a>
    </p>
  );
}

const PRO_FEATURES = [
  'Higher AI insights usage limit',
  'Advanced analytics by project & tag (coming soon)',
  'CSV / JSON data export',
  'Custom accent colors (coming soon)',
  'Shareable stat cards (coming soon)',
  'Advanced recurring patterns (coming soon)',
  'Focus / Pomodoro timer (coming soon)',
  'Google Calendar sync (coming soon)',
];

export function WebPaywall() {
  const { session } = useAuth();
  const userId = session?.user?.id ?? null;
  const { tier, profile, loading: profileLoading } = useProfile();
  const expiresAt = profile?.subscription_expires_at ?? null;
  const userIsLifetime = checkIsLifetime(tier, expiresAt);
  const userIsRecurringPro = tier === 'pro' && !userIsLifetime;

  const [offerings, setOfferings] = useState<Offerings | null>(null);
  const [selectedPkg, setSelectedPkg] = useState<Package | null>(null);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const { data: customerInfo } = useQuery({
    queryKey: ['rc-customer-info', userId],
    queryFn: () => getWebCustomerInfo(userId!),
    enabled: !!userId && userIsRecurringPro && !profileLoading,
    staleTime: 5 * 60 * 1000,
  });
  const managementUrl =
    customerInfo?.managementURL ?? process.env.NEXT_PUBLIC_SUBSCRIPTION_MANAGEMENT_URL ?? null;
  if (userIsRecurringPro && customerInfo !== undefined) {
    logger.info('[WebPaywall] managementUrl', {
      fromCustomerInfo: customerInfo?.managementURL ?? null,
      fromEnv: process.env.NEXT_PUBLIC_SUBSCRIPTION_MANAGEMENT_URL ?? null,
      final: managementUrl,
      subscriptionProvider: profile?.subscription_provider ?? null,
    });
  }

  useMountEffect(() => {
    const rc = configureRevenueCatWeb(userId);
    if (!rc) {
      setError(
        'RevenueCat is not configured. Set NEXT_PUBLIC_REVENUECAT_API_KEY to your Web Billing Public API key.'
      );
      setLoading(false);
      return;
    }
    rc.getOfferings()
      .then((o) => {
        setOfferings(o);
        if (!o.current?.availablePackages?.length) {
          setError(
            'No offerings configured. In RevenueCat: add Web Billing products to entitlements and offerings.'
          );
        }
        const annual = o.current?.availablePackages.find((p) =>
          p.identifier.includes('annual')
        );
        setSelectedPkg(annual ?? o.current?.availablePackages[0] ?? null);
      })
      .catch((e) => {
        setError(e?.message ?? 'Unable to load pricing. Please try again.');
      })
      .finally(() => setLoading(false));
  });

  const handlePurchase = useCallback(async () => {
    if (!selectedPkg || !userId) return;
    const rc = configureRevenueCatWeb(userId);
    if (!rc) return;
    setPurchasing(true);
    setError(null);
    try {
      await rc.purchase({ rcPackage: selectedPkg });
      setSuccess(true);
    } catch (e: unknown) {
      const err = e as { errorCode?: number; message?: string };
      // errorCode 1 = user cancelled
      if (err.errorCode !== 1) {
        setError(err.message ?? 'Purchase failed. Please try again.');
      }
    } finally {
      setPurchasing(false);
    }
  }, [selectedPkg, userId]);

  if (success) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center space-y-4">
        <div className="text-5xl">🎉</div>
        <h1 className="text-2xl font-bold text-white">Welcome to Pro!</h1>
        <p className="text-text-secondary">Your subscription is now active.</p>
        <a
          href="/tasks"
          className="inline-block mt-4 rounded-xl bg-primary px-6 py-3 font-semibold text-white hover:bg-primary/90">
          Get started
        </a>
      </div>
    );
  }

  if (userIsLifetime) {
    return (
      <div className="max-w-lg mx-auto py-8 md:py-12 space-y-8">
        <div className="text-center space-y-3">
          <span className="inline-block rounded-md border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-bold tracking-widest text-primary uppercase">
            Lifetime
          </span>
          <h1 className="text-2xl font-bold text-white">You're a lifetime member</h1>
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
        <a
          href="/"
          className="block w-full rounded-xl bg-primary py-4 font-bold text-white text-center hover:bg-primary/90 transition">
          Go to app
        </a>
      </div>
    );
  }

  if (userIsRecurringPro) {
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

  const packages = offerings?.current?.availablePackages ?? [];

  return (
    <div className="max-w-lg mx-auto py-8 md:py-12 space-y-8">
      <div className="text-center space-y-3">
        <span className="inline-block rounded-md border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-bold tracking-widest text-primary uppercase">
          Pro
        </span>
        <h1 className="text-2xl font-bold text-white">Unlock ScopedIn Pro</h1>
        <p className="text-text-secondary text-sm">
          Deeper insights, powerful tools, and total control over your productivity.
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

      {loading ? (
        <div className="text-center text-text-muted text-sm py-8">Loading pricing…</div>
      ) : error && packages.length === 0 ? (
        <div className="text-center text-danger text-sm py-4">{error}</div>
      ) : (
        <div className="space-y-3">
          {packages.map((pkg) => {
            const isAnnual = pkg.identifier.includes('annual');
            const isLifetime = pkg.identifier.includes('lifetime');
            const label = isLifetime ? 'Lifetime' : isAnnual ? 'Annual' : 'Monthly';
            const sublabel = isLifetime ? 'one-time' : isAnnual ? 'per year' : 'per month';
            const badge = isAnnual ? 'Best value' : isLifetime ? 'Limited offer' : null;
            const selected = selectedPkg?.identifier === pkg.identifier;

            return (
              <button
                key={pkg.identifier}
                type="button"
                onClick={() => setSelectedPkg(pkg)}
                className={`w-full flex items-center justify-between rounded-xl border px-4 py-3.5 transition ${
                  selected
                    ? 'border-primary bg-primary/10'
                    : 'border-border bg-background-secondary hover:border-border-light'
                }`}>
                <div className="flex items-center gap-3">
                  <div
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      selected ? 'border-primary' : 'border-text-muted'
                    }`}>
                    {selected && <div className="w-2 h-2 rounded-full bg-primary" />}
                  </div>
                  <div className="text-left">
                    <p className={`text-sm font-semibold ${selected ? 'text-white' : 'text-text-secondary'}`}>
                      {label}
                    </p>
                    <p className="text-xs text-text-muted">{sublabel}</p>
                  </div>
                </div>
                <div className="text-right space-y-1">
                  {badge && (
                    <span className="block text-xs font-semibold text-success">{badge}</span>
                  )}
                  <span className={`text-sm font-bold ${selected ? 'text-white' : 'text-text-secondary'}`}>
                    {pkg.webBillingProduct?.currentPrice?.formattedPrice ??
                      pkg.rcBillingProduct?.currentPrice?.formattedPrice ??
                      '—'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {error && packages.length > 0 && (
        <p className="text-danger text-sm text-center">{error}</p>
      )}

      {userId ? (
        <button
          type="button"
          onClick={handlePurchase}
          disabled={purchasing || !selectedPkg}
          className="w-full rounded-xl bg-primary py-4 font-bold text-white hover:bg-primary/90 disabled:opacity-50 transition">
          {purchasing
            ? 'Processing…'
            : selectedPkg
              ? `Subscribe · ${
                  selectedPkg.webBillingProduct?.currentPrice?.formattedPrice ??
                  selectedPkg.rcBillingProduct?.currentPrice?.formattedPrice ??
                  ''
                }`
              : 'Subscribe'}
        </button>
      ) : (
        <a
          href="/login"
          className="block w-full rounded-xl bg-primary py-4 font-bold text-white text-center hover:bg-primary/90 transition">
          Sign in to subscribe
        </a>
      )}

      <p className="text-xs text-text-muted text-center leading-relaxed">
        Subscriptions renew automatically. Cancel anytime in your account settings. By subscribing
        you agree to our Terms of Service and Privacy Policy.
      </p>
    </div>
  );
}
