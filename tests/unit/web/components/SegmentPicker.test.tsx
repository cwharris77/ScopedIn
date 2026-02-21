import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { SegmentPicker } from '@/components/SegmentPicker';

const options = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

describe('SegmentPicker', () => {
  beforeEach(() => {
    // ResizeObserver is not available in jsdom
    vi.stubGlobal(
      'ResizeObserver',
      class ResizeObserver {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
        constructor(_callback: () => void) {
          // no-op; component calls updateIndicator before creating observer
        }
      }
    );
  });

  it('renders all options', () => {
    render(
      <SegmentPicker options={options} value="week" onChange={vi.fn()} />
    );

    expect(screen.getByText('Week')).toBeInTheDocument();
    expect(screen.getByText('Month')).toBeInTheDocument();
    expect(screen.getByText('Year')).toBeInTheDocument();
  });

  it('calls onChange when option is clicked', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <SegmentPicker options={options} value="week" onChange={onChange} />
    );

    await user.click(screen.getByText('Month'));

    expect(onChange).toHaveBeenCalledWith('month');
  });
});
