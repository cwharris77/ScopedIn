import { TimeByTagSection } from '@/app/(tabs)/_analytics/TimeByTagSection';
import { render, screen } from '@testing-library/react-native';

describe('TimeByTagSection', () => {
  it('shows empty state when there is no time data', () => {
    render(<TimeByTagSection entries={[]} />);

    expect(screen.getByText('Time by Tag')).toBeOnTheScreen();
    expect(screen.getByText('No time data available')).toBeOnTheScreen();
  });

  it('shows empty state when total minutes is zero', () => {
    render(
      <TimeByTagSection entries={[{ tagName: 'work', actualMinutes: 0 }]} />
    );

    expect(screen.getByText('No time data available')).toBeOnTheScreen();
  });

  it('renders tag rows with labels and percentages', () => {
    render(
      <TimeByTagSection
        entries={[
          { tagName: 'deep work', actualMinutes: 60 },
          { tagName: 'meetings', actualMinutes: 60 },
        ]}
      />
    );

    expect(screen.getByText('deep work')).toBeOnTheScreen();
    expect(screen.getByText('meetings')).toBeOnTheScreen();
    expect(screen.getAllByText('50%')).toHaveLength(2);
  });
});
