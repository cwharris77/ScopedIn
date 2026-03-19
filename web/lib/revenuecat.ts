'use client';

import { Purchases, type CustomerInfo } from '@revenuecat/purchases-js';
import { logger } from '@shared/utils';

const API_KEY = process.env.NEXT_PUBLIC_REVENUECAT_API_KEY;

let _configuredUserId: string | null = null;

const ANONYMOUS_USER_ID = '$RCAnonymousID:web-paywall';

export function configureRevenueCatWeb(userId: string | null): Purchases | null {
  if (!API_KEY) return null;
  const effectiveUserId = userId ?? ANONYMOUS_USER_ID;
  if (_configuredUserId !== effectiveUserId) {
    Purchases.configure(API_KEY, effectiveUserId);
    _configuredUserId = effectiveUserId;
  }
  return Purchases.getSharedInstance();
}

export async function getWebCustomerInfo(userId: string): Promise<CustomerInfo | null> {
  try {
    const rc = configureRevenueCatWeb(userId);
    if (!rc) return null;
    const info = await rc.getCustomerInfo();
    logger.info('[RevenueCat] getWebCustomerInfo', {
      userId,
      managementURL: info?.managementURL ?? null,
      entitlements: info?.entitlements?.active ? Object.keys(info.entitlements.active) : [],
    });
    return info;
  } catch (e) {
    logger.warn('RevenueCat getWebCustomerInfo failed', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
    return null;
  }
}

export async function checkWebProEntitlement(userId: string): Promise<boolean> {
  const info = await getWebCustomerInfo(userId);
  return info?.entitlements.active['pro'] !== undefined;
}
