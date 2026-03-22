/**
 * Edit Task Screen - Matches add-task modal styling
 * Redesigned to remove timer controls; uses save button instead
 */

import { DatePicker } from '@/components/DatePicker';
import { TaskFormErrorSummary } from '@/components/TaskFormErrorSummary';
import { PriorityPicker } from '@/components/PriorityPicker';
import { ProjectPicker } from '@/components/ProjectPicker';
import { RecurrencePicker } from '@/components/RecurrencePicker';
import { TagChipPicker } from '@/components/TagChipPicker';
import { Colors } from '@/constants/colors';
import {
  TaskPriority,
  TaskPriorityName,
  TaskPriorityValue,
  TaskPriorityValueName,
  TaskURLParams,
} from '@/constants/tasks';
import { TASK_FORM_MOBILE, TASK_FORM_WEB } from '@shared/constants';
import { useMountEffect } from '@shared/hooks/useMountEffect';
import { useProfile } from '@shared/hooks/useProfile';
import {
  editTaskFormSchema,
  formStringsToEstimatedMinutes,
  type RecurrenceInterval,
  type RecurrencePattern,
  parseRecurrencePattern,
} from '@shared/validation/taskForm';
import {
  getElapsedSeconds,
  hoursMinsSecondsToSeconds,
  secondsToHoursMinsSecs,
} from '@shared/utils/time';
import type { TaskFormErrorKey } from '@shared/utils/taskFormErrors';
import { useTaskTags } from '@/contexts/TaskTagsContext';
import { useTasks } from '@/contexts/TasksContext';
import { posthog } from '@/lib/posthog';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import {
  ActivityIndicator,
  Alert,
  InteractionManager,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type EditTaskFormValues = z.infer<typeof editTaskFormSchema>;

export default function EditTaskScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<TaskURLParams>();
  const { tasks, updateTask } = useTasks();
  const { getTagsForTask, setTaskTags } = useTaskTags();

  const task = tasks.find((t) => t.id === id);

  if (!id) {
    return (
      <SafeAreaView style={styles.errorContainer}>
        <Ionicons name="alert-circle-outline" size={48} color={Colors.textMuted} />
        <Text style={styles.errorText}>Task not found</Text>
        <Pressable style={styles.backButton} onPress={() => router.back()}>
          <Text style={styles.backButtonText}>Go Back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!task) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <EditTaskForm
      key={task.id}
      task={task}
      getTagsForTask={getTagsForTask}
      setTaskTags={setTaskTags}
      updateTask={updateTask}
      router={router}
    />
  );
}

function EditTaskForm({
  task,
  getTagsForTask,
  setTaskTags,
  updateTask,
  router,
}: {
  task: NonNullable<ReturnType<typeof useTasks>['tasks'][0]>;
  getTagsForTask: (taskId: string) => { id: string }[];
  setTaskTags: (taskId: string, tagIds: string[]) => Promise<void>;
  updateTask: ReturnType<typeof useTasks>['updateTask'];
  router: ReturnType<typeof useRouter>;
}) {
  const totalMins = task.estimated_minutes || 0;
  const elapsed = getElapsedSeconds(task);
  const { hours: ah, minutes: am, seconds: as_ } = secondsToHoursMinsSecs(elapsed);

  // priority stays as local state — mobile uses TaskPriorityName (string), schema uses number
  const [priority, setPriority] = useState<TaskPriorityName>(
    (TaskPriorityValueName[task.priority as TaskPriorityValue] || 'medium') as TaskPriorityName
  );

  const { tier } = useProfile();

  const { control, handleSubmit, formState, watch, setValue, getValues } =
    useForm<EditTaskFormValues>({
      resolver: zodResolver(editTaskFormSchema),
      defaultValues: {
        title: task.name || '',
        description: task.description || '',
        hoursStr: Math.floor(totalMins / 60).toString(),
        minutesStr: (totalMins % 60).toString(),
        secondsStr: '0',
        actualHoursStr: String(ah),
        actualMinutesStr: String(am),
        actualSecondsStr: String(as_),
        projectId: task.project_id || null,
        dueDate: task.due_date ? String(task.due_date).slice(0, 10) : '',
        selectedTagIds: getTagsForTask(task.id).map((t) => t.id),
        recurrence_interval: (task.recurrence_interval as RecurrenceInterval) ?? null,
        recurrence_pattern: parseRecurrencePattern(task.recurrence_pattern),
      },
    });

  const hoursStr = watch('hoursStr') ?? '0';
  const minutesStr = watch('minutesStr') ?? '0';
  const secondsStr = watch('secondsStr') ?? '0';
  const recurrenceInterval = watch('recurrence_interval');
  const recurrencePattern = watch('recurrence_pattern') as RecurrencePattern | null | undefined;
  const dueDate = watch('dueDate') ?? '';
  const dueDateReady = Boolean(dueDate.trim());

  const scrollRef = useRef<ScrollView>(null);
  const sectionYs = useRef({ title: 0, dueDate: 0, duration: 0 });
  const titleInputRef = useRef<TextInput>(null);
  const hoursInputRef = useRef<TextInput>(null);

  const scrollToTaskFormField = useCallback((key: TaskFormErrorKey) => {
    const y =
      key === 'hoursStr'
        ? sectionYs.current.duration
        : key === 'dueDate'
          ? sectionYs.current.dueDate
          : sectionYs.current.title;
    scrollRef.current?.scrollTo({ y: Math.max(0, y - 24), animated: true });
    InteractionManager.runAfterInteractions(() => {
      if (key === 'title') titleInputRef.current?.focus();
      if (key === 'hoursStr') hoursInputRef.current?.focus();
    });
  }, []);

  useMountEffect(() => {
    if (!(getValues('dueDate') ?? '').trim()) {
      setValue('recurrence_interval', null);
      setValue('recurrence_pattern', null);
    }
  });

  const h = parseInt(hoursStr) || 0;
  const m = parseInt(minutesStr) || 0;
  const s = parseInt(secondsStr) || 0;
  const isDurationInvalid = h + m / 60 + s / 3600 > 10;
  const isSubmitting = formState.isSubmitting;

  const handleClose = () => {
    router.back();
  };

  const onSubmit = handleSubmit(async (data) => {
    const totalMinutes = formStringsToEstimatedMinutes(
      data.hoursStr,
      data.minutesStr,
      data.secondsStr ?? '0',
      0
    );
    const actualSeconds = hoursMinsSecondsToSeconds(
      parseInt(data.actualHoursStr) || 0,
      parseInt(data.actualMinutesStr) || 0,
      parseInt(data.actualSecondsStr ?? '0') || 0
    );

    const updates: Parameters<typeof updateTask>[1] = {
      name: data.title,
      description: data.description?.trim() || null,
      priority: TaskPriority[priority],
      estimated_minutes: totalMinutes,
      actual_seconds: actualSeconds,
      project_id: data.projectId ?? null,
      due_date: data.dueDate ? `${data.dueDate}T12:00:00.000Z` : null,
      recurrence_interval: data.recurrence_interval ?? null,
      recurrence_pattern: (data.recurrence_pattern as RecurrencePattern | null | undefined) ?? null,
    };
    if (task?.status === 'running' && task.started_at) {
      updates.started_at = new Date().toISOString();
    }

    const { error } = await updateTask(task.id, updates);

    if (error) {
      Alert.alert('Error', 'Failed to update task');
      return;
    }

    await setTaskTags(task.id, data.selectedTagIds ?? []);

    posthog.capture(POSTHOG_EVENTS.TASK_UPDATED, {
      priority,
      estimated_minutes: totalMinutes,
      has_project: Boolean(data.projectId),
      has_tags: (data.selectedTagIds ?? []).length > 0,
      has_due_date: Boolean(data.dueDate),
    });

    handleClose();
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}>
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            onPress={handleClose}
            style={styles.closeButton}
            accessibilityRole="button"
            accessibilityLabel="Close">
            <Ionicons name="chevron-back" size={24} color={Colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>Edit Task</Text>
          <View style={styles.headerSpacer} />
        </View>

        {/* Content */}
        <View style={styles.container}>
          <ScrollView
            ref={scrollRef}
            showsVerticalScrollIndicator={false}
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}>
            <Text style={styles.requiredLegend}>
              <Text style={styles.requiredLegendMark}>{TASK_FORM_WEB.titleRequiredSuffix}</Text>
              <Text style={styles.requiredLegendRest}> {TASK_FORM_MOBILE.requiredLegendRest}</Text>
            </Text>
            {/* Title Input */}
            <View
              style={styles.inputGroup}
              collapsable={false}
              onLayout={(e) => {
                sectionYs.current.title = e.nativeEvent.layout.y;
              }}>
              <Text style={styles.label}>
                {TASK_FORM_MOBILE.title}{' '}
                <Text style={styles.labelRequiredMark}>{TASK_FORM_WEB.titleRequiredSuffix}</Text>
              </Text>
              <Controller
                control={control}
                name="title"
                render={({ field }) => (
                  <TextInput
                    ref={(el) => {
                      field.ref(el);
                      titleInputRef.current = el;
                    }}
                    value={field.value}
                    onChangeText={field.onChange}
                    placeholder="e.g. Design System Sync"
                    placeholderTextColor={Colors.textMuted}
                    style={styles.textInput}
                    accessibilityLabel="Task title, required"
                  />
                )}
              />
              {formState.errors.title && (
                <Text style={{ color: Colors.danger, fontSize: 12, marginTop: 4 }}>
                  {formState.errors.title.message}
                </Text>
              )}
            </View>

            {/* Description Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>{TASK_FORM_MOBILE.description}</Text>
              <Controller
                control={control}
                name="description"
                render={({ field }) => (
                  <TextInput
                    value={field.value ?? ''}
                    onChangeText={field.onChange}
                    placeholder={TASK_FORM_MOBILE.descriptionPlaceholder}
                    placeholderTextColor={Colors.textMuted}
                    style={[styles.textInput, styles.textArea]}
                    multiline
                    numberOfLines={4}
                    textAlignVertical="top"
                    accessibilityLabel="Task description, optional"
                  />
                )}
              />
            </View>

            {/* Tags Selection */}
            <View style={styles.inputGroup}>
              <Controller
                control={control}
                name="selectedTagIds"
                render={({ field }) => (
                  <TagChipPicker value={field.value ?? []} onChange={field.onChange} label="TAGS" />
                )}
              />
            </View>

            {/* Project Selection */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>PROJECT</Text>
              <Controller
                control={control}
                name="projectId"
                render={({ field }) => (
                  <ProjectPicker value={field.value ?? null} onChange={field.onChange} />
                )}
              />
            </View>

            {/* Priority Selection */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>PRIORITY</Text>
              <PriorityPicker value={priority} onChange={setPriority} />
            </View>

            {/* Due Date */}
            <View
              style={styles.inputGroup}
              collapsable={false}
              onLayout={(e) => {
                sectionYs.current.dueDate = e.nativeEvent.layout.y;
              }}>
              <Text style={styles.label}>
                {recurrenceInterval || recurrencePattern
                  ? TASK_FORM_MOBILE.dueDate
                  : TASK_FORM_MOBILE.dueDateOptional}
              </Text>
              <Controller
                control={control}
                name="dueDate"
                render={({ field }) => (
                  <DatePicker
                    value={field.value ?? ''}
                    onChange={(v) => {
                      field.onChange(v);
                      if (!String(v ?? '').trim()) {
                        setValue('recurrence_interval', null);
                        setValue('recurrence_pattern', null);
                      }
                    }}
                  />
                )}
              />
              {formState.errors.dueDate && (
                <Text style={{ color: Colors.danger, fontSize: 12, marginTop: 8, marginLeft: 4 }}>
                  {formState.errors.dueDate.message}
                </Text>
              )}
            </View>

            {/* Recurrence */}
            <View style={styles.inputGroup}>
              <RecurrencePicker
                value={recurrenceInterval as RecurrenceInterval | null}
                onChange={(v) => setValue('recurrence_interval', v)}
                pattern={recurrencePattern ?? null}
                onPatternChange={(p) =>
                  setValue('recurrence_pattern', p as RecurrencePattern | null)
                }
                tier={tier}
                dueDateReady={dueDateReady}
                onUpgradePress={() =>
                  router.push({ pathname: '/(screens)/upgrade', params: { feature: 'recurrence' } })
                }
              />
            </View>

            {/* Duration Input */}
            <View
              style={styles.inputGroup}
              collapsable={false}
              onLayout={(e) => {
                sectionYs.current.duration = e.nativeEvent.layout.y;
              }}>
              <Text style={styles.label}>ESTIMATION</Text>
              <View style={styles.durationContainer}>
                <View style={styles.durationColumn}>
                  <Controller
                    control={control}
                    name="hoursStr"
                    render={({ field }) => (
                      <TextInput
                        ref={(el) => {
                          field.ref(el);
                          hoursInputRef.current = el;
                        }}
                        value={field.value === '0' ? '' : field.value}
                        placeholder="0"
                        placeholderTextColor={Colors.textMuted}
                        onChangeText={(v) => field.onChange(v.replace(/\D/g, ''))}
                        onBlur={() =>
                          field.onChange(
                            String(Math.min(10, Math.max(0, parseInt(field.value) || 0)))
                          )
                        }
                        keyboardType="number-pad"
                        style={styles.durationInput}
                        maxLength={2}
                        accessibilityLabel="Estimated hours"
                        underlineColorAndroid="transparent"
                      />
                    )}
                  />
                  <Text style={styles.durationLabel}>HRS</Text>
                </View>
                <Text style={styles.durationSeparator}>:</Text>
                <View style={styles.durationColumn}>
                  <Controller
                    control={control}
                    name="minutesStr"
                    render={({ field }) => (
                      <TextInput
                        value={field.value === '0' ? '' : field.value}
                        placeholder="0"
                        placeholderTextColor={Colors.textMuted}
                        onChangeText={(text) => {
                          const v = text.replace(/\D/g, '');
                          if (v === '' || parseInt(v) <= 59) field.onChange(v);
                        }}
                        onBlur={() => field.onChange(String(parseInt(field.value) || 0))}
                        keyboardType="number-pad"
                        style={styles.durationInput}
                        maxLength={2}
                        accessibilityLabel="Estimated minutes"
                        underlineColorAndroid="transparent"
                      />
                    )}
                  />
                  <Text style={styles.durationLabel}>MINS</Text>
                </View>
                <Text style={styles.durationSeparator}>:</Text>
                <View style={styles.durationColumn}>
                  <Controller
                    control={control}
                    name="secondsStr"
                    render={({ field }) => (
                      <TextInput
                        value={(field.value ?? '0') === '0' ? '' : (field.value ?? '0')}
                        placeholder="0"
                        placeholderTextColor={Colors.textMuted}
                        onChangeText={(text) => {
                          const v = text.replace(/\D/g, '');
                          if (v === '' || parseInt(v) <= 59) field.onChange(v);
                        }}
                        onBlur={() => field.onChange(String(parseInt(field.value ?? '0') || 0))}
                        keyboardType="number-pad"
                        style={styles.durationInput}
                        maxLength={2}
                        accessibilityLabel="Estimated seconds"
                        underlineColorAndroid="transparent"
                      />
                    )}
                  />
                  <Text style={styles.durationLabel}>SECS</Text>
                </View>
              </View>
            </View>
            {isDurationInvalid && (
              <Text style={[styles.warningText, { color: Colors.danger }]}>
                10 is the max value. Consider breaking this into smaller tasks.
              </Text>
            )}

            {/* Elapsed Time Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>ELAPSED TIME</Text>
              <View style={styles.durationContainer}>
                <View style={styles.durationColumn}>
                  <Controller
                    control={control}
                    name="actualHoursStr"
                    render={({ field }) => (
                      <TextInput
                        value={field.value === '0' ? '' : field.value}
                        placeholder="0"
                        placeholderTextColor={Colors.textMuted}
                        onChangeText={(v) => field.onChange(v.replace(/\D/g, ''))}
                        onBlur={() =>
                          field.onChange(
                            String(Math.min(10, Math.max(0, parseInt(field.value) || 0)))
                          )
                        }
                        keyboardType="number-pad"
                        style={styles.durationInput}
                        maxLength={2}
                        accessibilityLabel="Elapsed hours"
                        underlineColorAndroid="transparent"
                      />
                    )}
                  />
                  <Text style={styles.durationLabel}>HRS</Text>
                </View>
                <Text style={styles.durationSeparator}>:</Text>
                <View style={styles.durationColumn}>
                  <Controller
                    control={control}
                    name="actualMinutesStr"
                    render={({ field }) => (
                      <TextInput
                        value={field.value === '0' ? '' : field.value}
                        placeholder="0"
                        placeholderTextColor={Colors.textMuted}
                        onChangeText={(text) => {
                          const v = text.replace(/\D/g, '');
                          if (v === '' || parseInt(v) <= 59) field.onChange(v);
                        }}
                        onBlur={() => field.onChange(String(parseInt(field.value) || 0))}
                        keyboardType="number-pad"
                        style={styles.durationInput}
                        maxLength={2}
                        accessibilityLabel="Elapsed minutes"
                        underlineColorAndroid="transparent"
                      />
                    )}
                  />
                  <Text style={styles.durationLabel}>MINS</Text>
                </View>
                <Text style={styles.durationSeparator}>:</Text>
                <View style={styles.durationColumn}>
                  <Controller
                    control={control}
                    name="actualSecondsStr"
                    render={({ field }) => (
                      <TextInput
                        value={(field.value ?? '0') === '0' ? '' : (field.value ?? '0')}
                        placeholder="0"
                        placeholderTextColor={Colors.textMuted}
                        onChangeText={(text) => {
                          const v = text.replace(/\D/g, '');
                          if (v === '' || parseInt(v) <= 59) field.onChange(v);
                        }}
                        onBlur={() => field.onChange(String(parseInt(field.value ?? '0') || 0))}
                        keyboardType="number-pad"
                        style={styles.durationInput}
                        maxLength={2}
                        accessibilityLabel="Elapsed seconds"
                        underlineColorAndroid="transparent"
                      />
                    )}
                  />
                  <Text style={styles.durationLabel}>SECS</Text>
                </View>
              </View>
            </View>

            <TaskFormErrorSummary
              errors={formState.errors}
              isSubmitted={formState.isSubmitted}
              onGoToField={scrollToTaskFormField}
            />

            {/* Save Button */}
            <Pressable
              onPress={onSubmit}
              disabled={isSubmitting || isDurationInvalid}
              style={[
                styles.submitButton,
                (isSubmitting || isDurationInvalid) && styles.submitButtonDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel={isSubmitting ? 'Saving…' : 'Save Changes'}
              accessibilityState={{
                disabled: isSubmitting || isDurationInvalid,
              }}>
              <Ionicons name="checkmark-circle" size={24} color={Colors.white} />
              <Text style={styles.submitButtonText}>
                {isSubmitting ? 'Saving…' : 'Save Changes'}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  errorText: {
    fontSize: 16,
    color: Colors.textMuted,
  },
  backButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: Colors.primary,
    borderRadius: 12,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  closeButton: {
    width: 44,
    height: 44,
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.text,
  },
  headerSpacer: {
    width: 44,
  },
  container: {
    flex: 1,
    backgroundColor: Colors.backgroundSecondary,
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    marginHorizontal: 12,
    overflow: 'hidden',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 40,
  },
  requiredLegend: {
    marginLeft: 4,
    marginBottom: 20,
    letterSpacing: 0.5,
  },
  requiredLegendMark: {
    fontSize: 11,
    fontWeight: '800',
    color: Colors.danger,
  },
  requiredLegendRest: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  inputGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.textMuted,
    letterSpacing: 2,
    marginBottom: 12,
    marginLeft: 4,
  },
  labelRequiredMark: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.danger,
    letterSpacing: 2,
  },
  textInput: {
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 16,
    padding: 16,
    fontSize: 16,
    fontWeight: '600',
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  textArea: {
    minHeight: 100,
    paddingTop: 16,
  },
  durationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  durationColumn: {
    flex: 1,
    alignItems: 'center',
  },
  durationInput: {
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 12,
    padding: 12,
    fontSize: 24,
    fontWeight: '900',
    color: Colors.primary,
    textAlign: 'center',
    width: '100%',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  warningText: {
    fontSize: 12,
    marginTop: 8,
    marginLeft: 4,
  },
  durationLabel: {
    fontSize: 9,
    fontWeight: '900',
    color: Colors.textMuted,
    marginTop: 8,
    letterSpacing: 1,
  },
  helperText: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 8,
    lineHeight: 18,
  },
  durationSeparator: {
    fontSize: 24,
    fontWeight: '900',
    color: Colors.textMuted,
    marginHorizontal: 8,
    marginBottom: 20,
  },
  submitButton: {
    backgroundColor: Colors.primary,
    borderRadius: 20,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 8,
    boxShadow: '0 8px 16px rgba(8, 127, 140, 0.3)',
  },
  submitButtonDisabled: {
    backgroundColor: Colors.textMuted,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.white,
  },
});
