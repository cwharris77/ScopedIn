import React from 'react';
import { act, cleanup, render, screen, fireEvent } from '@testing-library/react-native';
import { SegmentPicker } from '@/components/SegmentPicker';

const options = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

describe('SegmentPicker', () => {
  const onChange = jest.fn();

  beforeEach(() => {
    jest.useFakeTimers();
    onChange.mockClear();
  });

  afterEach(() => {
    act(() => {
      jest.runOnlyPendingTimers();
    });
    cleanup();
    jest.useRealTimers();
  });

  it('renders all options', () => {
    render(<SegmentPicker options={options} value="week" onChange={onChange} />);

    expect(screen.getByText('Week')).toBeOnTheScreen();
    expect(screen.getByText('Month')).toBeOnTheScreen();
    expect(screen.getByText('Year')).toBeOnTheScreen();
  });

  it('calls onChange when option is clicked', () => {
    render(<SegmentPicker options={options} value="week" onChange={onChange} />);

    fireEvent.press(screen.getByText('Month'));

    expect(onChange).toHaveBeenCalledWith('month');
  });

  it('handles value not in options (falls back to first)', () => {
    render(<SegmentPicker options={options} value="other" onChange={onChange} />);
    expect(screen.getByText('Week')).toBeOnTheScreen();
    fireEvent.press(screen.getByText('Month'));
    expect(onChange).toHaveBeenCalledWith('month');
  });
});
