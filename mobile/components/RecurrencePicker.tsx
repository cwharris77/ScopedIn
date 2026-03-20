import { Colors } from '@/constants/colors';
import { RECURRENCE_TOOLTIP } from '@shared/constants/recurrenceUi';
import {
  RECURRENCE_INTERVALS,
  type RecurrenceInterval,
  type RecurrencePattern,
} from '@shared/validation/taskForm';
import { Ionicons } from '@expo/vector-icons';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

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
  /** When false, repeat options are disabled until a due date is set */
  dueDateReady?: boolean;
};

export function RecurrencePicker({
  value,
  onChange,
  pattern,
  onPatternChange,
  tier,
  onUpgradePress,
  dueDateReady = true,
}: Props) {
  const isPro = tier === 'pro';
  const blocked = !dueDateReady;

  // Which advanced chip is active?
  const everyNActive = pattern?.type === 'every_n_days';
  const weekdaysActive = pattern?.type === 'weekdays';

  function selectInterval(interval: RecurrenceInterval | null) {
    if (blocked) return;
    onChange(interval);
    onPatternChange(null);
  }

  function selectEveryN() {
    if (blocked) return;
    if (!isPro) {
      onUpgradePress?.();
      return;
    }
    onChange(null);
    onPatternChange({ type: 'every_n_days', n: 3 });
  }

  function selectWeekdays() {
    if (blocked) return;
    if (!isPro) {
      onUpgradePress?.();
      return;
    }
    onChange(null);
    onPatternChange(WEEKDAYS);
  }

  function handleEveryNInput(text: string) {
    if (blocked) return;
    const n = parseInt(text, 10);
    if (!isNaN(n) && n >= 2 && n <= 365) {
      onPatternChange({ type: 'every_n_days', n });
    }
  }

  const nValue = pattern?.type === 'every_n_days' ? String(pattern.n) : '3';

  return (
    <View style={styles.container}>
      <View style={styles.labelRow}>
        <Text style={styles.sectionLabel}>REPEATS</Text>
        <Pressable
          onPress={() => Alert.alert('Repeating tasks', RECURRENCE_TOOLTIP, [{ text: 'OK' }])}
          accessibilityLabel="How repeating tasks work"
          accessibilityRole="button"
          hitSlop={8}>
          <Ionicons name="information-circle-outline" size={18} color={Colors.textMuted} />
        </Pressable>
      </View>
      {blocked && (
        <Text style={styles.gateHint}>Set a due date above to choose how this task repeats.</Text>
      )}
      <View style={styles.row}>
        <Pressable
          style={[
            styles.chip,
            value === null && !pattern && styles.chipActive,
            blocked && styles.chipBlocked,
          ]}
          onPress={() => selectInterval(null)}
          disabled={blocked}
          accessibilityState={{ disabled: blocked }}>
          <Text style={[styles.chipText, value === null && !pattern && styles.chipTextActive]}>
            None
          </Text>
        </Pressable>
        {RECURRENCE_INTERVALS.map((interval) => (
          <Pressable
            key={interval}
            style={[
              styles.chip,
              value === interval && !pattern && styles.chipActive,
              blocked && styles.chipBlocked,
            ]}
            onPress={() => selectInterval(interval)}
            disabled={blocked}
            accessibilityState={{ disabled: blocked }}>
            <Text
              style={[styles.chipText, value === interval && !pattern && styles.chipTextActive]}>
              {INTERVAL_LABELS[interval]}
            </Text>
          </Pressable>
        ))}
        {/* Every N Days */}
        <Pressable
          style={[
            styles.chip,
            everyNActive && styles.chipActive,
            !isPro && styles.chipLocked,
            blocked && styles.chipBlocked,
          ]}
          onPress={selectEveryN}
          disabled={blocked}
          accessibilityState={{ disabled: blocked }}>
          <Text
            style={[
              styles.chipText,
              everyNActive && styles.chipTextActive,
              !isPro && styles.chipTextLocked,
            ]}>
            Every N days
          </Text>
          {!isPro && <Text style={styles.proBadge}> ✦</Text>}
        </Pressable>
        {/* Weekdays (Mon–Fri) */}
        <Pressable
          style={[
            styles.chip,
            weekdaysActive && styles.chipActive,
            !isPro && styles.chipLocked,
            blocked && styles.chipBlocked,
          ]}
          onPress={selectWeekdays}
          disabled={blocked}
          accessibilityState={{ disabled: blocked }}>
          <Text
            style={[
              styles.chipText,
              weekdaysActive && styles.chipTextActive,
              !isPro && styles.chipTextLocked,
            ]}>
            Weekdays
          </Text>
          {!isPro && <Text style={styles.proBadge}> ✦</Text>}
        </Pressable>
      </View>

      {/* N input — shown when "Every N days" is selected */}
      {everyNActive && !blocked && (
        <View style={styles.nInputRow}>
          <Text style={styles.nLabel}>Repeat every</Text>
          <TextInput
            style={styles.nInput}
            value={nValue}
            onChangeText={handleEveryNInput}
            keyboardType="number-pad"
            maxLength={3}
            selectTextOnFocus
            editable={!blocked}
            accessibilityLabel="Number of days between repetitions"
          />
          <Text style={styles.nLabel}>days</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 8 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginLeft: 4,
    marginBottom: 4,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.textMuted,
    letterSpacing: 2,
  },
  gateHint: {
    fontSize: 12,
    color: Colors.textMuted,
    marginLeft: 4,
    marginBottom: 2,
  },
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
  chipBlocked: { opacity: 0.45 },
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
});
