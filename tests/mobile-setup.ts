import "@testing-library/react-native/build/matchers/extend-expect";

// Mock expo-router
const mockRouter = {
  push: jest.fn(),
  back: jest.fn(),
  replace: jest.fn(),
};

jest.mock("expo-router", () => ({
  useRouter: jest.fn(() => mockRouter),
  useLocalSearchParams: jest.fn(() => ({})),
  Link: "Link",
}));

// Mock @expo/vector-icons
jest.mock("@expo/vector-icons", () => ({
  Ionicons: "Ionicons",
}));

// Mock react-native-safe-area-context
jest.mock("react-native-safe-area-context", () => {
  const { View } = require("react-native");
  return {
    SafeAreaView: View,
    SafeAreaProvider: View,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

// Mock expo-secure-store
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

// Mock expo-linking
jest.mock("expo-linking", () => ({
  createURL: jest.fn((path: string) => `scopeit://${path}`),
}));

// Mock useGoals so components that depend on it don't pull in Supabase/AuthContext
jest.mock("@shared/hooks/useGoals", () => ({
  useGoals: jest.fn(() => ({
    goals: [],
    loading: false,
    milestones: [],
    checkpoints: [],
    getLatestCheckpoint: jest.fn(),
    getStreakForGoal: jest.fn(),
    deactivateGoal: jest.fn(),
    refetch: jest.fn(),
    addGoal: jest.fn(),
    getCheckpointsForGoal: jest.fn(),
  })),
}));

jest.mock("@/contexts/ProjectsContext", () => ({
  useProjects: jest.fn(() => ({ projects: [] })),
}));

jest.mock("@/contexts/TagsContext", () => ({
  useTags: jest.fn(() => ({ tags: [] })),
}));

// Suppress NativeAnimatedHelper warning (handled by jest-expo or not needed in this version)
// jest.mock("react-native/Libraries/Animated/NativeAnimatedHelper");
