import * as Application from 'expo-application';
import PostHog from 'posthog-react-native';
import Constants from 'expo-constants';
import { logger } from '@shared/utils';

// Configuration loaded from app.config.js extras via expo-constants
// Environment variables are injected at build time in app.config.js
const apiKey = Constants.expoConfig?.extra?.posthogApiKey as string | undefined;
const host = (Constants.expoConfig?.extra?.posthogHost as string) || 'https://us.i.posthog.com';
const isPostHogConfigured = Boolean(apiKey);

if (__DEV__) {
  logger.info('[PostHog] config', {
    apiKey: apiKey ? 'SET' : 'NOT SET',
    host,
    isConfigured: isPostHogConfigured,
  });
}

/**
 * PostHog client instance for Expo.
 *
 * Configuration is loaded from app.config.js extras via expo-constants.
 * When the API key is not set, PostHog is disabled so no events are sent.
 *
 * @see https://posthog.com/docs/libraries/react-native
 */
export const posthog = new PostHog(apiKey || 'placeholder_key', {
  host,

  // Disable PostHog when API key is not configured or in dev
  disabled: !isPostHogConfigured || __DEV__,

  // Capture app lifecycle events (Installed, Opened, Backgrounded, etc.)
  captureAppLifecycleEvents: true,

  // Batch settings — optimise for battery life on mobile
  flushAt: 20,
  flushInterval: 10000,
  maxBatchSize: 100,
  maxQueueSize: 1000,

  // Feature flags
  preloadFeatureFlags: true,
  sendFeatureFlagEvent: true,
  featureFlagsRequestTimeoutMs: 10000,

  // Network
  requestTimeout: 10000,
  fetchRetryCount: 3,
  fetchRetryDelay: 3000,
});

// Register app version and build on every event — filter by version in PostHog dashboards
const appVersion = Application.nativeApplicationVersion ?? '0.0.0';
const buildNumber = Application.nativeBuildVersion;
posthog.register({
  app_version: appVersion,
  ...(buildNumber && { build_number: buildNumber }),
});

export const isPostHogEnabled = isPostHogConfigured;
