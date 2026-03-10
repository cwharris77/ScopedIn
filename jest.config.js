/** @type {import('jest').Config} */
module.exports = {
  preset: "jest-expo",
  testMatch: ["<rootDir>/tests/unit/mobile/**/*.test.{ts,tsx}"],
  moduleNameMapper: {
    "^@/(.*)$": "<rootDir>/mobile/$1",
    "^@shared/(.*)$": "<rootDir>/shared/$1",
  },
  transformIgnorePatterns: [
    "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg|@supabase/.*)",
  ],
  moduleDirectories: ["node_modules", "<rootDir>/node_modules", "<rootDir>/mobile/node_modules"],
  setupFilesAfterEnv: ["<rootDir>/tests/mobile-setup.ts"],
  collectCoverageFrom: [
    "mobile/components/Dropdown.tsx",
    "mobile/components/ErrorView.tsx",
    "mobile/components/FilterBar.tsx",
    "mobile/components/GoalCards.tsx",
    "mobile/components/Loading.tsx",
    "mobile/components/MilestoneCallouts.tsx",
    "mobile/components/PriorityPicker.tsx",
    "mobile/components/SegmentPicker.tsx",
    "mobile/components/TaskCard/**/*.tsx",
    "mobile/constants/layout.ts",
    "mobile/lib/cn.ts",
    "mobile/services/**/*.ts",
    "mobile/utils/authErrors.ts",
  ],
  coveragePathIgnorePatterns: [
    "node_modules",
    "mobile/app",
    "mobile/contexts",
    "mobile/hooks",
    "mobile/lib/supabase.ts",
    "mobile/lib/posthog.ts",
  ],
  coverageDirectory: "coverage/jest",
  coverageReporters: ["text", "json", "html"],
  coverageThreshold: {
    global: {
      statements: 80,
      branches: 52,
      functions: 75,
      lines: 80,
    },
  },
};
