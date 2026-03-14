import { Colors } from '@/constants/colors';
import { QueryProvider } from '@/components/QueryProvider';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ProjectsProvider } from '@/contexts/ProjectsContext';
import { TagsProvider } from '@/contexts/TagsContext';
import { TaskTagsProvider } from '@/contexts/TaskTagsContext';
import { TasksProvider, useTasks } from '@/contexts/TasksContext';
import { OnboardingProvider } from '@/contexts/OnboardingContext';
import { OnboardingOverlay } from '@/components/onboarding/OnboardingOverlay';
import { posthog } from '@/lib/posthog';
import { ForceUpdateModal } from '@/components/ForceUpdateModal';
import { OTASplashOverlay } from '@/components/OTASplashOverlay';
import { toastConfig } from '@/components/ToastConfig';
import { useForceUpdate } from '@/hooks/useForceUpdate';
import { useOTAUpdate } from '@/hooks/useOTAUpdate';
import { useSyncStatus } from '@/hooks/useSyncStatus';
import {
  addNotificationResponseListener,
  setupNotificationCategories,
  setupNotificationHandler,
} from '@/notifications/setup';
import { registerIdleNudgeTask } from '@/hooks/useNudgeNotifications';
import * as Notifications from 'expo-notifications';
import Toast from 'react-native-toast-message';
import { Platform, Animated, StyleSheet } from 'react-native';
// @logtail/browser uses fetch transport; compatible with RN (unlike Node which uses http)
import { Logtail } from '@logtail/browser';
import { ReactNativeGrabRoot } from 'react-native-grab';
import * as Application from 'expo-application';
import * as Sentry from '@sentry/react-native';
import { logger } from '@shared/utils';
import { Stack, useGlobalSearchParams, usePathname, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { PostHogProvider } from 'posthog-react-native';
import React, { useEffect, useRef, useState } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import '../global.css';

const appVersion = Application.nativeApplicationVersion ?? '0.0.0';
const buildNumber = Application.nativeBuildVersion;

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  release: `com.cwharris77.ScopedIn@${appVersion}`,
  dist: buildNumber ?? undefined,
  tracesSampleRate: 1.0,
  debug: false,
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

function AuthAwareOnboarding({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  if (!session) return <>{children}</>;
  return (
    <OnboardingProvider>
      {children}
      <OnboardingOverlay />
    </OnboardingProvider>
  );
}

function RootLayoutNav() {
  const { session, loading } = useAuth();
  const { updateRequired, openStore } = useForceUpdate();
  const { refetch: refetchTasks } = useTasks();
  useSyncStatus({ onSyncComplete: refetchTasks });
  const segments = useSegments();
  const path = usePathname();
  const params = useGlobalSearchParams();
  const router = useRouter();
  const previousPathname = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === '(tabs)' || segments[0] === '(screens)';
    const onAuthCallback = path.startsWith('/auth/callback');

    // Don't redirect if we're on the auth callback page
    if (onAuthCallback) return;

    if (!session && inAuthGroup) {
      // Redirect to sign-in if not authenticated
      router.replace('/auth');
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
          $set: {
            email: session.user.email ?? null,
            app_version: appVersion,
            ...(buildNumber && { build_number: buildNumber }),
          },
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
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.background },
        }}>
        <Stack.Screen name="auth" options={{ title: 'Sign In' }} />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="(screens)" />
      </Stack>
      {updateRequired && <ForceUpdateModal onUpdate={openStore} />}
    </>
  );
}

function RootLayout() {
  const { status: otaStatus, ready: otaReady } = useOTAUpdate();
  const overlayOpacity = useRef(new Animated.Value(1)).current;
  const [showOverlay, setShowOverlay] = useState(true);

  // Dismiss the native splash immediately and let our overlay take over
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);

  // Notifications: setup handler, categories, response listener, idle nudge task
  useEffect(() => {
    if (Platform.OS === 'web') return;

    setupNotificationHandler();
    setupNotificationCategories().catch((e) =>
      console.warn('Failed to setup notification categories:', e)
    );

    const removeResponseListener = addNotificationResponseListener();

    registerIdleNudgeTask().catch((e) => console.warn('Failed to register idle nudge task:', e));

    Notifications.requestPermissionsAsync().catch((e) =>
      console.warn('Failed to request notification permissions:', e)
    );

    return () => {
      removeResponseListener();
    };
  }, []);

  // Fade out our overlay once OTA check is complete
  useEffect(() => {
    if (otaReady) {
      Animated.timing(overlayOpacity, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setShowOverlay(false);
      });
    }
  }, [otaReady, overlayOpacity]);

  return (
    <ReactNativeGrabRoot>
      <PostHogProvider
        client={posthog}
        autocapture={{
          captureScreens: false, // Manual screen tracking via usePathname
          captureTouches: true,
          propsToCapture: ['testID'],
        }}>
        <SafeAreaProvider>
          <QueryProvider>
            <AuthProvider>
              <TasksProvider>
                <ProjectsProvider>
                  <TagsProvider>
                    <TaskTagsProvider>
                      <AuthAwareOnboarding>
                        <RootLayoutNav />
                      </AuthAwareOnboarding>
                    </TaskTagsProvider>
                  </TagsProvider>
                </ProjectsProvider>
              </TasksProvider>
            </AuthProvider>
          </QueryProvider>
          <Toast config={toastConfig} />
        </SafeAreaProvider>
        {showOverlay && (
          <Animated.View
            style={[StyleSheet.absoluteFill, { opacity: overlayOpacity }]}
            pointerEvents={otaReady ? 'none' : 'box-only'}>
            <OTASplashOverlay downloading={otaStatus === 'downloading'} />
          </Animated.View>
        )}
      </PostHogProvider>
    </ReactNativeGrabRoot>
  );
}

export default Sentry.wrap(RootLayout);
