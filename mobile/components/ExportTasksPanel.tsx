import { Colors } from '@/constants/colors';
import { supabase } from '@/lib/supabase-client';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@shared/hooks/useProfile';
import { getTierLimits } from '@shared/utils/tierGating';
import { formatTasksAsCsv, formatTasksAsJson } from '@shared/utils/exportTasks';
import type { EnrichedTask } from '@shared/utils/fetchTasksForExport';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { useRouter } from 'expo-router';
import DateTimePicker, { useDefaultStyles } from 'react-native-ui-datepicker';
import type { DateType } from 'react-native-ui-datepicker';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function toDateStr(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function resolveDate(d: DateType): Date | undefined {
  if (!d) return undefined;
  if (d instanceof Date) return d;
  if (typeof d === 'object' && 'toDate' in d) return (d as { toDate: () => Date }).toDate();
  const parsed = new Date(d as string | number);
  return isNaN(parsed.getTime()) ? undefined : parsed;
}

type PickerTarget = 'start' | 'end' | null;

export function ExportTasksPanel() {
  const { session } = useAuth();
  const { tier } = useProfile();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { maxExportDays } = getTierLimits(tier);
  const userId = session?.user?.id;

  const isLimited = maxExportDays !== Infinity;
  const freeMinDate = new Date(Date.now() - (isLimited ? maxExportDays : 30) * 24 * 60 * 60 * 1000);

  const [startDate, setStartDate] = useState(() => freeMinDate);
  const [endDate, setEndDate] = useState(() => new Date());
  const [pickerTarget, setPickerTarget] = useState<PickerTarget>(null);
  const [tempDate, setTempDate] = useState<Date>(new Date());
  const [loadingFormat, setLoadingFormat] = useState<'csv' | 'json' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const defaultStyles = useDefaultStyles('dark');
  const pickerStyles = {
    ...defaultStyles,
    selected: { ...defaultStyles.selected, backgroundColor: Colors.primary },
    selected_label: { ...defaultStyles.selected_label, color: Colors.white },
  };

  const openPicker = (target: 'start' | 'end') => {
    setTempDate(target === 'start' ? startDate : endDate);
    setPickerTarget(target);
  };

  const handlePickerDone = () => {
    if (pickerTarget === 'start') setStartDate(tempDate);
    else if (pickerTarget === 'end') setEndDate(tempDate);
    setPickerTarget(null);
  };

  const handlePickerChange = ({ date }: { date: DateType }) => {
    const resolved = resolveDate(date);
    if (resolved) setTempDate(resolved);
  };

  async function handleExport(format: 'csv' | 'json') {
    if (!userId) return;
    setError(null);
    setLoadingFormat(format);

    const rawStart = startDate <= endDate ? startDate : endDate;
    const end = startDate <= endDate ? endDate : startDate;
    // Client-side clamp — server enforces independently.
    const start = isLimited && rawStart < freeMinDate ? freeMinDate : rawStart;

    try {
      const { data, error: fnError } = await supabase.functions.invoke('export-tasks', {
        body: { startDate: toDateStr(start), endDate: toDateStr(end) },
      });
      if (fnError) throw fnError;
      const tasks = (data as { tasks: EnrichedTask[] }).tasks;
      const content = format === 'csv' ? formatTasksAsCsv(tasks) : formatTasksAsJson(tasks);
      const filename = `scopedin-export-${toDateStr(new Date())}.${format}`;
      const path = (FileSystem.cacheDirectory ?? '') + filename;

      await FileSystem.writeAsStringAsync(path, content, {
        encoding: FileSystem.EncodingType.UTF8,
      });
      try {
        await Sharing.shareAsync(path, {
          mimeType: format === 'csv' ? 'text/csv' : 'application/json',
          dialogTitle: `Export ${format.toUpperCase()}`,
        });
      } finally {
        // best-effort cleanup
        FileSystem.deleteAsync(path, { idempotent: true }).catch(() => undefined);
      }
    } catch {
      setError('Export failed. Please try again.');
    } finally {
      setLoadingFormat(null);
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.heading}>Export Your Data</Text>
      {isLimited ? (
        <View style={styles.limitedRow}>
          <Text style={styles.limitedText}>Free plan: last 30 days only. </Text>
          <Pressable
            onPress={() =>
              router.push({ pathname: '/(screens)/upgrade', params: { feature: 'export' } })
            }
            accessibilityRole="button">
            <Text style={styles.upgradeLink}>Upgrade for full history →</Text>
          </Pressable>
        </View>
      ) : null}

      <View style={styles.dateRow}>
        <View style={styles.dateGroup}>
          <Text style={styles.dateLabel}>From</Text>
          <Pressable
            onPress={() => openPicker('start')}
            style={styles.dateButton}
            accessibilityRole="button"
            accessibilityLabel={`Start date: ${toDateStr(startDate)}`}>
            <Text style={styles.dateValue}>{toDateStr(startDate)}</Text>
          </Pressable>
        </View>
        <View style={styles.dateGroup}>
          <Text style={styles.dateLabel}>To</Text>
          <Pressable
            onPress={() => openPicker('end')}
            style={styles.dateButton}
            accessibilityRole="button"
            accessibilityLabel={`End date: ${toDateStr(endDate)}`}>
            <Text style={styles.dateValue}>{toDateStr(endDate)}</Text>
          </Pressable>
        </View>
      </View>

      <Modal
        visible={pickerTarget !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerTarget(null)}
        statusBarTranslucent>
        <Pressable style={styles.modalBackdrop} onPress={() => setPickerTarget(null)}>
          <Pressable
            style={[styles.modalContent, { paddingBottom: insets.bottom || 12 }]}
            onPress={(e) => e.stopPropagation()}>
            <ScrollView>
              <DateTimePicker
                mode="single"
                date={tempDate}
                minDate={isLimited && pickerTarget === 'start' ? freeMinDate : undefined}
                onChange={handlePickerChange}
                styles={pickerStyles}
              />
            </ScrollView>
            <View style={styles.modalActions}>
              <Pressable
                onPress={() => setPickerTarget(null)}
                style={styles.modalCancelBtn}
                accessibilityRole="button"
                accessibilityLabel="Cancel">
                <Text style={styles.modalCancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={handlePickerDone}
                style={styles.modalDoneBtn}
                accessibilityRole="button"
                accessibilityLabel="Done">
                <Text style={styles.modalDoneText}>Done</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.buttonRow}>
        <Pressable
          onPress={() => handleExport('csv')}
          disabled={loadingFormat !== null}
          style={[styles.button, loadingFormat !== null && styles.buttonDisabled]}
          accessibilityRole="button"
          accessibilityLabel="Export CSV">
          {loadingFormat === 'csv' ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <Text style={styles.buttonText}>Export CSV</Text>
          )}
        </Pressable>
        <Pressable
          onPress={() => handleExport('json')}
          disabled={loadingFormat !== null}
          style={[styles.button, loadingFormat !== null && styles.buttonDisabled]}
          accessibilityRole="button"
          accessibilityLabel="Export JSON">
          {loadingFormat === 'json' ? (
            <ActivityIndicator size="small" color={Colors.primary} />
          ) : (
            <Text style={styles.buttonText}>Export JSON</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: 'stretch',
    width: '100%',
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  heading: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 12,
  },
  limitedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 12,
  },
  limitedText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  upgradeLink: {
    fontSize: 12,
    color: Colors.primary,
    fontWeight: '600',
  },
  dateRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  dateGroup: {
    flex: 1,
  },
  dateLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  dateButton: {
    backgroundColor: Colors.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
  },
  dateValue: {
    fontSize: 14,
    color: Colors.text,
  },
  error: {
    fontSize: 12,
    color: Colors.danger,
    marginBottom: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    backgroundColor: Colors.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.text,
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
    minHeight: 44,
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
    minHeight: 44,
  },
  modalDoneText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.white,
  },
});
