import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CollapsibleAllTimeStats } from '@/components/CollapsibleAllTimeStats';
import { mockTask } from '../../../helpers/fixtures';
import { vi } from 'vitest';

const mockUseTasks = vi.hoisted(() => vi.fn());
vi.mock('@shared/hooks/useTasks', () => ({
  useTasks: mockUseTasks,
}));

describe('CollapsibleAllTimeStats', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns null when no completed tasks', () => {
    mockUseTasks.mockReturnValue({ tasks: [] });
    const { container } = render(<CollapsibleAllTimeStats />);
    expect(container.firstChild).toBeNull();
  });

  it('renders expanded by default with All-time label and StatsCards', () => {
    mockUseTasks.mockReturnValue({
      tasks: [
        mockTask({
          id: '1',
          status: 'completed',
          estimated_minutes: 30,
          actual_seconds: 1800,
          completed_at: new Date().toISOString(),
        }),
      ],
    });
    render(<CollapsibleAllTimeStats />);

    expect(screen.getByText('All-time')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('collapses when header is clicked', async () => {
    const user = userEvent.setup();
    mockUseTasks.mockReturnValue({
      tasks: [
        mockTask({
          id: '1',
          status: 'completed',
          estimated_minutes: 30,
          actual_seconds: 1800,
          completed_at: new Date().toISOString(),
        }),
      ],
    });
    render(<CollapsibleAllTimeStats />);

    await user.click(screen.getByText('All-time'));

    expect(screen.queryByText('1')).not.toBeInTheDocument();
  });

  it('expands again when header is clicked a second time', async () => {
    const user = userEvent.setup();
    mockUseTasks.mockReturnValue({
      tasks: [
        mockTask({
          id: '1',
          status: 'completed',
          estimated_minutes: 30,
          actual_seconds: 1800,
          completed_at: new Date().toISOString(),
        }),
      ],
    });
    render(<CollapsibleAllTimeStats />);

    await user.click(screen.getByText('All-time'));
    await user.click(screen.getByText('All-time'));

    expect(screen.getByText('1')).toBeInTheDocument();
  });
});
