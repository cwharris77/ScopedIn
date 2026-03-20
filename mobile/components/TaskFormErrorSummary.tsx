import { Colors } from '@/constants/colors';
import { TASK_FORM_WEB } from '@shared/constants';
import {
  listTaskFormErrors,
  taskFormErrorFieldLabel,
  type TaskFormErrorKey,
  type TaskFormErrorSummaryInput,
} from '@shared/utils/taskFormErrors';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Props = {
  errors: TaskFormErrorSummaryInput;
  isSubmitted: boolean;
  onGoToField: (key: TaskFormErrorKey) => void;
};

export function TaskFormErrorSummary({ errors, isSubmitted, onGoToField }: Props) {
  const items = listTaskFormErrors(errors);
  if (!isSubmitted || items.length === 0) return null;

  return (
    <View accessibilityLiveRegion="polite" accessibilityRole="alert" style={styles.box}>
      <Text style={styles.heading}>{TASK_FORM_WEB.errorSummaryHeading}</Text>
      {items.map(({ key, message }) => (
        <Pressable
          key={key}
          onPress={() => onGoToField(key)}
          accessibilityRole="button"
          accessibilityLabel={`Go to ${taskFormErrorFieldLabel(key)}`}
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}>
          <Text style={styles.rowText}>
            <Text style={styles.rowLabel}>{taskFormErrorFieldLabel(key)}:</Text>{' '}
            <Text style={styles.rowMessage}>{message}</Text>
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderColor: `${Colors.danger}55`,
    backgroundColor: `${Colors.danger}18`,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    gap: 8,
  },
  heading: {
    color: Colors.danger,
    fontSize: 14,
    fontWeight: '600',
  },
  row: {
    paddingVertical: 6,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  rowPressed: { opacity: 0.85 },
  rowText: { fontSize: 14 },
  rowLabel: { fontWeight: '600', color: Colors.text },
  rowMessage: { color: Colors.textSecondary },
});
