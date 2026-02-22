import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ProjectsProvider } from '@/contexts/ProjectsContext';
import { TagsProvider } from '@/contexts/TagsContext';
import { TaskTagsProvider } from '@/contexts/TaskTagsContext';
import { TasksProvider } from '@/contexts/TasksContext';
import { posthog } from '@/lib/posthog';
import { logger } from '@shared/utils';
import { Stack, usePathname, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { PostHogProvider } from 'posthog-react-native';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import '../global.css';

SplashScreen.setOptions({
  fade: true,
  duration: 500,
});

function RootLayoutNav() {
  const { session, loading } = useAuth();
  const segments = useSegments();
  const path = usePathname();
  const router = useRouter();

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

export default function RootLayout() {
  const inner = (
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
  );

  if (posthog) {
    return <PostHogProvider client={posthog}>{inner}</PostHogProvider>;
  }

  return inner;
}
