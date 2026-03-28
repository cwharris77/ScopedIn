import { TasksListView } from "@/components/TasksListView";
import { render, screen } from "@testing-library/react-native";
import { mockProject, mockTag, mockTask } from "../../../helpers/fixtures";

// Avoid rendering the full TaskCard tree
jest.mock("@/components/TaskCard", () => {
  const { Text } = require("react-native");
  return {
    TaskCard: ({ task }: { task: { name: string } }) => <Text>{task.name}</Text>,
  };
});

// FilterBar is visual only — not under test here
jest.mock("@/components/FilterBar", () => ({
  FilterBar: () => null,
}));

jest.mock("@/lib/supabase", () => ({ supabase: {} }));

const noop = () => {};

function buildProps(overrides = {}) {
  return {
    activeTasks: [],
    completedTasks: [],
    allTasksCount: 0,
    tags: [],
    projects: [],
    getTagsForTask: () => [] as ReturnType<typeof mockTag>[],
    projectMap: new Map(),
    selectedTagIds: new Set<string>(),
    selectedProjectIds: new Set<string>(),
    selectedPriorities: new Set<"low" | "medium" | "high">(),
    searchQuery: "",
    onSearchChange: noop,
    sortBy: "newest" as const,
    onTagToggle: noop,
    onProjectToggle: noop,
    onPriorityToggle: noop,
    onClearFilters: noop,
    onSortChange: noop,
    onViewModeChange: noop,
    onStart: noop,
    onPause: noop,
    onComplete: noop,
    onReopen: noop,
    onDelete: noop,
    ...overrides,
  };
}

describe("TasksListView", () => {
  it("shows empty state when there are no tasks", () => {
    render(<TasksListView {...buildProps()} />);
    expect(screen.getByText("Start with an estimate")).toBeOnTheScreen();
  });

  it("shows filtered-empty state when tasks exist but none match filter", () => {
    render(
      <TasksListView
        {...buildProps({
          allTasksCount: 3,
          activeTasks: [],
          completedTasks: [],
        })}
      />,
    );
    expect(screen.getByText("No tasks match filter")).toBeOnTheScreen();
  });

  it("renders active tasks under an Active section header", () => {
    const tasks = [mockTask({ name: "Task Alpha" }), mockTask({ name: "Task Beta" })];
    render(
      <TasksListView
        {...buildProps({ activeTasks: tasks, allTasksCount: 2 })}
      />,
    );

    expect(screen.getByText("Active")).toBeOnTheScreen();
    expect(screen.getByText("Task Alpha")).toBeOnTheScreen();
    expect(screen.getByText("Task Beta")).toBeOnTheScreen();
  });

  it("renders completed tasks under a Completed section header", () => {
    const completed = [
      mockTask({ name: "Done Task 1", status: "completed" }),
      mockTask({ name: "Done Task 2", status: "completed" }),
    ];
    render(
      <TasksListView
        {...buildProps({ completedTasks: completed, allTasksCount: 2 })}
      />,
    );

    expect(screen.getByText("Completed")).toBeOnTheScreen();
    expect(screen.getByText("Done Task 1")).toBeOnTheScreen();
    expect(screen.getByText("Done Task 2")).toBeOnTheScreen();
  });

  it("renders both active and completed tasks with their respective headers", () => {
    const active = [mockTask({ name: "Active Task" })];
    const completed = [mockTask({ name: "Completed Task", status: "completed" })];
    render(
      <TasksListView
        {...buildProps({ activeTasks: active, completedTasks: completed, allTasksCount: 2 })}
      />,
    );

    expect(screen.getByText("Active")).toBeOnTheScreen();
    expect(screen.getByText("Active Task")).toBeOnTheScreen();
    expect(screen.getByText("Completed")).toBeOnTheScreen();
    expect(screen.getByText("Completed Task")).toBeOnTheScreen();
  });

  it("shows task count in section header badges", () => {
    const active = [mockTask({ name: "A" }), mockTask({ name: "B" })];
    render(
      <TasksListView
        {...buildProps({ activeTasks: active, allTasksCount: 2 })}
      />,
    );
    expect(screen.getByText("2")).toBeOnTheScreen();
  });
});
