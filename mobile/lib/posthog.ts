import PostHog from 'posthog-react-native';

const POSTHOG_KEY = process.env.EXPO_PUBLIC_POSTHOG_KEY;

export const posthog = POSTHOG_KEY
  ? new PostHog(POSTHOG_KEY, {
      host: 'https://us.i.posthog.com',
    })
  : null;
