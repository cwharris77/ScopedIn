import { logger } from '@shared/utils';
import { Platform } from 'react-native';
import Purchases from 'react-native-purchases';

const IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY;
const ANDROID_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;

/** Set to `true` to enable RevenueCat in __DEV__ (e.g. sandbox IAP testing). */
const REVENUECAT_DEV_ENABLED = process.env.EXPO_PUBLIC_REVENUECAT_DEV_ENABLED === 'true';

function getNativeApiKey(): string | undefined {
  return Platform.OS === 'ios' ? IOS_KEY : ANDROID_KEY;
}

/**
 * Native RevenueCat SDK is off in development by default (avoids emulator SSL / chain errors).
 * Set `EXPO_PUBLIC_REVENUECAT_DEV_ENABLED=true` to test purchases in a dev client.
 */
export function isRevenueCatEnabled(): boolean {
  if (Platform.OS === 'web') return false;
  if (__DEV__ && !REVENUECAT_DEV_ENABLED) return false;
  const apiKey = getNativeApiKey();
  return apiKey !== undefined && apiKey !== '';
}

export function initRevenueCat() {
  if (Platform.OS === 'web') return;
  if (__DEV__ && !REVENUECAT_DEV_ENABLED) {
    logger.info(
      'RevenueCat skipped in development (set EXPO_PUBLIC_REVENUECAT_DEV_ENABLED=true to enable)',
    );
    return;
  }
  const apiKey = getNativeApiKey();
  if (!apiKey) {
    logger.warn('RevenueCat not configured', {
      platform: Platform.OS,
      hasIosKey: !!IOS_KEY,
      hasAndroidKey: !!ANDROID_KEY,
    });
    return;
  }
  Purchases.configure({ apiKey });
}

export async function identifyRevenueCatUser(userId: string) {
  if (!isRevenueCatEnabled()) return;
  try {
    await Purchases.logIn(userId);
  } catch (e) {
    logger.warn('RevenueCat logIn failed', { errorSnapshot: e instanceof Error ? e : String(e) });
  }
}

export async function logoutRevenueCat() {
  if (!isRevenueCatEnabled()) return;
  try {
    await Purchases.logOut();
  } catch (e) {
    logger.warn('RevenueCat logOut failed', { errorSnapshot: e instanceof Error ? e : String(e) });
  }
}

export async function checkProEntitlement(): Promise<boolean> {
  if (!isRevenueCatEnabled()) return false;
  try {
    const info = await Purchases.getCustomerInfo();
    return info.entitlements.active['pro'] !== undefined;
  } catch (e) {
    logger.warn('RevenueCat getCustomerInfo failed', {
      errorSnapshot: e instanceof Error ? e : String(e),
    });
    return false;
  }
}
