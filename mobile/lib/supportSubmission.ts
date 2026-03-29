import { getSupportSubmissionUrl, SUPPORT_SITE_ORIGIN } from '@shared/constants/support';

/**
 * Base URL for the Next.js app (contact API). Override for local dev, e.g.
 * `EXPO_PUBLIC_WEB_APP_URL=http://192.168.x.x:3000`.
 */
const WEB_APP_ORIGIN =
  typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_WEB_APP_URL
    ? process.env.EXPO_PUBLIC_WEB_APP_URL.replace(/\/$/, '')
    : SUPPORT_SITE_ORIGIN;

export function getMobileSupportSubmissionUrl(): string {
  return getSupportSubmissionUrl(WEB_APP_ORIGIN);
}
