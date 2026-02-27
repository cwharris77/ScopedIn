/**
 * TaskCardActions behavioral tests.
 * The P2 fix moved taskId binding to the parent (TaskCardInner) via useCallback,
 * so TaskCardActions now receives zero-arg callbacks: onStart, onPause, onComplete.
 * React.memo wrapping means stable callbacks prevent unnecessary re-renders.
 */

jest.mock('@expo/vector-icons', () => ({
  Ionicons: 'Ionicons',
}));

import { render, screen, fireEvent } from '@testing-library/react-native';
import { TaskCardActions } from '@/components/TaskCard/TaskCardActions';

describe('TaskCardActions', () => {
  const onStart = jest.fn();
  const onPause = jest.fn();
  const onComplete = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('calls onStart when Start is pressed', () => {
    render(
      <TaskCardActions
        isRunning={false}
        onStart={onStart}
        onPause={onPause}
        onComplete={onComplete}
      />,
    );

    fireEvent.press(screen.getByText('Start'));

    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('calls onPause when Pause is pressed', () => {
    render(
      <TaskCardActions
        isRunning={true}
        onStart={onStart}
        onPause={onPause}
        onComplete={onComplete}
      />,
    );

    fireEvent.press(screen.getByText('Pause'));

    expect(onPause).toHaveBeenCalledTimes(1);
  });

  it('calls onComplete when Finish is pressed', () => {
    render(
      <TaskCardActions
        isRunning={false}
        onStart={onStart}
        onPause={onPause}
        onComplete={onComplete}
      />,
    );

    fireEvent.press(screen.getByText('Finish'));

    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('shows Pause button when running, Start button when not running', () => {
    const { rerender } = render(
      <TaskCardActions
        isRunning={false}
        onStart={onStart}
        onPause={onPause}
        onComplete={onComplete}
      />,
    );

    expect(screen.getByText('Start')).toBeOnTheScreen();
    expect(screen.queryByText('Pause')).toBeNull();

    rerender(
      <TaskCardActions
        isRunning={true}
        onStart={onStart}
        onPause={onPause}
        onComplete={onComplete}
      />,
    );

    expect(screen.getByText('Pause')).toBeOnTheScreen();
    expect(screen.queryByText('Start')).toBeNull();
  });
});
