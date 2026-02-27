/**
 * Tests for memoized task selector hooks.
 * These fail before useActiveTasks / useCompletedTasks are created in taskSelectors.ts.
 */

// Mock TasksContext before any imports so selectors use the mock
jest.mock("@/contexts/TasksContext", () => ({
  useTasks: jest.fn(),
}));
jest.mock("@/lib/supabase", () => ({ supabase: {} }));

import { useActiveTasks, useCompletedTasks } from "@/contexts/taskSelectors";
import { useTasks } from "@/contexts/TasksContext";
import { renderHook } from "@testing-library/react-native";
import { mockTask } from "../../../helpers/fixtures";

function mockTasksContext(tasks: ReturnType<typeof mockTask>[]) {
  (useTasks as jest.Mock).mockReturnValue({ tasks });
}

describe("useActiveTasks", () => {
  it("returns only non-completed tasks", () => {
    mockTasksContext([
      mockTask({ status: "pending" }),
      mockTask({ status: "running" }),
      mockTask({ status: "paused" }),
      mockTask({ status: "completed" }),
    ]);

    const { result } = renderHook(() => useActiveTasks());

    expect(result.current).toHaveLength(3);
    expect(result.current.every((t) => t.status !== "completed")).toBe(true);
  });

  it("returns empty array when all tasks are completed", () => {
    mockTasksContext([mockTask({ status: "completed" }), mockTask({ status: "completed" })]);

    const { result } = renderHook(() => useActiveTasks());

    expect(result.current).toHaveLength(0);
  });

  it("returns all tasks when none are completed", () => {
    mockTasksContext([mockTask({ status: "pending" }), mockTask({ status: "running" })]);

    const { result } = renderHook(() => useActiveTasks());

    expect(result.current).toHaveLength(2);
  });
});

describe("useCompletedTasks", () => {
  it("returns only completed tasks", () => {
    mockTasksContext([
      mockTask({ status: "pending" }),
      mockTask({ status: "completed" }),
      mockTask({ status: "completed" }),
    ]);

    const { result } = renderHook(() => useCompletedTasks());

    expect(result.current).toHaveLength(2);
    expect(result.current.every((t) => t.status === "completed")).toBe(true);
  });

  it("returns empty array when no tasks are completed", () => {
    mockTasksContext([mockTask({ status: "pending" }), mockTask({ status: "running" })]);

    const { result } = renderHook(() => useCompletedTasks());

    expect(result.current).toHaveLength(0);
  });
});
