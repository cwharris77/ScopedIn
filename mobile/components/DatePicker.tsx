import { Colors } from '@/constants/colors';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

interface DatePickerProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (value: string) => void;
}

/** Converts a YYYY-MM-DD string to a local-midnight Date, or returns today. */
function toDate(value: string): Date {
  if (!value) return new Date();
  // parseISO treats the string as local when there's no timezone
  const d = parseISO(value);
  return isNaN(d.getTime()) ? new Date() : d;
}

/** Formats a Date to YYYY-MM-DD using local timezone. */
function toDateString(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

export function DatePicker({ value, onChange }: DatePickerProps) {
  const [showPicker, setShowPicker] = useState(false);

  const handleChange = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    // On Android the picker auto-dismisses on set/dismiss
    setShowPicker(Platform.OS === 'ios');
    if (selectedDate) {
      onChange(toDateString(selectedDate));
    }
  };

  const handleClear = () => {
    onChange('');
  };

  return (
    <View>
      <View style={styles.row}>
        <Pressable
          style={styles.trigger}
          onPress={() => setShowPicker(true)}
          accessibilityRole="button"
          accessibilityLabel={value ? `Due date: ${value}` : 'Select due date'}
        >
          <Ionicons name="calendar-outline" size={18} color={value ? Colors.primary : Colors.textMuted} />
          <Text style={[styles.triggerText, !value && styles.placeholder]}>
            {value ? format(parseISO(value), 'MMM d, yyyy') : 'Select a date'}
          </Text>
        </Pressable>

        {value !== '' && (
          <Pressable
            style={styles.clearButton}
            onPress={handleClear}
            accessibilityRole="button"
            accessibilityLabel="Clear due date"
          >
            <Ionicons name="close-circle" size={20} color={Colors.textMuted} />
          </Pressable>
        )}
      </View>

      {showPicker && (
        <DateTimePicker
          value={toDate(value)}
          mode="date"
          display={Platform.OS === 'android' ? 'default' : 'spinner'}
          onChange={handleChange}
          themeVariant="dark"
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  trigger: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  triggerText: {
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
  },
  placeholder: {
    color: Colors.textMuted,
  },
  clearButton: {
    marginLeft: 12,
    padding: 4,
  },
});
