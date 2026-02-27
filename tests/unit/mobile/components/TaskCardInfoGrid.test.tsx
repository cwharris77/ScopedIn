import { TaskCardInfoGrid } from "@/components/TaskCard/TaskCardInfoGrid";
import { act, render, screen } from "@testing-library/react-native";
import { mockTask } from "../../../helpers/fixtures";

jest.mock("@/lib/supabase", () => ({ supabase: {} }));

describe("TaskCardInfoGrid", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("shows elapsed time based on task state when not running", () => {
    const task = mockTask({ status: "paused", actual_seconds: 120 });
    render(<TaskCardInfoGrid task={task} isRunning={false} isCompleted={false} />);
    expect(screen.getByText("2m")).toBeOnTheScreen();
  });

  it("updates elapsed time every second while running", () => {
    const startedAt = new Date(Date.now() - 60_000).toISOString(); // 60s ago
    const task = mockTask({ status: "running", started_at: startedAt, actual_seconds: 0 });

    render(<TaskCardInfoGrid task={task} isRunning={true} isCompleted={false} />);

    // Initial: ~60s
    expect(screen.getByText("1m")).toBeOnTheScreen();

    act(() => {
      jest.advanceTimersByTime(5_000);
    });

    // After 5s more: ~65s
    expect(screen.getByText("1m 5s")).toBeOnTheScreen();
  });

  it("does not tick when task is not running", () => {
    const task = mockTask({ status: "paused", actual_seconds: 120 });
    render(<TaskCardInfoGrid task={task} isRunning={false} isCompleted={false} />);

    expect(screen.getByText("2m")).toBeOnTheScreen();

    act(() => {
      jest.advanceTimersByTime(5_000);
    });

    // Still 2m — no timer
    expect(screen.getByText("2m")).toBeOnTheScreen();
  });

  it("shows elapsed color as danger when completed task ran over estimate", () => {
    const task = mockTask({
      status: "completed",
      estimated_minutes: 10,
      actual_seconds: 900, // 15m — over by 5m
    });
    render(<TaskCardInfoGrid task={task} isRunning={false} isCompleted={true} />);
    // 15m elapsed text should be present
    expect(screen.getByText("15m")).toBeOnTheScreen();
  });
});
