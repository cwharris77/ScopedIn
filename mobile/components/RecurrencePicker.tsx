import { Colors } from '@/constants/colors';
import {
  formatRecurrencePattern,
  RECURRENCE_INTERVALS,
  type RecurrenceInterval,
  type RecurrencePattern,
} from '@shared/validation/taskForm';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

const INTERVAL_LABELS: Record<RecurrenceInterval, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

/** Mon–Fri as ISO weekday numbers (1=Mon…7=Sun). */
const WEEKDAYS: RecurrencePattern & { type: 'weekdays' } = {
  type: 'weekdays',
  days: [1, 2, 3, 4, 5],
};

type Props = {
  /** Simple interval value (free + Pro). */
  value: RecurrenceInterval | null;
  onChange: (value: RecurrenceInterval | null) => void;
  /** Advanced pattern value (Pro only). */
  pattern: RecurrencePattern | null;
  onPatternChange: (pattern: RecurrencePattern | null) => void;
  tier?: string;
  /** Called when a free user taps a Pro option — navigate to upgrade. */
  onUpgradePress?: () => void;
};

export function RecurrencePicker({
  value,
  onChange,
  pattern,
  onPatternChange,
  tier,
  onUpgradePress,
}: Props) {
  const isPro = tier === 'pro';

  // Which advanced chip is active?
  const everyNActive = pattern?.type === 'every_n_days';
  const weekdaysActive = pattern?.type === 'weekdays';

  function selectInterval(interval: RecurrenceInterval | null) {
    onChange(interval);
    onPatternChange(null);
  }

  function selectEveryN() {
    if (!isPro) {
      onUpgradePress?.();
      return;
    }
    onChange(null);
    onPatternChange({ type: 'every_n_days', n: 3 });
  }

  function selectWeekdays() {
    if (!isPro) {
      onUpgradePress?.();
      return;
    }
    onChange(null);
    onPatternChange(WEEKDAYS);
  }

  function handleEveryNInput(text: string) {
    const n = parseInt(text, 10);
    if (!isNaN(n) && n >= 2 && n <= 365) {
      onPatternChange({ type: 'every_n_days', n });
    }
  }

  const nValue =
    pattern?.type === 'every_n_days' ? String(pattern.n) : '3';

  return (
    <View style={styles.container}>
      {/* Row 1: simple intervals (all tiers) */}
      <View style={styles.row}>
        <Pressable
          style={[styles.chip, value === null && !pattern && styles.chipActive]}
          onPress={() => selectInterval(null)}>
          <Text style={[styles.chipText, value === null && !pattern && styles.chipTextActive]}>
            None
          </Text>
        </Pressable>
        {RECURRENCE_INTERVALS.map((interval) => (
          <Pressable
            key={interval}
            style={[styles.chip, value === interval && !pattern && styles.chipActive]}
            onPress={() => selectInterval(interval)}>
            <Text
              style={[
                styles.chipText,
                value === interval && !pattern && styles.chipTextActive,
              ]}>
              {INTERVAL_LABELS[interval]}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Row 2: advanced options */}
      <View style={styles.row}>
        {/* Every N Days */}
        <Pressable
          style={[styles.chip, everyNActive && styles.chipActive, !isPro && styles.chipLocked]}
          onPress={selectEveryN}>
          <Text style={[styles.chipText, everyNActive && styles.chipTextActive, !isPro && styles.chipTextLocked]}>
            Every N days
          </Text>
          {!isPro && <Text style={styles.proBadge}> ✦</Text>}
        </Pressable>

        {/* Weekdays (Mon–Fri) */}
        <Pressable
          style={[styles.chip, weekdaysActive && styles.chipActive, !isPro && styles.chipLocked]}
          onPress={selectWeekdays}>
          <Text style={[styles.chipText, weekdaysActive && styles.chipTextActive, !isPro && styles.chipTextLocked]}>
            Weekdays
          </Text>
          {!isPro && <Text style={styles.proBadge}> ✦</Text>}
        </Pressable>
      </View>

      {/* N input — shown when "Every N days" is selected */}
      {everyNActive && (
        <View style={styles.nInputRow}>
          <Text style={styles.nLabel}>Repeat every</Text>
          <TextInput
            style={styles.nInput}
            value={nValue}
            onChangeText={handleEveryNInput}
            keyboardType="number-pad"
            maxLength={3}
            selectTextOnFocus
            accessibilityLabel="Number of days between repetitions"
          />
          <Text style={styles.nLabel}>days</Text>
        </View>
      )}

      {/* Hint when a pattern is active */}
      {pattern && (
        <Text style={styles.hint}>
          Completing this task creates a new one — {formatRecurrencePattern(pattern).toLowerCase()}.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.backgroundSecondary,
  },
  chipActive: { borderColor: Colors.primary, backgroundColor: Colors.primary + '22' },
  chipLocked: { opacity: 0.55 },
  chipText: { fontSize: 13, color: Colors.textMuted },
  chipTextActive: { color: Colors.primary, fontWeight: '600' },
  chipTextLocked: { color: Colors.textMuted },
  proBadge: { fontSize: 11, color: Colors.primary },
  nInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  nLabel: { fontSize: 13, color: Colors.textSecondary },
  nInput: {
    width: 56,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.primary,
    backgroundColor: Colors.backgroundSecondary,
    color: Colors.white,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
  },
  hint: { fontSize: 12, color: Colors.textMuted, marginTop: 2 },
});
