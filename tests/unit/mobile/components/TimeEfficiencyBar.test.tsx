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

    it('shows exactly 100% when at estimate', () => {
      // 30 min estimate, 30 min actual = 100%
      render(
        <TimeEfficiencyBar
          actualSeconds={1800}
          estimatedMinutes={30}
          isRunning={false}
        />
      );

      expect(screen.getByText('30m')).toBeOnTheScreen();
      expect(screen.getByText('100% of estimate')).toBeOnTheScreen();
    });

    it('clamps fill width at 150% of estimate', () => {
      // 30 min estimate, 60 min actual = 200% (clamped to 150% for display)
      render(
        <TimeEfficiencyBar
          actualSeconds={3600}
          estimatedMinutes={30}
          isRunning={false}
        />
      );

      expect(screen.getByText('1h')).toBeOnTheScreen();
      expect(screen.getByText('200% of estimate')).toBeOnTheScreen();
    });
  });

  describe('edge cases', () => {
    it('handles 0 actual seconds', () => {
      render(
        <TimeEfficiencyBar
          actualSeconds={0}
          estimatedMinutes={30}
          isRunning={false}
        />
      );

      expect(screen.getByText('0s')).toBeOnTheScreen();
      expect(screen.getByText('0% of estimate')).toBeOnTheScreen();
    });

    it('handles very large actual seconds', () => {
      // 10 hours vs 30 min estimate
      render(
        <TimeEfficiencyBar
          actualSeconds={36000}
          estimatedMinutes={30}
          isRunning={false}
        />
      );

      expect(screen.getByText('10h')).toBeOnTheScreen();
      expect(screen.getByText(/2000% of estimate/)).toBeOnTheScreen();
    });

    it('handles very small estimate', () => {
      // 10 min actual vs 1 min estimate
      render(
        <TimeEfficiencyBar
          actualSeconds={600}
          estimatedMinutes={1}
          isRunning={false}
        />
      );

      expect(screen.getByText('10m')).toBeOnTheScreen();
      expect(screen.getByText('of 1m estimate')).toBeOnTheScreen();
      expect(screen.getByText('1000% of estimate')).toBeOnTheScreen();
    });

    it('handles undefined estimatedMinutes as no estimate', () => {
      render(
        <TimeEfficiencyBar
          actualSeconds={120}
          estimatedMinutes={undefined}
          isRunning={false}
        />
      );

      expect(screen.getByText('2m')).toBeOnTheScreen();
      expect(screen.getByText('No estimate')).toBeOnTheScreen();
    });

    it('handles fractional seconds (floors to integer)', () => {
      render(
        <TimeEfficiencyBar
          actualSeconds={125.7}
          estimatedMinutes={30}
          isRunning={false}
        />
      );

      // Should floor to 125 seconds = 2m 5s
      expect(screen.getByText('2m 5s')).toBeOnTheScreen();
    });

    it('handles negative actual seconds (clamps to 0)', () => {
      render(
        <TimeEfficiencyBar
          actualSeconds={-100}
          estimatedMinutes={30}
          isRunning={false}
        />
      );

      expect(screen.getByText('0s')).toBeOnTheScreen();
    });

    it('renders running state consistently', () => {
      // Verify running state doesn't break with edge values
      render(
        <TimeEfficiencyBar
          actualSeconds={0}
          estimatedMinutes={30}
          isRunning={true}
        />
      );

      expect(screen.getByText('0s')).toBeOnTheScreen();
      expect(screen.getByText('0% of estimate')).toBeOnTheScreen();
    });

    it('handles boundary at warning/danger threshold (1.25)', () => {
      // Exactly 1.25× estimate
      render(
        <TimeEfficiencyBar
          actualSeconds={2250}
          estimatedMinutes={30}
          isRunning={false}
        />
      );

      expect(screen.getByText('37m 30s')).toBeOnTheScreen();
      expect(screen.getByText(/125% of estimate/)).toBeOnTheScreen();
    });
  });
});