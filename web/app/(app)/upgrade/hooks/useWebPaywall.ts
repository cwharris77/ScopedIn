// web/app/(app)/upgrade/hooks/useWebPaywall.ts
'use client';

import { useCallback, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@shared/hooks/useProfile';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { configureRevenueCatWeb, getWebCustomerInfo } from '@/lib/revenuecat';
import { isLifetime as checkIsLifetime } from '@shared/utils/tierGating';
import { logger } from '@shared/utils';
import type { Offerings, Package } from '@revenuecat/purchases-js';

export interface WebPaywallState {
  // View routing
  success: boolean;
  userIsLifetime: boolean;
  userIsRecurringPro: boolean;
  // Manage view
  managementUrl: string | null;
  expiresAt: string | null;
  // Purchase view
  packages: Package[];
  selectedPkg: Package | null;
  setSelectedPkg: (pkg: Package) => void;
  loading: boolean;
  purchasing: boolean;
  error: string | null;
  userId: string | null;
  handlePurchase: () => Promise<void>;
}

export function useWebPaywall(): WebPaywallState {
  const { session } = useAuth();
  const userId = session?.user?.id ?? null;
  const { tier, profile, loading: profileLoading } = useProfile();
  const expiresAt = profile?.subscription_expires_at ?? null;
  const userIsLifetime = checkIsLifetime(tier, expiresAt);
  const userIsRecurringPro = tier === 'pro' && !userIsLifetime;

  const searchParams = useSearchParams();
  const [offerings, setOfferings] = useState<Offerings | null>(null);
  const [selectedPkg, setSelectedPkg] = useState<Package | null>(null);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(() => searchParams.get('success') === 'true');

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

  // Note: userId may be null if auth hasn't resolved yet — this is intentional.
  // Do not add userId as a reactive dependency; RC is configured once at mount.
  useMountEffect(() => {
    const rc = configureRevenueCatWeb(userId);
    if (!rc) {
      setError(
        'RevenueCat is not configured. Set NEXT_PUBLIC_REVENUECAT_API_KEY to your Web Billing Public API key.',
      );
      setLoading(false);
      return;
    }
    rc.getOfferings()
      .then((o) => {
        setOfferings(o);
        if (!o.current?.availablePackages?.length) {
          setError(
            'No offerings configured. In RevenueCat: add Web Billing products to entitlements and offerings.',
          );
        }
        const annual = o.current?.availablePackages.find((p) => p.identifier.includes('annual'));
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
      if (err.errorCode !== 1) {
        setError(err.message ?? 'Purchase failed. Please try again.');
      }
    } finally {
      setPurchasing(false);
    }
  }, [selectedPkg, userId]);

  return {
    success,
    userIsLifetime,
    userIsRecurringPro,
    managementUrl,
    expiresAt,
    packages: offerings?.current?.availablePackages ?? [],
    selectedPkg,
    setSelectedPkg,
    loading,
    purchasing,
    error,
    userId,
    handlePurchase,
  };
}
