/**
 * App entry point. Uses explicit require.context to avoid EXPO_ROUTER_APP_ROOT
 * env var issues in monorepo. Registers Expo Router and the Android widget task handler.
 */

// Suppress refresh_token_not_found from surfacing to user — Supabase throws when a stored
// refresh token is invalid/revoked; we handle this in AuthContext and sign out silently
import { registerRootComponent } from 'expo';
import { ExpoRoot } from 'expo-router';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { taskWidgetTaskHandler } from './widgets/taskWidgetTaskHandler';

const g =
  typeof globalThis !== 'undefined'
    ? globalThis
    : typeof global !== 'undefined'
      ? global
      : typeof window !== 'undefined'
        ? window
        : {};
if (typeof (g as { addEventListener?: unknown }).addEventListener === 'function') {
  (
    g as {
      addEventListener: (
        type: string,
        fn: (e: { reason?: unknown; preventDefault?: () => void }) => void
      ) => void;
    }
  ).addEventListener('unhandledrejection', (event) => {
    const err = event?.reason;
    const code =
      err && typeof err === 'object' && 'code' in err ? (err as { code?: string }).code : undefined;
    if (code === 'refresh_token_not_found') {
      event.preventDefault?.();
    }
  });
}

// Must be exported or Fast Refresh won't update the context
export function App() {
  // require.context is Metro-specific; TypeScript doesn't have types for it
  const ctx = (require as unknown as { context: (path: string) => unknown }).context('./app');
  return <ExpoRoot context={ctx as Parameters<typeof ExpoRoot>[0]['context']} />;
}

registerRootComponent(App);
registerWidgetTaskHandler(taskWidgetTaskHandler);
