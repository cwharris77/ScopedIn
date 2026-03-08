import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: "jsdom",
    include: [
      "tests/unit/web/**/*.test.{ts,tsx}",
      "tests/unit/shared/**/*.test.{ts,tsx}",
      "tests/unit/mobile/services/**/*.test.{ts,tsx}",
      "tests/unit/mobile/utils/**/*.test.{ts,tsx}",
      "tests/integration/**/*.test.{ts,tsx}",
    ],
    setupFiles: ["tests/setup.ts"],
    css: false,
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      reportsDirectory: "./coverage/vitest",
      include: [
        "shared/constants/colors.ts",
        "shared/constants/completionReasons.ts",
        "shared/constants/tasks.ts",
        "shared/hooks/useGoals.tsx",
        "shared/services/**/*.ts",
        "shared/utils/accuracy.ts",
        "shared/utils/dateRange.ts",
        "shared/utils/logger.ts",
        "shared/utils/time.ts",
        "shared/utils/trends.ts",
        "shared/utils/weeklyDigest.ts",
        "shared/validation/**/*.ts",
        "web/components/CollapsibleAllTimeStats.tsx",
        "web/components/FilterBar.tsx",
        "web/components/GoalCards.tsx",
        "web/components/MilestoneCallouts.tsx",
        "web/components/SegmentPicker.tsx",
        "web/components/StatsCards.tsx",
        "web/components/TaskCard.tsx",
        "web/components/TaskFormFields.tsx",
      ],
      // Excluded from collection: web/lib/supabase, web/components/ui (Radix)
      exclude: ["node_modules/", "tests/", "**/*.d.ts"],
      thresholds: {
        statements: 89,
        branches: 69,
        functions: 82,
        lines: 91,
      },
    },
  },
  resolve: {
    alias: {
      "@/": path.resolve(__dirname, "web") + "/",
      "@shared/": path.resolve(__dirname, "shared") + "/",
    },
  },
});