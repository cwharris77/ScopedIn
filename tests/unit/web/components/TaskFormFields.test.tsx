import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TaskFormFields } from '@/components/TaskFormFields';
import { mockTag } from '../../../helpers/fixtures';
import { vi } from 'vitest';
import { TaskPriority } from '@shared/constants';

vi.mock('@/components/TagCreatePopover', () => ({
  TagCreatePopover: ({ onTagCreated }: { onTagCreated: (tag: { id: string; name: string; color?: string }) => void }) => (
    <button
      type="button"
      data-testid="tag-create-popover"
      onClick={() => onTagCreated({ id: 'new-1', name: 'NewTag', color: '#087f8c' })}>
      TagCreatePopover
    </button>
  ),
}));

const defaultProps = {
  tags: [mockTag({ id: 't1', name: 'Work' }), mockTag({ id: 't2', name: 'Personal' })],
  selectedTagIds: new Set<string>(),
  onTagsChange: vi.fn(),
  onSelectedTagIdsChange: vi.fn(),
  priority: TaskPriority.low,
  onPriorityChange: vi.fn(),
  hoursStr: '0',
  onHoursChange: vi.fn(),
  minutesStr: '30',
  onMinutesChange: vi.fn(),
};

describe('TaskFormFields', () => {
  beforeEach(() => vi.clearAllMocks());

  it('renders Tags label and tag buttons', () => {
    render(<TaskFormFields {...defaultProps} />);
    expect(screen.getByText('Tags')).toBeInTheDocument();
    expect(screen.getByText('Work')).toBeInTheDocument();
    expect(screen.getByText('Personal')).toBeInTheDocument();
  });

  it('renders Priority buttons (Low, Medium, High)', () => {
    render(<TaskFormFields {...defaultProps} />);
    expect(screen.getByText('Priority')).toBeInTheDocument();
    expect(screen.getByText('low')).toBeInTheDocument();
    expect(screen.getByText('medium')).toBeInTheDocument();
    expect(screen.getByText('high')).toBeInTheDocument();
  });

  it('renders Estimated Duration inputs (Hours, Minutes, Seconds)', () => {
    render(<TaskFormFields {...defaultProps} />);
    expect(screen.getByText('Estimated Duration')).toBeInTheDocument();
    expect(screen.getByText('Hours')).toBeInTheDocument();
    expect(screen.getByText('Minutes')).toBeInTheDocument();
    expect(screen.getByText('Seconds')).toBeInTheDocument();
  });

  it('calls onSelectedTagIdsChange when tag is clicked', async () => {
    const user = userEvent.setup();
    const onSelectedTagIdsChange = vi.fn();
    render(
      <TaskFormFields
        {...defaultProps}
        onSelectedTagIdsChange={onSelectedTagIdsChange}
      />
    );

    await user.click(screen.getByText('Work'));
    expect(onSelectedTagIdsChange).toHaveBeenCalled();
  });

  it('calls onPriorityChange when priority button is clicked', async () => {
    const user = userEvent.setup();
    const onPriorityChange = vi.fn();
    render(<TaskFormFields {...defaultProps} onPriorityChange={onPriorityChange} />);

    await user.click(screen.getByText('medium'));
    expect(onPriorityChange).toHaveBeenCalledWith(TaskPriority.medium);
  });

  it('does not show Elapsed Time when showElapsedTime is false', () => {
    render(<TaskFormFields {...defaultProps} />);
    expect(screen.queryByText('Elapsed Time')).not.toBeInTheDocument();
  });

  it('shows Elapsed Time when showElapsedTime is true', () => {
    render(<TaskFormFields {...defaultProps} showElapsedTime />);
    expect(screen.getByText('Elapsed Time')).toBeInTheDocument();
  });

  it('calls onHoursChange on hours input change', async () => {
    const user = userEvent.setup();
    const onHoursChange = vi.fn();
    render(<TaskFormFields {...defaultProps} hoursStr="0" onHoursChange={onHoursChange} />);

    const hoursInput = screen.getAllByRole('textbox')[0];
    await user.type(hoursInput, '3');
    expect(onHoursChange).toHaveBeenLastCalledWith('3');
  });

  it('calls onMinutesChange when minutes input changes', async () => {
    const user = userEvent.setup();
    const onMinutesChange = vi.fn();
    render(<TaskFormFields {...defaultProps} minutesStr="0" onMinutesChange={onMinutesChange} />);

    const inputs = screen.getAllByRole('textbox');
    const minutesInput = inputs[1];
    await user.type(minutesInput, '30');
    expect(onMinutesChange).toHaveBeenCalled();
  });

  it('shows max value warning when total exceeds 10 hours', () => {
    render(
      <TaskFormFields
        {...defaultProps}
        hoursStr="10"
        minutesStr="30"
        secondsStr="0"
        durationError="10 is the max value. Consider breaking this into smaller tasks."
      />
    );
    expect(screen.getByText(/10 is the max value/)).toBeInTheDocument();
  });

  it('deselects tag when clicking selected tag', async () => {
    const user = userEvent.setup();
    const onSelectedTagIdsChange = vi.fn();
    render(
      <TaskFormFields
        {...defaultProps}
        selectedTagIds={new Set(['t1'])}
        onSelectedTagIdsChange={onSelectedTagIdsChange}
      />
    );

    await user.click(screen.getByText('Work'));
    expect(onSelectedTagIdsChange).toHaveBeenCalled();
  });

  it('calls onTagsChange and onSelectedTagIdsChange when TagCreatePopover creates tag', async () => {
    const user = userEvent.setup();
    const onTagsChange = vi.fn();
    const onSelectedTagIdsChange = vi.fn();
    render(
      <TaskFormFields
        {...defaultProps}
        onTagsChange={onTagsChange}
        onSelectedTagIdsChange={onSelectedTagIdsChange}
      />
    );

    await user.click(screen.getByTestId('tag-create-popover'));
    expect(onTagsChange).toHaveBeenCalledWith(
      expect.arrayContaining([
        expect.objectContaining({ id: 't1', name: 'Work' }),
        expect.objectContaining({ id: 't2', name: 'Personal' }),
        expect.objectContaining({ id: 'new-1', name: 'NewTag' }),
      ])
    );
    expect(onSelectedTagIdsChange).toHaveBeenCalledWith(new Set(['new-1']));
  });

  it('calls onSecondsChange on seconds input change', async () => {
    const onSecondsChange = vi.fn();
    render(
      <TaskFormFields
        {...defaultProps}
        secondsStr="0"
        onSecondsChange={onSecondsChange}
      />
    );

    const estSecondsInput = document.querySelector<HTMLInputElement>('[data-est-seconds]');
    fireEvent.change(estSecondsInput!, { target: { value: '45' } });
    expect(onSecondsChange).toHaveBeenCalledWith('45');
  });

  it('clamps hours on blur to 0-10', async () => {
    const user = userEvent.setup();
    const onHoursChange = vi.fn();
    render(
      <TaskFormFields
        {...defaultProps}
        hoursStr="99"
        onHoursChange={onHoursChange}
      />
    );

    const hoursInput = screen.getAllByRole('textbox')[0];
    await user.click(hoursInput);
    await user.tab();
    expect(onHoursChange).toHaveBeenLastCalledWith('10');
  });

  it('clamps minutes on blur using defaultMinutesPlaceholder when empty', async () => {
    const user = userEvent.setup();
    const onMinutesChange = vi.fn();
    render(
      <TaskFormFields
        {...defaultProps}
        minutesStr=""
        defaultMinutesPlaceholder="30"
        onMinutesChange={onMinutesChange}
      />
    );

    const inputs = screen.getAllByRole('textbox');
    const minutesInput = inputs[1];
    await user.click(minutesInput);
    await user.tab();
    expect(onMinutesChange).toHaveBeenLastCalledWith('30');
  });

  it('does not update minutes when typing value > 59', async () => {
    const user = userEvent.setup();
    const onMinutesChange = vi.fn();
    const { rerender } = render(
      <TaskFormFields
        {...defaultProps}
        minutesStr=""
        onMinutesChange={onMinutesChange}
      />
    );

    const inputs1 = screen.getAllByRole('textbox');
    await user.type(inputs1[1], '6');
    expect(onMinutesChange).toHaveBeenLastCalledWith('6');
    onMinutesChange.mockClear();
    rerender(
      <TaskFormFields
        {...defaultProps}
        minutesStr="6"
        onMinutesChange={onMinutesChange}
      />
    );
    const inputs2 = screen.getAllByRole('textbox');
    await user.type(inputs2[1], '0');
    expect(onMinutesChange).not.toHaveBeenCalledWith('60');
  });

  it('calls elapsed time handlers when showElapsedTime is true', async () => {
    const user = userEvent.setup();
    const onActualHoursChange = vi.fn();
    const onActualMinutesChange = vi.fn();
    const onActualSecondsChange = vi.fn();
    render(
      <TaskFormFields
        {...defaultProps}
        showElapsedTime
        actualHoursStr="0"
        actualMinutesStr="0"
        actualSecondsStr="0"
        onActualHoursChange={onActualHoursChange}
        onActualMinutesChange={onActualMinutesChange}
        onActualSecondsChange={onActualSecondsChange}
      />
    );

    const inputs = screen.getAllByRole('textbox');
    expect(inputs.length).toBeGreaterThanOrEqual(6);
    const [elapsedHours, elapsedMinutes, elapsedSeconds] = inputs.slice(3, 6);

    await user.type(elapsedHours, '2');
    expect(onActualHoursChange).toHaveBeenLastCalledWith('2');

    await user.type(elapsedMinutes, '30');
    expect(onActualMinutesChange).toHaveBeenCalled();

    fireEvent.change(elapsedSeconds, { target: { value: '15' } });
    expect(onActualSecondsChange).toHaveBeenCalledWith('15');
  });

  it('clamps elapsed hours on blur', async () => {
    const user = userEvent.setup();
    const onActualHoursChange = vi.fn();
    render(
      <TaskFormFields
        {...defaultProps}
        showElapsedTime
        actualHoursStr="15"
        onActualHoursChange={onActualHoursChange}
      />
    );

    const inputs = screen.getAllByRole('textbox');
    const elapsedHours = inputs[3];
    await user.click(elapsedHours);
    await user.tab();
    expect(onActualHoursChange).toHaveBeenLastCalledWith('10');
  });
});
