/**
 * Full-screen focus / Pomodoro session for a single task (Pro).
 */

import { Colors } from '@/constants/colors';
import {
  cancelFocusNotifications,
  playFocusPhaseBoundaryAlert,
  scheduleFocusBoundaryNotification,
} from '@/notifications/focusNotifications';
import { useTasks } from '@/contexts/TasksContext';
import { posthog } from '@/lib/posthog';
import { FOCUS_PRESETS, FOCUS_PRESET_IDS, type FocusPresetId } from '@shared/constants/focusTimer';
import { useFocusTimer } from '@shared/hooks/useFocusTimer';
import { useProfile } from '@shared/hooks/useProfile';
import { getTierLimits } from '@shared/utils/tierGating';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function FocusSessionScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tier, loading: profileLoading } = useProfile();
  const { tasks, startTask, pauseTask } = useTasks();

  const task = id ? tasks.find((t) => t.id === id) : undefined;
  const allFocusPresets = getTierLimits(tier).allFocusPresets;

  const onAnalytics = useCallback((event: string, props: Record<string, unknown>) => {
    posthog.capture(event, props as Parameters<typeof posthog.capture>[1]);
  }, []);

  const onPhaseBoundaryAlert = useCallback(() => {
    void playFocusPhaseBoundaryAlert();
  }, []);

  const {
    state,
    preset,
    countdownLabel,
    setPresetId,
    startSession,
    endSession,
    pauseFocus,
    resumeFocus,
    skipBreak,
  } = useFocusTimer({
    taskId: id ?? '',
    startTask,
    pauseTask,
    onAnalytics,
    onPhaseBoundaryAlert,
  });

  /* eslint-disable-next-line no-restricted-syntax -- reschedule local notifications when focus phase/deadline changes */
  useEffect(() => {
    if (!id || !task?.name) return;
    if (
      state.phase === 'idle' ||
      state.phase === 'paused' ||
      state.phase === 'break_ended' ||
      !state.phaseEndsAt
    ) {
      void cancelFocusNotifications(id);
      return;
    }
    const fireAt = new Date(state.phaseEndsAt);
    const kind = state.phase === 'work' ? 'break_start' : 'work_resume';
    void scheduleFocusBoundaryNotification(id, task.name, fireAt, kind);
  }, [id, task?.name, state.phase, state.phaseEndsAt]);

  const phaseLabel = useMemo(() => {
    if (state.phase === 'idle') return 'Ready';
    if (state.phase === 'work') return 'Focus';
    if (state.phase === 'break') return 'Break';
    if (state.phase === 'break_ended') return 'Break done';
    return state.paused?.basePhase === 'work' ? 'Paused · Focus' : 'Paused · Break';
  }, [state.phase, state.paused?.basePhase]);

  const handleEnd = useCallback(async () => {
    await endSession();
    void cancelFocusNotifications(id ?? '');
    router.back();
  }, [endSession, id, router]);

  if (profileLoading) {
    return (
      <SafeAreaView style={styles.safe}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </SafeAreaView>
    );
  }

  if (!id || !task) {
    return (
      <SafeAreaView style={styles.safe}>
        <Text style={styles.errorText}>Task not found</Text>
        <Pressable onPress={() => router.back()} style={styles.secondaryBtn}>
          <Text style={styles.secondaryBtnText}>Go back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => void handleEnd()}
          style={styles.iconBtn}
          accessibilityRole="button"
          accessibilityLabel="End focus and go back">
          <Ionicons name="chevron-back" size={26} color={Colors.text} />
        </Pressable>
        <Text style={styles.topTitle}>Focus</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.taskName} numberOfLines={3}>
          {task.name}
        </Text>

        <Text style={[styles.phasePill, state.phase === 'break' && styles.phasePillBreak]}>
          {phaseLabel}
        </Text>

        <Text style={styles.countdown}>{state.phase === 'idle' ? '— : —' : countdownLabel}</Text>
        <Text style={styles.presetHint}>
          {preset.label} · {preset.workMin}m work
        </Text>

        {state.phase === 'idle' ? (
          <View style={styles.presetRow}>
            {FOCUS_PRESET_IDS.map((pid) => {
              const p = pid === state.presetId;
              const label = FOCUS_PRESETS[pid].label;
              const locked = !allFocusPresets && pid !== 'pomodoro';
              return (
                <View key={pid} style={styles.presetChipCell}>
                  <Pressable
                    onPress={() => {
                      if (locked) {
                        router.push({
                          pathname: '/(screens)/upgrade',
                          params: { feature: 'focus_presets' },
                        });
                        return;
                      }
                      setPresetId(pid as FocusPresetId);
                    }}
                    style={[
                      styles.presetChip,
                      p && styles.presetChipOn,
                      locked && styles.presetChipLocked,
                    ]}>
                    <Text
                      style={[
                        styles.presetChipText,
                        p && styles.presetChipTextOn,
                        locked && styles.presetChipTextLocked,
                      ]}
                      numberOfLines={2}>
                      {locked ? `${label}\n· Pro` : label}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : null}

        <View style={styles.actions}>
          {state.phase === 'idle' ? (
            <Pressable
              onPress={() => void startSession()}
              style={styles.primaryBtn}
              accessibilityRole="button"
              accessibilityLabel="Start focus session">
              <Text style={styles.primaryBtnText}>Start focus</Text>
            </Pressable>
          ) : (
            <>
              {state.phase === 'paused' ? (
                <Pressable onPress={() => void resumeFocus()} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>Resume</Text>
                </Pressable>
              ) : state.phase === 'break_ended' ? (
                <Pressable onPress={() => void skipBreak()} style={styles.primaryBtn}>
                  <Text style={styles.primaryBtnText}>Start focus</Text>
                </Pressable>
              ) : (
                <Pressable onPress={() => void pauseFocus()} style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>Pause</Text>
                </Pressable>
              )}
              {(state.phase === 'break' ||
                (state.phase === 'paused' && state.paused?.basePhase === 'break')) && (
                <Pressable onPress={() => void skipBreak()} style={styles.skipBtn}>
                  <Text style={styles.skipBtnText}>Skip break</Text>
                </Pressable>
              )}
              <Pressable
                onPress={() => void handleEnd()}
                style={styles.endBtn}
                accessibilityRole="button"
                accessibilityLabel="End focus session">
                <Text style={styles.endBtnText}>End focus</Text>
              </Pressable>
            </>
          )}
        </View>

        {state.phase !== 'idle' && state.workSegmentsCompleted > 0 ? (
          <Text style={styles.stats}>Work blocks this session: {state.workSegmentsCompleted}</Text>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.backgroundSecondary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
  },
  scroll: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    alignItems: 'center',
  },
  taskName: {
    marginTop: 12,
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 28,
  },
  phasePill: {
    marginTop: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: Colors.primary,
    color: Colors.white,
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    overflow: 'hidden',
  },
  phasePillBreak: {
    backgroundColor: Colors.success,
    color: Colors.white,
  },
  countdown: {
    marginTop: 28,
    fontSize: 64,
    fontWeight: '800',
    color: Colors.text,
    fontVariant: ['tabular-nums'],
  },
  presetHint: {
    marginTop: 8,
    fontSize: 15,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  presetRow: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 340,
    alignSelf: 'center',
    gap: 8,
    marginTop: 28,
  },
  /** `Pressable` sizes to content; cell gets equal flex so every chip is the same width. */
  presetChipCell: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
  },
  presetChip: {
    width: '100%',
    paddingHorizontal: 4,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: Colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetChipOn: {
    borderColor: Colors.primary,
    backgroundColor: `${Colors.primary}18`,
  },
  presetChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  presetChipTextOn: {
    color: Colors.primary,
  },
  presetChipLocked: {
    opacity: 0.4,
  },
  presetChipTextLocked: {
    color: Colors.textMuted,
  },
  actions: {
    marginTop: 36,
    width: '100%',
    gap: 12,
    maxWidth: 340,
  },
  primaryBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 16,
    borderRadius: 16,
    alignItems: 'center',
  },
  primaryBtnText: {
    fontSize: 17,
    fontWeight: '800',
    color: '#fff',
  },
  secondaryBtn: {
    backgroundColor: Colors.backgroundSecondary,
    paddingVertical: 14,
    borderRadius: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  secondaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  skipBtn: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  skipBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.primary,
  },
  endBtn: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  endBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.danger,
  },
  stats: {
    marginTop: 24,
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  errorText: {
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 40,
  },
});
