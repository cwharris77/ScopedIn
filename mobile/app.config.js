const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

// TODO: Re-add "associatedDomains": ["applinks:scopedin.app"] to app.json when Apple Developer account is set up
// (Required for universal links; it triggers code-signing requirement for simulator builds)
const appJson = require('./app.json');

// Inject PostHog config from environment variables into app extras
// These are accessed at runtime via Constants.expoConfig?.extra
module.exports = {
  ...appJson,
  expo: {
    ...appJson.expo,
    extra: {
      ...appJson.expo.extra,
      posthogApiKey: process.env.EXPO_PUBLIC_POSTHOG_KEY,
      posthogHost: process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com',
    },
  },
};
