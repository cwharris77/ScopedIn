import Purchases from 'react-native-purchases';
import { Platform } from 'react-native';
import { logger } from '@shared/utils';

const IOS_KEY = process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY;
const ANDROID_KEY = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY;

export function initRevenueCat() {
  if (Platform.OS === 'web') return;
  const apiKey = Platform.OS === 'ios' ? IOS_KEY : ANDROID_KEY;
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
  if (Platform.OS === 'web') return;
  try {
    await Purchases.logIn(userId);
  } catch (e) {
    logger.warn('RevenueCat logIn failed', { errorSnapshot: e instanceof Error ? e : String(e) });
  }
}

export async function logoutRevenueCat() {
  if (Platform.OS === 'web') return;
  try {
    await Purchases.logOut();
  } catch (e) {
    logger.warn('RevenueCat logOut failed', { errorSnapshot: e instanceof Error ? e : String(e) });
  }
}

export async function checkProEntitlement(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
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
