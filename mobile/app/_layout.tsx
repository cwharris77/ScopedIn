import * as Sentry from '@sentry/react-native';
import { Node as Logtail } from '@logtail/js';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ProjectsProvider } from '@/contexts/ProjectsContext';
import { TagsProvider } from '@/contexts/TagsContext';
import { TaskTagsProvider } from '@/contexts/TaskTagsContext';
import { TasksProvider } from '@/contexts/TasksContext';
import { posthog } from '@/lib/posthog';
import { logger } from '@shared/utils';
import { Stack, useGlobalSearchParams, usePathname, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { PostHogProvider } from 'posthog-react-native';
import { useEffect, useRef } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import '../global.css';

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 1.0,
  debug: __DEV__,
});

const logtail = process.env.EXPO_PUBLIC_BETTERSTACK_TOKEN
  ? new Logtail(process.env.EXPO_PUBLIC_BETTERSTACK_TOKEN)
  : null;

logger.addErrorReporter((error, context) => {
  Sentry.captureException(error, { extra: context });
  logtail?.error(error.message, { ...context, stack: error.stack });
});

SplashScreen.setOptions({
  fade: true,
  duration: 500,
});

function RootLayoutNav() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const path = usePathname();
  const params = useGlobalSearchParams();
  const router = useRouter();
  const previousPathname = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(tabs)' || segments[0] === '(screens)';
    const onAuthCallback = path.startsWith('/callback');

    // Don't redirect if we're on the auth callback page
    if (onAuthCallback) return;

    if (!session && inAuthGroup) {
      // Redirect to sign-in if not authenticated
      router.replace('/(auth)');
    } else if (session && !inAuthGroup) {
      // Redirect to app if authenticated
      router.replace('/(tabs)');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, loading, segments, path]);

  // Manual screen tracking for Expo Router
  // @see https://posthog.com/docs/libraries/react-native#screen-tracking
  useEffect(() => {
    if (posthog && previousPathname.current !== path) {
      posthog.screen(path, {
        previous_screen: previousPathname.current ?? null,
        ...params,
      });
      previousPathname.current = path;
    }
  }, [path, params]);

  // Identify the authenticated user in PostHog
  useEffect(() => {
    if (!loading && posthog) {
      if (session?.user) {
        posthog.identify(session.user.id, {
          $set: { email: session.user.email ?? null },
        });
      } else {
        posthog.reset();
      }
    }
  }, [session, loading]);

  useEffect(() => {
    if (posthog) {
      logger.addEventReporter((name, props) => {
        const safe =
          props && typeof props === 'object'
            ? Object.fromEntries(
                Object.entries(props).filter(
                  (entry): entry is [string, string | number | boolean | null] =>
                    entry[1] !== undefined
                )
              )
            : undefined;
        posthog!.capture(name, safe);
      });
      logger.info('Logger integration initialized on Mobile');
    }
  }, []);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(auth)" options={{ title: 'Sign In' }} />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="(screens)" />
    </Stack>
  );
}

function RootLayout() {
  return (
    <PostHogProvider
      client={posthog}
      autocapture={{
        captureScreens: false, // Manual screen tracking via usePathname
        captureTouches: true,
        propsToCapture: ['testID'],
      }}>
      <SafeAreaProvider>
        <AuthProvider>
          <TasksProvider>
            <ProjectsProvider>
              <TagsProvider>
                <TaskTagsProvider>
                  <RootLayoutNav />
                </TaskTagsProvider>
              </TagsProvider>
            </ProjectsProvider>
          </TasksProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </PostHogProvider>
  );
}

export default Sentry.wrap(RootLayout);
