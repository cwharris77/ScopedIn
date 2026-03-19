'use client';

import { Purchases, type CustomerInfo } from '@revenuecat/purchases-js';

const API_KEY = process.env.NEXT_PUBLIC_REVENUECAT_API_KEY;

let _configuredUserId: string | null = null;

export function configureRevenueCatWeb(userId: string): Purchases | null {
  if (!API_KEY) return null;
  // Reconfigure if user changed (e.g. sign out → sign in as different user)
  if (_configuredUserId !== userId) {
    Purchases.configure(API_KEY, userId);
    _configuredUserId = userId;
  }
  return Purchases.getSharedInstance();
}

export async function getWebCustomerInfo(userId: string): Promise<CustomerInfo | null> {
  try {
    const rc = configureRevenueCatWeb(userId);
    if (!rc) return null;
    return await rc.getCustomerInfo();
  } catch {
    return null;
  }
}

export async function checkWebProEntitlement(userId: string): Promise<boolean> {
  const info = await getWebCustomerInfo(userId);
  return info?.entitlements.active['pro'] !== undefined;
}
