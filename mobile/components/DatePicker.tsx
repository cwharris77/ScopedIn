import { Colors } from '@/constants/colors';
import { Ionicons } from '@expo/vector-icons';
import { format, parseISO } from 'date-fns';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker, { useDefaultStyles } from 'react-native-ui-datepicker';
import type { DateType } from 'react-native-ui-datepicker';

interface DatePickerProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (value: string) => void;
}

function toDate(value: string): Date | undefined {
  if (!value) return undefined;
  const d = parseISO(value);
  return isNaN(d.getTime()) ? undefined : d;
}

function toDateString(d: Date): string {
  return format(d, 'yyyy-MM-dd');
}

export function DatePicker({ value, onChange }: DatePickerProps) {
  const insets = useSafeAreaInsets();
  const [showPicker, setShowPicker] = useState(false);
  const [tempDate, setTempDate] = useState<Date | undefined>(toDate(value));

  const defaultStyles = useDefaultStyles('dark');
  const customStyles = {
    ...defaultStyles,
    selected: { ...defaultStyles.selected, backgroundColor: Colors.primary },
    selected_label: { ...defaultStyles.selected_label, color: Colors.white },
  };

  const handleOpen = () => {
    setTempDate(toDate(value) ?? new Date());
    setShowPicker(true);
  };

  const handleChange: (params: { date: DateType }) => void = ({ date }) => {
    if (!date) return;
    const d =
      date instanceof Date
        ? date
        : typeof date === 'object' && 'toDate' in date
          ? (date as { toDate: () => Date }).toDate()
          : new Date(date as string | number);
    if (!isNaN(d.getTime())) setTempDate(d);
  };

  const handleDone = () => {
    if (tempDate) {
      onChange(toDateString(tempDate));
    }
    setShowPicker(false);
  };

  const handleCancel = () => setShowPicker(false);

  const handleClear = () => {
    onChange('');
    setShowPicker(false);
  };

  return (
    <View>
      <View style={styles.row}>
        <Pressable
          style={styles.trigger}
          onPress={handleOpen}
          accessibilityRole="button"
          accessibilityLabel={value ? `Due date: ${value}` : 'Select due date'}>
          <Ionicons
            name="calendar-outline"
            size={18}
            color={value ? Colors.primary : Colors.textMuted}
          />
          <Text style={[styles.triggerText, !value && styles.placeholder]}>
            {value ? format(parseISO(value), 'MMM d, yyyy') : 'Select a date'}
          </Text>
        </Pressable>

        {value !== '' && (
          <Pressable
            style={styles.clearButton}
            onPress={handleClear}
            accessibilityRole="button"
            accessibilityLabel="Clear due date">
            <Ionicons name="close-circle" size={20} color={Colors.textMuted} />
          </Pressable>
        )}
      </View>

      <Modal
        visible={showPicker}
        transparent
        animationType="slide"
        onRequestClose={handleCancel}
        statusBarTranslucent>
        <Pressable style={styles.modalBackdrop} onPress={handleCancel}>
          <Pressable
            style={[styles.modalContent, { paddingBottom: insets.bottom || 12 }]}
            onPress={(e) => e.stopPropagation()}>
            <ScrollView>
              <DateTimePicker
                mode="single"
                date={tempDate}
                onChange={handleChange}
                styles={customStyles}
              />
            </ScrollView>
            <View style={styles.modalActions}>
              <Pressable
                onPress={handleCancel}
                style={styles.modalCancelBtn}
                accessibilityRole="button"
                accessibilityLabel="Cancel">
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handleDone}
                style={styles.modalDoneBtn}
                accessibilityRole="button"
                accessibilityLabel="Done">
                <Text style={styles.modalDoneText}>Done</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalContent: {
    width: '100%',
    maxWidth: 400,
    maxHeight: '85%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: Colors.backgroundTertiary,
    borderWidth: 1,
    borderBottomWidth: 0,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  modalDoneBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: Colors.primary,
    alignItems: 'center',
  },
  modalDoneText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
});
