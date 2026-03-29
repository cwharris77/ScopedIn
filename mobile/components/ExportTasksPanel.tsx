import { Colors } from '@/constants/colors';
import { supabase } from '@/lib/supabase-client';
import { useAuth } from '@/contexts/AuthContext';
import { useProfile } from '@shared/hooks/useProfile';
import { getTierLimits } from '@shared/utils/tierGating';
import {
  formatTasksAsCsv,
  formatTasksAsJson,
  EXPORT_FIELD_GROUPS,
  EXPORT_FIELD_GROUP_ORDER,
  DEFAULT_FIELD_GROUPS,
  getFieldsFromGroups,
  type ExportFieldGroupKey,
} from '@shared/utils/exportTasks';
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

export function ExportTasksPanel({ showHeader = true }: { showHeader?: boolean }) {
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
  const [selectedGroups, setSelectedGroups] = useState<Set<ExportFieldGroupKey>>(
    new Set(DEFAULT_FIELD_GROUPS)
  );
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

  function toggleGroup(key: ExportFieldGroupKey) {
    setSelectedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  async function handleExport(format: 'csv' | 'json') {
    if (!userId || selectedGroups.size === 0) return;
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
      const activeFields = getFieldsFromGroups(Array.from(selectedGroups));
      const content =
        format === 'csv'
          ? formatTasksAsCsv(tasks, activeFields)
          : formatTasksAsJson(tasks, activeFields);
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

  const canExport = selectedGroups.size > 0;

  return (
    <View style={showHeader ? styles.card : styles.embeddedCard}>
      {showHeader && (
        <>
          <Text style={styles.heading}>Export Your Data</Text>
          <Text style={styles.description}>
            Download your tasks as a file you can open in Excel, import into other apps, or keep as
            a backup.
          </Text>
        </>
      )}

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

      {/* Date range */}
      <View style={styles.dateRow}>
        <View style={styles.dateGroup}>
          <Text style={styles.sectionLabel}>FROM</Text>
          <Pressable
            onPress={() => openPicker('start')}
            style={styles.dateButton}
            accessibilityRole="button"
            accessibilityLabel={`Start date: ${toDateStr(startDate)}`}>
            <Text style={styles.dateValue}>{toDateStr(startDate)}</Text>
          </Pressable>
        </View>
        <View style={styles.dateGroup}>
          <Text style={styles.sectionLabel}>TO</Text>
          <Pressable
            onPress={() => openPicker('end')}
            style={styles.dateButton}
            accessibilityRole="button"
            accessibilityLabel={`End date: ${toDateStr(endDate)}`}>
            <Text style={styles.dateValue}>{toDateStr(endDate)}</Text>
          </Pressable>
        </View>
      </View>

      {/* Date picker modal */}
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

      {/* Field groups */}
      <Text style={[styles.sectionLabel, { marginBottom: 8 }]}>WHAT TO INCLUDE</Text>
      <View style={styles.groupsContainer}>
        {EXPORT_FIELD_GROUP_ORDER.map((key) => {
          const group = EXPORT_FIELD_GROUPS[key];
          const isSelected = selectedGroups.has(key);
          return (
            <Pressable
              key={key}
              onPress={() => toggleGroup(key)}
              style={[styles.groupRow, isSelected && styles.groupRowSelected]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: isSelected }}
              accessibilityLabel={`${group.label}: ${group.description}`}>
              <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
                {isSelected && <Text style={styles.checkmark}>✓</Text>}
              </View>
              <View style={styles.groupTextContainer}>
                <Text style={[styles.groupLabel, isSelected && styles.groupLabelSelected]}>
                  {group.label}
                </Text>
                <Text style={styles.groupDescription}>{group.description}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      {!canExport && (
        <Text style={styles.validationError}>Select at least one group to export.</Text>
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {/* Export buttons */}
      <View style={styles.buttonRow}>
        <Pressable
          onPress={() => handleExport('csv')}
          disabled={loadingFormat !== null || !canExport}
          style={[styles.button, (loadingFormat !== null || !canExport) && styles.buttonDisabled]}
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
          disabled={loadingFormat !== null || !canExport}
          style={[styles.button, (loadingFormat !== null || !canExport) && styles.buttonDisabled]}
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
  embeddedCard: {
    padding: 20,
  },
  heading: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 6,
  },
  description: {
    fontSize: 13,
    color: Colors.textMuted,
    lineHeight: 18,
    marginBottom: 16,
  },
  sectionLabel: {
    fontSize: 11,
    color: Colors.textMuted,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  limitedRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
    backgroundColor: Colors.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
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
    marginBottom: 20,
  },
  dateGroup: {
    flex: 1,
    gap: 6,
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
  groupsContainer: {
    gap: 8,
    marginBottom: 8,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 12,
    paddingVertical: 12,
    minHeight: 56,
  },
  groupRowSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryTranslucent,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  checkboxSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary,
  },
  checkmark: {
    fontSize: 12,
    color: Colors.white,
    fontWeight: '700',
    lineHeight: 14,
  },
  groupTextContainer: {
    flex: 1,
  },
  groupLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: 2,
  },
  groupLabelSelected: {
    color: Colors.text,
  },
  groupDescription: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  validationError: {
    fontSize: 12,
    color: Colors.danger,
    marginBottom: 12,
  },
  error: {
    fontSize: 12,
    color: Colors.danger,
    marginTop: 4,
    marginBottom: 12,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 16,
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
