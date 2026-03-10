/**
 * App entry point. Uses explicit require.context to avoid EXPO_ROUTER_APP_ROOT
 * env var issues in monorepo. Registers Expo Router and the Android widget task handler.
 */
import { registerRootComponent } from 'expo';
import { ExpoRoot } from 'expo-router';
import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { taskWidgetTaskHandler } from './widgets/taskWidgetTaskHandler';

// Must be exported or Fast Refresh won't update the context
export function App() {
  // require.context is Metro-specific; TypeScript doesn't have types for it
  const ctx = (require as unknown as { context: (path: string) => unknown }).context('./app');
  return <ExpoRoot context={ctx as Parameters<typeof ExpoRoot>[0]['context']} />;
}

registerRootComponent(App);
registerWidgetTaskHandler(taskWidgetTaskHandler);
