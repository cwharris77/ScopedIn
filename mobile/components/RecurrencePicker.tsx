import { Colors } from '@/constants/colors';
import { RECURRENCE_INTERVALS, RecurrenceInterval } from '@shared/validation/taskForm';
import { Pressable, StyleSheet, Text, View } from 'react-native';

const LABELS: Record<RecurrenceInterval, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

type Props = {
  value: RecurrenceInterval | null;
  onChange: (value: RecurrenceInterval | null) => void;
};

export function RecurrencePicker({ value, onChange }: Props) {
  return (
    <View style={styles.row}>
      <Pressable
        style={[styles.chip, value === null && styles.chipActive]}
        onPress={() => onChange(null)}
      >
        <Text style={[styles.chipText, value === null && styles.chipTextActive]}>None</Text>
      </Pressable>
      {RECURRENCE_INTERVALS.map((interval) => (
        <Pressable
          key={interval}
          style={[styles.chip, value === interval && styles.chipActive]}
          onPress={() => onChange(interval)}
        >
          <Text style={[styles.chipText, value === interval && styles.chipTextActive]}>
            {LABELS[interval]}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.backgroundSecondary,
  },
  chipActive: { borderColor: Colors.primary, backgroundColor: Colors.primary + '22' },
  chipText: { fontSize: 13, color: Colors.textMuted },
  chipTextActive: { color: Colors.primary, fontWeight: '600' },
});
