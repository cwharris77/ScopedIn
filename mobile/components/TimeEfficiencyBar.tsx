import { Colors } from '@/constants/colors';
import { getTimeEfficiencyStatus, minutesToDisplay, secondsToDisplay } from '@shared/utils/time';
import { StyleSheet, Text, View } from 'react-native';

const STATUS_COLORS: Record<string, string> = {
  success: Colors.success,
  warning: Colors.warning,
  danger: Colors.danger,
};

type Props = {
  actualSeconds: number;
  estimatedMinutes: number | null | undefined;
  isRunning?: boolean;
};

/**
 * Render a visual bar showing elapsed time relative to an optional time estimate.
 *
 * When `estimatedMinutes` is not provided or not greater than zero, displays the elapsed time, a "No estimate" label, and an empty progress fill. When an estimate is provided, displays the elapsed time, an "of X estimate" label, a progress fill and 100% marker representing time used relative to the estimate, and a percentage label. Colors and fill adapt based on the computed time-efficiency status and the `isRunning` flag.
 *
 * @param actualSeconds - Elapsed time in seconds to display and compare against the estimate
 * @param estimatedMinutes - Optional estimated duration in minutes; when omitted or <= 0 the component shows "No estimate"
 * @param isRunning - Optional flag that forces highlight styling (e.g., primary color) while an activity is in progress
 * @returns A React element that renders the time-efficiency bar and its labels
 */
export function TimeEfficiencyBar({ actualSeconds, estimatedMinutes, isRunning }: Props) {
  const hasEstimate = Boolean(estimatedMinutes && estimatedMinutes > 0);

  if (!hasEstimate) {
    return (
      <View style={styles.container}>
        <View style={styles.labelRow}>
          <Text style={styles.elapsed}>{secondsToDisplay(actualSeconds)}</Text>
          <Text style={styles.target}>No estimate</Text>
        </View>
        <View style={styles.trackContainer}>
          <View style={[styles.fill, { width: '0%', backgroundColor: Colors.primary }]} />
        </View>
      </View>
    );
  }

  const { status, fillRatio, ratio } = getTimeEfficiencyStatus(actualSeconds, estimatedMinutes!);
  const color = STATUS_COLORS[status];
  const fillPct = `${Math.round(fillRatio * (100 / 1.5))}%` as `${number}%`;
  const pctLabel = `${Math.round(ratio * 100)}% of estimate`;

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={[styles.elapsed, { color: isRunning ? Colors.primary : color }]}>
          {secondsToDisplay(actualSeconds)}
        </Text>
        <Text style={styles.target}>of {minutesToDisplay(estimatedMinutes!)} estimate</Text>
      </View>
      <View style={styles.trackContainer}>
        <View
          style={[
            styles.fill,
            { width: fillPct, backgroundColor: isRunning ? Colors.primary : color },
          ]}
        />
        {/* 100% marker line */}
        <View style={styles.marker} />
      </View>
      <Text style={[styles.pctLabel, { color: isRunning ? Colors.textMuted : color }]}>
        {pctLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  elapsed: {
    fontSize: 28,
    fontWeight: '800',
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  target: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  trackContainer: {
    height: 8,
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 4,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 4,
  },
  marker: {
    position: 'absolute',
    // positioned at 66.7% of track width = 100% of estimate (since max display is 150%)
    left: '66.7%',
    top: 0,
    bottom: 0,
    width: 1,
    backgroundColor: Colors.border,
  },
  pctLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
    letterSpacing: 0.5,
  },
});
