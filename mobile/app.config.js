const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

// TODO: Re-add "associatedDomains": ["applinks:scopedin.app"] when Apple Developer account is set up
// (Required for universal links; it triggers code-signing requirement for simulator builds)

const expoConfig = {
  name: 'ScopedIn',
  slug: 'ScopeIt',
  version: '1.0.0',
  scheme: 'scopedin',
  runtimeVersion: {
    policy: 'appVersion',
  },
  updates: {
    url: 'https://u.expo.dev/7b92695d-875e-4605-96f7-ebf53b72abc0',
    enabled: true,
    checkAutomatically: 'ON_LOAD',
    fallbackToCacheTimeout: 0,
  },
  web: {
    favicon: './assets/favicon.png',
  },
  experiments: {
    tsconfigPaths: true,
    reactCompiler: true,
  },
  plugins: [
    ['expo-router'],
    ['react-native-purchases', { apiKey: process.env.EXPO_PUBLIC_REVENUECAT_API_KEY }],
    ['expo-sqlite'],
    ['expo-background-task'],
    [
      'expo-notifications',
      {
        color: '#087f8c',
        defaultChannel: 'default',
      },
    ],
    [
      'expo-splash-screen',
      {
        image: './assets/icons/splash-icon-light.png',
        dark: './assets/icons/splash-icon-dark.png',
        resizeMode: 'contain',
        backgroundColor: '#087f8c',
      },
    ],
    [
      'expo-secure-store',
      {
        configureAndroidBackup: true,
        faceIDPermission: 'Allow $(PRODUCT_NAME) to access your Face ID biometric data.',
      },
    ],
    'expo-web-browser',
    [
      'react-native-android-widget',
      {
        widgets: [
          {
            name: 'Task',
            label: 'ScopedIn Task',
            minWidth: '320dp',
            minHeight: '120dp',
            targetCellWidth: 5,
            targetCellHeight: 2,
            description: 'View and control your active task',
            previewImage: './assets/widget-preview/task.png',
            updatePeriodMillis: 1800000,
          },
        ],
      },
    ],
  ],
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'light',
  splash: {
    image: './assets/icons/splash-icon-light.png',
    dark: './assets/icons/splash-icon-dark.png',
    resizeMode: 'contain',
    backgroundColor: '#087f8c',
  },
  assetBundlePatterns: ['**/*'],
  ios: {
    supportsTablet: true,
    icon: {
      dark: './assets/icons/ios-dark.png',
      light: './assets/icons/ios-light.png',
      tinted: './assets/icons/ios-tinted.png',
    },
    bundleIdentifier: 'com.cwharris77.ScopedIn',
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
    privacyManifests: {
      NSPrivacyAccessedAPITypes: [
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
          NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
        },
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp',
          NSPrivacyAccessedAPITypeReasons: ['C617.1'],
        },
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryDiskSpace',
          NSPrivacyAccessedAPITypeReasons: ['E174.1'],
        },
      ],
    },
  },
  android: {
    adaptiveIcon: {
      foregroundImage: './assets/icons/adaptive-icon.png',
      backgroundColor: '#087f8c',
    },
    package: 'com.cwharris77.ScopedIn',
    intentFilters: [
      {
        action: 'VIEW',
        autoVerify: true,
        data: [
          {
            scheme: 'https',
            host: 'scopedin.app',
            pathPrefix: '/auth/callback',
          },
        ],
        category: ['BROWSABLE', 'DEFAULT'],
      },
    ],
  },
  extra: {
    router: {},
    eas: {
      projectId: '7b92695d-875e-4605-96f7-ebf53b72abc0',
    },
    posthogApiKey: process.env.EXPO_PUBLIC_POSTHOG_KEY,
    posthogHost: process.env.EXPO_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com',
  },
  owner: 'cwharris77',
};

module.exports = {
  expo: expoConfig,
};
