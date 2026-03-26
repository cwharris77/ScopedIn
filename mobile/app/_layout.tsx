import { ForceUpdateModal } from '@/components/ForceUpdateModal';
import { OTASplashOverlay } from '@/components/OTASplashOverlay';
import { QueryProvider } from '@/components/QueryProvider';
import { toastConfig } from '@/components/ToastConfig';
import { Colors } from '@/constants/colors';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ProjectsProvider } from '@/contexts/ProjectsContext';
import { TagsProvider } from '@/contexts/TagsContext';
import { TaskTagsProvider } from '@/contexts/TaskTagsContext';
import { TasksProvider, useTasks } from '@/contexts/TasksContext';
import { OnboardingProvider } from '@/contexts/OnboardingContext';
import { OnboardingOverlay } from '@/components/onboarding/OnboardingOverlay';
import { useForceUpdate } from '@/hooks/useForceUpdate';
import { registerIdleNudgeTask } from '@/hooks/useNudgeNotifications';
import { useOTAUpdate } from '@/hooks/useOTAUpdate';
import { useSyncStatus } from '@/hooks/useSyncStatus';
import { posthog } from '@/lib/posthog';
import {
  addNotificationResponseListener,
  setupNotificationCategories,
  setupNotificationHandler,
} from '@/notifications/setup';
import type { ReactNode } from 'react';
import { Animated, Platform, StyleSheet } from 'react-native';
import Toast from 'react-native-toast-message';
// @logtail/browser uses fetch transport; compatible with RN (unlike Node which uses http)
import { initRevenueCat } from '@/lib/revenuecat';
import { Logtail } from '@logtail/browser';
import * as Sentry from '@sentry/react-native';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { logger } from '@shared/utils';
import * as Application from 'expo-application';
import { Stack, useGlobalSearchParams, usePathname, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { PostHogProvider } from 'posthog-react-native';
import { useRef, useState } from 'react';
import { ReactNativeGrabRoot } from 'react-native-grab';
import { SafeAreaProvider } from 'react-native-safe-area-context';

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

initRevenueCat();

SplashScreen.setOptions({
  fade: true,
  duration: 500,
});

function OTAOverlayFade({
  overlayOpacity,
  onComplete,
}: {
  overlayOpacity: Animated.Value;
  onComplete: () => void;
}) {
  useMountEffect(() => {
    Animated.timing(overlayOpacity, {
      toValue: 0,
      duration: 400,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onComplete();
    });
  });
  return null;
}

function RedirectTo({ target }: { target: string }) {
  const router = useRouter();
  useMountEffect(() => {
    router.replace(target);
  });
  return null;
}

function TasksProviderWithAuthKey({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  return <TasksProvider key={session?.user?.id ?? 'anon'}>{children}</TasksProvider>;
}

function ScreenTracker({ path, params }: { path: string; params: Record<string, unknown> }) {
  useMountEffect(() => {
    const safe =
      params && typeof params === 'object'
        ? Object.fromEntries(
            Object.entries(params).filter(
              (entry): entry is [string, string | number | boolean | null] => entry[1] !== undefined
            )
          )
        : undefined;
    posthog?.screen(path, safe);
  });
  return null;
}

function IdentifyTracker({
  session,
  appVersion,
  buildNumber,
}: {
  session: { user: { id: string; email?: string | null } } | null;
  appVersion: string;
  buildNumber: string | null;
}) {
  useMountEffect(() => {
    if (session?.user) {
      posthog?.identify(session.user.id, {
        $set: {
          email: session.user.email ?? null,
          app_version: appVersion,
          ...(buildNumber && { build_number: buildNumber }),
        },
      });
    } else {
      posthog?.reset();
    }
  });
  return null;
}

function RootLayoutNav() {
  const { session, loading, isPasswordRecovery } = useAuth();
  const { updateRequired, openStore } = useForceUpdate();
  const { refetch: refetchTasks } = useTasks();
  const { SyncManager } = useSyncStatus({
    onSyncComplete: () => {
      void refetchTasks(true);
    },
  });
  const segments = useSegments();
  const path = usePathname();
  const params = useGlobalSearchParams();

  useMountEffect(() => {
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
  });

  // Compute redirect target during render; RedirectTo runs it on mount
  let redirectTarget: string | null = null;
  if (!loading && !path.startsWith('/auth/callback')) {
    if (isPasswordRecovery && !path.startsWith('/auth/reset-password')) {
      redirectTarget = '/auth/reset-password';
    } else {
      const inAuthGroup = segments[0] === '(tabs)' || segments[0] === '(screens)';
      if (!session && inAuthGroup) redirectTarget = '/auth';
      else if (session && !inAuthGroup && !path.startsWith('/auth/reset-password'))
        redirectTarget = '/(tabs)';
    }
  }

  return (
    <>
      {SyncManager}
      {redirectTarget && <RedirectTo key={redirectTarget} target={redirectTarget} />}
      {posthog && <ScreenTracker key={path} path={path} params={params} />}
      {!loading && posthog && (
        <IdentifyTracker
          key={session?.user?.id ?? 'anon'}
          session={session}
          appVersion={appVersion}
          buildNumber={buildNumber}
        />
      )}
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
  useMountEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  });

  // Notifications: setup handler, categories, response listener, idle nudge task
  useMountEffect(() => {
    if (Platform.OS === 'web') return;

    setupNotificationHandler();
    setupNotificationCategories().catch((e) =>
      logger.warn('Failed to setup notification categories', {
        errorSnapshot: e instanceof Error ? e : String(e),
      })
    );

    const removeResponseListener = addNotificationResponseListener();

    registerIdleNudgeTask().catch((e) =>
      logger.warn('Failed to register idle nudge task', {
        errorSnapshot: e instanceof Error ? e : String(e),
      })
    );

    return () => {
      removeResponseListener();
    };
  });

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
              <TasksProviderWithAuthKey>
                <ProjectsProvider>
                  <TagsProvider>
                    <TaskTagsProvider>
                      <OnboardingProvider>
                        <RootLayoutNav />
                        <OnboardingOverlay />
                      </OnboardingProvider>
                    </TaskTagsProvider>
                  </TagsProvider>
                </ProjectsProvider>
              </TasksProviderWithAuthKey>
            </AuthProvider>
          </QueryProvider>
          <Toast config={toastConfig} />
        </SafeAreaProvider>
        {otaReady && (
          <OTAOverlayFade
            overlayOpacity={overlayOpacity}
            onComplete={() => setShowOverlay(false)}
          />
        )}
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
