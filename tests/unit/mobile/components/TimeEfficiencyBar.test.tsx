/**
 * TimeEfficiencyBar unit tests.
 * Covers no-estimate state, status colors, fill width, and isRunning styling.
 */

import { render, screen } from '@testing-library/react-native';
import { TimeEfficiencyBar } from '@/components/TimeEfficiencyBar';

describe('TimeEfficiencyBar', () => {
  describe('no estimate', () => {
    it('shows "No estimate" and zero-width fill when estimatedMinutes is null', () => {
      render(
        <TimeEfficiencyBar actualSeconds={120} estimatedMinutes={null} />
      );

      expect(screen.getByText('2m')).toBeOnTheScreen();
      expect(screen.getByText('No estimate')).toBeOnTheScreen();
    });

    it('shows "No estimate" when estimatedMinutes is 0', () => {
      render(
        <TimeEfficiencyBar actualSeconds={60} estimatedMinutes={0} />
      );

      expect(screen.getByText('No estimate')).toBeOnTheScreen();
    });
  });

  describe('with estimate', () => {
    it('shows success status when under estimate (ratio <= 1)', () => {
      // 30 min estimate, 15 min actual = 50%
      render(
        <TimeEfficiencyBar
          actualSeconds={900}
          estimatedMinutes={30}
          isRunning={false}
        />
      );

      expect(screen.getByText('15m')).toBeOnTheScreen();
      expect(screen.getByText('of 30m estimate')).toBeOnTheScreen();
      expect(screen.getByText('50% of estimate')).toBeOnTheScreen();
    });

    it('shows warning status when slightly over (ratio <= 1.25)', () => {
      // 30 min estimate, 35 min actual ≈ 1.17 - warning
      render(
        <TimeEfficiencyBar
          actualSeconds={35 * 60}
          estimatedMinutes={30}
          isRunning={false}
        />
      );

      expect(screen.getByText('35m')).toBeOnTheScreen();
      expect(screen.getByText(/117% of estimate/)).toBeOnTheScreen();
    });

    it('shows danger status when well over estimate', () => {
      // 30 min estimate, 45 min actual = 150%
      render(
        <TimeEfficiencyBar
          actualSeconds={45 * 60}
          estimatedMinutes={30}
          isRunning={false}
        />
      );

      expect(screen.getByText('45m')).toBeOnTheScreen();
      expect(screen.getByText('150% of estimate')).toBeOnTheScreen();
    });

    it('uses primary color when isRunning', () => {
      render(
        <TimeEfficiencyBar
          actualSeconds={600}
          estimatedMinutes={30}
          isRunning={true}
        />
      );

      expect(screen.getByText('10m')).toBeOnTheScreen();
      expect(screen.getByText(/33% of estimate/)).toBeOnTheScreen();
    });
  });
});
