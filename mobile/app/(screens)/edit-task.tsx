/**
 * Edit Task Screen - Matches add-task modal styling
 * Redesigned to remove timer controls; uses save button instead
 */

import { DatePicker } from '@/components/DatePicker';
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
import {
  editTaskFormSchema,
  formStringsToEstimatedMinutes,
  RecurrenceInterval,
} from '@shared/validation/taskForm';
import {
  getElapsedSeconds,
  hoursMinsSecondsToSeconds,
  secondsToHoursMinsSecs,
} from '@shared/utils/time';
import { useTaskTags } from '@/contexts/TaskTagsContext';
import { useTasks } from '@/contexts/TasksContext';
import { posthog } from '@/lib/posthog';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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

export default function EditTaskScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<TaskURLParams>();
  const { tasks, updateTask } = useTasks();
  const { getTagsForTask, setTaskTags } = useTaskTags();

  // Find the task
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

function taskToFormState(task: NonNullable<ReturnType<typeof useTasks>['tasks'][0]>) {
  const totalMins = task.estimated_minutes || 0;
  const elapsed = getElapsedSeconds(task);
  const { hours: ah, minutes: am, seconds: as } = secondsToHoursMinsSecs(elapsed);
  return {
    title: task.name || '',
    description: task.description || '',
    priority: (TaskPriorityValueName[task.priority as TaskPriorityValue] ||
      'medium') as TaskPriorityName,
    expectedHours: Math.floor(totalMins / 60).toString(),
    expectedMins: (totalMins % 60).toString(),
    expectedSecs: '0',
    actualHours: String(ah),
    actualMins: String(am),
    actualSecs: String(as),
    projectId: task.project_id || null,
    dueDate: task.due_date ? String(task.due_date).slice(0, 10) : '',
    recurrenceInterval: (task.recurrence_interval as RecurrenceInterval) ?? null,
  };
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
  const initial = taskToFormState(task);
  const [title, setTitle] = useState(initial.title);
  const [description, setDescription] = useState(initial.description);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>(() =>
    getTagsForTask(task.id).map((t) => t.id)
  );
  const [priority, setPriority] = useState<TaskPriorityName>(initial.priority);
  const [expectedHours, setExpectedHours] = useState(initial.expectedHours);
  const [expectedMins, setExpectedMins] = useState(initial.expectedMins);
  const [expectedSecs, setExpectedSecs] = useState(initial.expectedSecs);
  const [actualHours, setActualHours] = useState(initial.actualHours);
  const [actualMins, setActualMins] = useState(initial.actualMins);
  const [actualSecs, setActualSecs] = useState(initial.actualSecs);
  const [projectId, setProjectId] = useState<string | null>(initial.projectId);
  const [dueDate, setDueDate] = useState<string>(initial.dueDate);
  const [recurrenceInterval, setRecurrenceInterval] = useState<RecurrenceInterval | null>(
    initial.recurrenceInterval
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleClose = () => {
    router.back();
  };

  const totalEstimatedHours =
    (parseInt(expectedHours) || 0) +
    (parseInt(expectedMins) || 0) / 60 +
    (parseInt(expectedSecs) || 0) / 3600;
  const isDurationInvalid = totalEstimatedHours > 10;

  const handleSave = async () => {
    const totalMinutes = formStringsToEstimatedMinutes(
      expectedHours,
      expectedMins,
      expectedSecs,
      0
    );

    const result = editTaskFormSchema.safeParse({
      title: title.trim(),
      description: description.trim() || '',
      hoursStr: expectedHours,
      minutesStr: expectedMins,
      secondsStr: expectedSecs,
      actualHoursStr: actualHours,
      actualMinutesStr: actualMins,
      actualSecondsStr: actualSecs,
      recurrence_interval: recurrenceInterval,
    });

    if (!result.success) {
      const msg = result.error.issues[0]?.message ?? 'Please fix the form errors.';
      Alert.alert('Error', msg);
      return;
    }

    const actualSeconds = hoursMinsSecondsToSeconds(
      parseInt(actualHours) || 0,
      parseInt(actualMins) || 0,
      parseInt(actualSecs) || 0
    );

    const updates: Parameters<typeof updateTask>[1] = {
      name: title.trim(),
      description: description.trim() || null,
      priority: TaskPriority[priority],
      estimated_minutes: totalMinutes,
      actual_seconds: actualSeconds,
      project_id: projectId,
      due_date: dueDate ? `${dueDate}T12:00:00.000Z` : null,
      recurrence_interval: recurrenceInterval,
    };
    // If task is running, reset started_at so the new actual_seconds becomes the timer base
    if (task?.status === 'running' && task.started_at) {
      updates.started_at = new Date().toISOString();
    }

    setIsSubmitting(true);
    const { error } = await updateTask(task.id, updates);

    if (error) {
      setIsSubmitting(false);
      Alert.alert('Error', 'Failed to update task');
      return;
    }

    await setTaskTags(task.id, selectedTagIds);

    posthog.capture(POSTHOG_EVENTS.TASK_UPDATED, {
      priority,
      estimated_minutes: totalMinutes,
      has_project: Boolean(projectId),
      has_tags: selectedTagIds.length > 0,
      has_due_date: Boolean(dueDate),
    });

    setIsSubmitting(false);
    handleClose();
  };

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
            showsVerticalScrollIndicator={false}
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}>
            {/* Title Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>TITLE</Text>
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder="e.g. Design System Sync"
                placeholderTextColor={Colors.textMuted}
                style={styles.textInput}
                accessibilityLabel="Task title"
              />
            </View>

            {/* Description Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>DESCRIPTION</Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Add details about your task…"
                placeholderTextColor={Colors.textMuted}
                style={[styles.textInput, styles.textArea]}
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                accessibilityLabel="Task description"
              />
            </View>

            {/* Tags Selection */}
            <View style={styles.inputGroup}>
              <TagChipPicker value={selectedTagIds} onChange={setSelectedTagIds} label="TAGS" />
            </View>

            {/* Project Selection */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>PROJECT</Text>
              <ProjectPicker value={projectId} onChange={setProjectId} />
            </View>

            {/* Priority Selection */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>PRIORITY</Text>
              <PriorityPicker value={priority} onChange={setPriority} />
            </View>

            {/* Due Date */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>DUE DATE (OPTIONAL)</Text>
              <DatePicker value={dueDate} onChange={setDueDate} />
            </View>

            {/* Recurrence */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>REPEATS</Text>
              <RecurrencePicker value={recurrenceInterval} onChange={setRecurrenceInterval} />
              {recurrenceInterval && (
                <Text style={styles.helperText}>
                  Completing this task will create a new one with the same details and next due
                  date.
                </Text>
              )}
            </View>

            {/* Duration Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>ESTIMATION</Text>
              <View style={styles.durationContainer}>
                <View style={styles.durationColumn}>
                  <TextInput
                    value={expectedHours === '0' ? '' : expectedHours}
                    placeholder="0"
                    placeholderTextColor={Colors.textMuted}
                    onChangeText={(v) => setExpectedHours(v.replace(/\D/g, ''))}
                    onBlur={() =>
                      setExpectedHours(
                        String(Math.min(10, Math.max(0, parseInt(expectedHours) || 0)))
                      )
                    }
                    keyboardType="number-pad"
                    style={styles.durationInput}
                    maxLength={2}
                    accessibilityLabel="Estimated hours"
                    underlineColorAndroid="transparent"
                  />
                  <Text style={styles.durationLabel}>HRS</Text>
                </View>
                <Text style={styles.durationSeparator}>:</Text>
                <View style={styles.durationColumn}>
                  <TextInput
                    value={expectedMins === '0' ? '' : expectedMins}
                    placeholder="0"
                    placeholderTextColor={Colors.textMuted}
                    onChangeText={(text) => {
                      const v = text.replace(/\D/g, '');
                      if (v === '' || parseInt(v) <= 59) setExpectedMins(v);
                    }}
                    onBlur={() => setExpectedMins(String(parseInt(expectedMins) || 0))}
                    keyboardType="number-pad"
                    style={styles.durationInput}
                    maxLength={2}
                    accessibilityLabel="Estimated minutes"
                    underlineColorAndroid="transparent"
                  />
                  <Text style={styles.durationLabel}>MINS</Text>
                </View>
                <Text style={styles.durationSeparator}>:</Text>
                <View style={styles.durationColumn}>
                  <TextInput
                    value={expectedSecs === '0' ? '' : expectedSecs}
                    placeholder="0"
                    placeholderTextColor={Colors.textMuted}
                    onChangeText={(text) => {
                      const v = text.replace(/\D/g, '');
                      if (v === '' || parseInt(v) <= 59) setExpectedSecs(v);
                    }}
                    onBlur={() => setExpectedSecs(String(parseInt(expectedSecs) || 0))}
                    keyboardType="number-pad"
                    style={styles.durationInput}
                    maxLength={2}
                    accessibilityLabel="Estimated seconds"
                    underlineColorAndroid="transparent"
                  />
                  <Text style={styles.durationLabel}>SECS</Text>
                </View>
              </View>
            </View>
            {(() => {
              const h = parseInt(expectedHours) || 0;
              const m = parseInt(expectedMins) || 0;
              const s = parseInt(expectedSecs) || 0;
              const totalHours = h + m / 60 + s / 3600;
              return totalHours > 10 ? (
                <Text style={[styles.warningText, { color: Colors.danger }]}>
                  10 is the max value. Consider breaking this into smaller tasks.
                </Text>
              ) : null;
            })()}

            {/* Elapsed Time Input */}
            <View style={styles.inputGroup}>
              <Text style={styles.label}>ELAPSED TIME</Text>
              <View style={styles.durationContainer}>
                <View style={styles.durationColumn}>
                  <TextInput
                    value={actualHours === '0' ? '' : actualHours}
                    placeholder="0"
                    placeholderTextColor={Colors.textMuted}
                    onChangeText={(v) => setActualHours(v.replace(/\D/g, ''))}
                    onBlur={() =>
                      setActualHours(String(Math.min(10, Math.max(0, parseInt(actualHours) || 0))))
                    }
                    keyboardType="number-pad"
                    style={styles.durationInput}
                    maxLength={2}
                    accessibilityLabel="Elapsed hours"
                    underlineColorAndroid="transparent"
                  />
                  <Text style={styles.durationLabel}>HRS</Text>
                </View>
                <Text style={styles.durationSeparator}>:</Text>
                <View style={styles.durationColumn}>
                  <TextInput
                    value={actualMins === '0' ? '' : actualMins}
                    placeholder="0"
                    placeholderTextColor={Colors.textMuted}
                    onChangeText={(text) => {
                      const v = text.replace(/\D/g, '');
                      if (v === '' || parseInt(v) <= 59) setActualMins(v);
                    }}
                    onBlur={() => setActualMins(String(parseInt(actualMins) || 0))}
                    keyboardType="number-pad"
                    style={styles.durationInput}
                    maxLength={2}
                    accessibilityLabel="Elapsed minutes"
                    underlineColorAndroid="transparent"
                  />
                  <Text style={styles.durationLabel}>MINS</Text>
                </View>
                <Text style={styles.durationSeparator}>:</Text>
                <View style={styles.durationColumn}>
                  <TextInput
                    value={actualSecs === '0' ? '' : actualSecs}
                    placeholder="0"
                    placeholderTextColor={Colors.textMuted}
                    onChangeText={(text) => {
                      const v = text.replace(/\D/g, '');
                      if (v === '' || parseInt(v) <= 59) setActualSecs(v);
                    }}
                    onBlur={() => setActualSecs(String(parseInt(actualSecs) || 0))}
                    keyboardType="number-pad"
                    style={styles.durationInput}
                    maxLength={2}
                    accessibilityLabel="Elapsed seconds"
                    underlineColorAndroid="transparent"
                  />
                  <Text style={styles.durationLabel}>SECS</Text>
                </View>
              </View>
            </View>

            {/* Save Button */}
            <Pressable
              onPress={handleSave}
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
