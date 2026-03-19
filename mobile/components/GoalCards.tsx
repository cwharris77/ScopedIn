import { Colors } from '@/constants/colors';
import { useProjects } from '@/contexts/ProjectsContext';
import { useTags } from '@/contexts/TagsContext';
import { posthog } from '@/lib/posthog';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import { GOALS_UI_COPY } from '@shared/constants/goalsUi';
import { useGoals } from '@shared/hooks/useGoals';
import { useProfile } from '@shared/hooks/useProfile';
import {
  formatCheckpointActualSuffix,
  formatGoalHeading,
  isDuplicateActiveGoal,
} from '@shared/utils/goals';
import { getTierLimits } from '@shared/utils/tierGating';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

type GoalTypePill = 'accuracy' | 'cadence' | 'hours';

export function GoalCards() {
  const router = useRouter();
  const { goals, loading, getLatestCheckpoint, getStreakForGoal, deactivateGoal, addGoal } =
    useGoals();
  const { projects } = useProjects();
  const { tags } = useTags();
  const { tier } = useProfile();
  const tierLimits = getTierLimits(tier);
  const goalsAtLimit = goals.length >= tierLimits.maxActiveGoals;
  const isFree = tier !== 'pro';

  const [newGoalType, setNewGoalType] = useState<GoalTypePill>('accuracy');
  const [newGoalValue, setNewGoalValue] = useState('85');
  const [scopeMode, setScopeMode] = useState<'all' | 'project' | 'tag'>('all');
  const [scopeProjectId, setScopeProjectId] = useState<string | null>(null);
  const [scopeTagId, setScopeTagId] = useState<string | null>(null);
  const [scopeModalOpen, setScopeModalOpen] = useState(false);
  const [addingGoal, setAddingGoal] = useState(false);

  const scopeProject = scopeMode === 'project' ? scopeProjectId : null;
  const scopeTag = scopeMode === 'tag' ? scopeTagId : null;
  const scopeIncomplete =
    (scopeMode === 'project' && !scopeProjectId) || (scopeMode === 'tag' && !scopeTagId);
  const duplicateGoal = isDuplicateActiveGoal(goals, newGoalType, scopeProject, scopeTag);

  let addGoalLabel = 'Add';
  if (goalsAtLimit) addGoalLabel = 'Upgrade';
  else if (addingGoal) addGoalLabel = '…';

  const scopeLabel = useMemo(() => {
    if (scopeMode === 'all') return 'All tasks';
    if (scopeMode === 'project') {
      const n = projects.find((p) => p.id === scopeProjectId)?.name;
      return n ? n : 'Pick project';
    }
    const n = tags.find((t) => t.id === scopeTagId)?.name;
    return n ? `#${n}` : 'Pick tag';
  }, [scopeMode, scopeProjectId, scopeTagId, projects, tags]);

  const goalData = useMemo(
    () =>
      goals.map((goal) => ({
        goal,
        latest: getLatestCheckpoint(goal.id),
        streak: getStreakForGoal(goal.id),
      })),
    [goals, getLatestCheckpoint, getStreakForGoal]
  );

  const parseTarget = (): number | null => {
    if (newGoalType === 'hours') {
      const v = parseFloat(newGoalValue.replace(',', '.'));
      if (Number.isNaN(v) || v < 0.5 || v > 168) return null;
      return Math.round(v * 10) / 10;
    }
    const v = parseInt(newGoalValue, 10);
    if (Number.isNaN(v) || v < 1) return null;
    if (newGoalType === 'accuracy' && v > 100) return null;
    if (newGoalType === 'cadence' && v > 50) return null;
    return v;
  };

  const handleRemove = (goalId: string, goalType: string) => {
    posthog.capture(POSTHOG_EVENTS.GOAL_REMOVED, { goal_type: goalType });
    deactivateGoal(goalId);
  };

  const renderScopeModal = () => (
    <Modal
      visible={scopeModalOpen}
      transparent
      animationType="fade"
      onRequestClose={() => setScopeModalOpen(false)}>
      <View style={styles.modalOuter}>
        <Pressable style={styles.modalBackdropFill} onPress={() => setScopeModalOpen(false)} />
        <View style={styles.modalSheet}>
          <Text style={styles.modalTitle}>Goal scope</Text>
          <Pressable
            style={[styles.modalRow, scopeMode === 'all' && styles.modalRowSelected]}
            onPress={() => {
              setScopeMode('all');
              setScopeProjectId(null);
              setScopeTagId(null);
              setScopeModalOpen(false);
            }}>
            <Text style={styles.modalRowText}>All tasks</Text>
            {scopeMode === 'all' && <Ionicons name="checkmark" size={18} color={Colors.primary} />}
          </Pressable>
          <Text style={styles.modalSection}>Projects</Text>
          <ScrollView style={styles.modalScroll} nestedScrollEnabled>
            {projects.map((p) => {
              const sel = scopeMode === 'project' && scopeProjectId === p.id;
              return (
                <Pressable
                  key={p.id}
                  style={[styles.modalRow, sel && styles.modalRowSelected]}
                  onPress={() => {
                    setScopeMode('project');
                    setScopeProjectId(p.id);
                    setScopeTagId(null);
                    setScopeModalOpen(false);
                  }}>
                  <View
                    style={[styles.colorDot, { backgroundColor: p.color || Colors.textMuted }]}
                  />
                  <Text style={styles.modalRowText} numberOfLines={1}>
                    {p.name}
                  </Text>
                  {sel && <Ionicons name="checkmark" size={18} color={Colors.primary} />}
                </Pressable>
              );
            })}
          </ScrollView>
          <Text style={styles.modalSection}>Tags</Text>
          <ScrollView style={styles.modalScrollSmall} nestedScrollEnabled>
            {tags.map((t) => {
              const sel = scopeMode === 'tag' && scopeTagId === t.id;
              return (
                <Pressable
                  key={t.id}
                  style={[styles.modalRow, sel && styles.modalRowSelected]}
                  onPress={() => {
                    setScopeMode('tag');
                    setScopeTagId(t.id);
                    setScopeProjectId(null);
                    setScopeModalOpen(false);
                  }}>
                  <Text style={styles.modalRowText} numberOfLines={1}>
                    #{t.name}
                  </Text>
                  {sel && <Ionicons name="checkmark" size={18} color={Colors.primary} />}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  const renderAddRow = () => {
    if (loading) return null;
    return (
      <View style={styles.addSection}>
        {goalsAtLimit ? (
          <Pressable
            onPress={() => router.push('/(screens)/upgrade')}
            accessibilityRole="button"
            accessibilityLabel="Upgrade for more goals">
            <Text style={styles.upgradeLink}>Unlock more goals on Pro →</Text>
          </Pressable>
        ) : (
          <>
            <View style={styles.addRow}>
              <View style={styles.typePills}>
                <Pressable
                  style={[styles.pill, newGoalType === 'accuracy' && styles.pillActive]}
                  onPress={() => {
                    setNewGoalType('accuracy');
                    setNewGoalValue('85');
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: newGoalType === 'accuracy' }}>
                  <Text
                    style={[styles.pillText, newGoalType === 'accuracy' && styles.pillTextActive]}>
                    Accuracy
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.pill, newGoalType === 'cadence' && styles.pillActive]}
                  onPress={() => {
                    setNewGoalType('cadence');
                    setNewGoalValue('5');
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: newGoalType === 'cadence' }}>
                  <Text
                    style={[styles.pillText, newGoalType === 'cadence' && styles.pillTextActive]}>
                    Tasks/wk
                  </Text>
                </Pressable>
                <Pressable
                  style={[styles.pill, newGoalType === 'hours' && styles.pillActive]}
                  onPress={() => {
                    setNewGoalType('hours');
                    setNewGoalValue('10');
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: newGoalType === 'hours' }}>
                  <Text style={[styles.pillText, newGoalType === 'hours' && styles.pillTextActive]}>
                    Hours/wk
                  </Text>
                </Pressable>
              </View>
              <TextInput
                value={newGoalValue}
                onChangeText={setNewGoalValue}
                keyboardType={newGoalType === 'hours' ? 'decimal-pad' : 'number-pad'}
                placeholder={
                  newGoalType === 'accuracy' ? '85' : newGoalType === 'cadence' ? '5' : '10'
                }
                placeholderTextColor={Colors.textMuted}
                style={styles.addInput}
                accessibilityLabel="Goal target value"
              />
              <Pressable
                style={[
                  styles.addBtn,
                  (addingGoal || duplicateGoal || scopeIncomplete) && styles.addBtnDisabled,
                ]}
                onPress={async () => {
                  if (goalsAtLimit) {
                    router.push('/(screens)/upgrade');
                    return;
                  }
                  const val = parseTarget();
                  if (val == null || scopeIncomplete || duplicateGoal) return;
                  setAddingGoal(true);
                  const unit =
                    newGoalType === 'accuracy'
                      ? 'percent'
                      : newGoalType === 'cadence'
                        ? 'tasks_per_week'
                        : 'hours_per_week';
                  await addGoal({
                    type: newGoalType,
                    target_value: val,
                    target_unit: unit,
                    project_id: scopeProject,
                    tag_id: scopeTag,
                  });
                  posthog.capture(POSTHOG_EVENTS.GOAL_ADDED, {
                    goal_type: newGoalType,
                    target_value: val,
                    scope: scopeMode,
                  });
                  setAddingGoal(false);
                }}
                disabled={addingGoal || duplicateGoal || scopeIncomplete}
                accessibilityRole="button"
                accessibilityLabel={goalsAtLimit ? 'Upgrade' : 'Add goal'}>
                <Text style={styles.addBtnText}>{addGoalLabel}</Text>
              </Pressable>
            </View>
            <Pressable
              style={styles.scopeTrigger}
              onPress={() => setScopeModalOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`Goal scope: ${scopeLabel}`}>
              <Text style={styles.scopeTriggerLabel}>Scope</Text>
              <Text style={styles.scopeTriggerValue} numberOfLines={1}>
                {scopeLabel}
              </Text>
              <Ionicons name="chevron-forward" size={16} color={Colors.textMuted} />
            </Pressable>
            {renderScopeModal()}
          </>
        )}
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.card}>
        <View style={styles.header}>
          <Ionicons name="flag" size={20} color={Colors.primary} />
          <Text style={styles.title}>{GOALS_UI_COPY.sectionTitle}</Text>
        </View>
        <Text style={styles.loadingText}>Loading goals…</Text>
      </View>
    );
  }

  if (goals.length === 0) {
    return (
      <View style={styles.card}>
        <View style={styles.header}>
          <Ionicons name="flag" size={20} color={Colors.primary} />
          <Text style={styles.title}>{GOALS_UI_COPY.sectionTitle}</Text>
        </View>
        <Text style={styles.hint}>{GOALS_UI_COPY.introShort}</Text>
        <Text style={styles.emptyHint}>{GOALS_UI_COPY.emptyHint}</Text>
        {isFree && (
          <View style={styles.limitBox}>
            <Text style={styles.limitTitle}>{GOALS_UI_COPY.freeLimitTitle}</Text>
            <Text style={styles.limitBody}>{GOALS_UI_COPY.freeLimitBody}</Text>
          </View>
        )}
        {renderAddRow()}
      </View>
    );
  }

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="flag" size={20} color={Colors.primary} />
        <View style={styles.headerText}>
          <Text style={styles.title}>{GOALS_UI_COPY.sectionTitle}</Text>
          <Text style={styles.subtitle}>{GOALS_UI_COPY.introShort}</Text>
        </View>
      </View>
      <ScrollView style={styles.goalsScroll} showsVerticalScrollIndicator={false}>
        {goalData.map(({ goal, latest, streak }) => {
          const met = latest?.achieved ?? false;

          return (
            <View key={goal.id} style={styles.goalRow}>
              <View style={[styles.iconWrap, met ? styles.iconMet : styles.iconMissed]}>
                <Ionicons
                  name={met ? 'trophy' : 'flag'}
                  size={18}
                  color={met ? Colors.success : Colors.warning}
                />
              </View>
              <View style={styles.goalContent}>
                <Text style={styles.goalLabel} numberOfLines={2}>
                  {formatGoalHeading(goal, {
                    projectName: goal.project_id
                      ? projects.find((p) => p.id === goal.project_id)?.name
                      : null,
                    tagName: goal.tag_id ? tags.find((t) => t.id === goal.tag_id)?.name : null,
                  })}
                </Text>
                <Text style={styles.goalStatus}>
                  {latest
                    ? `Last wk: ${formatCheckpointActualSuffix(goal, latest.actual_value)} · ${met ? 'Met' : 'Missed'}`
                    : 'No data yet'}
                  {streak > 0 && ` · ${streak}wk streak`}
                </Text>
              </View>
              <Pressable
                onPress={() => handleRemove(goal.id, goal.type)}
                hitSlop={12}
                style={({ pressed }) => [styles.removeBtn, pressed && styles.removeBtnPressed]}
                accessibilityRole="button"
                accessibilityLabel="Remove goal">
                <Text style={styles.removeText}>Remove</Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
      {renderAddRow()}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 16,
    padding: 12,
    marginBottom: 0,
    maxHeight: 400,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  subtitle: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
    lineHeight: 14,
  },
  loadingText: {
    fontSize: 14,
    color: Colors.textMuted,
  },
  hint: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 17,
    marginBottom: 6,
  },
  emptyHint: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 8,
    lineHeight: 17,
  },
  limitBox: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.backgroundSecondary,
    padding: 10,
    marginBottom: 10,
  },
  limitTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
  },
  limitBody: {
    fontSize: 11,
    color: Colors.textSecondary,
    marginTop: 4,
    lineHeight: 15,
  },
  goalsScroll: {
    maxHeight: 180,
    marginBottom: 4,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  iconMet: {
    backgroundColor: Colors.success + '30',
  },
  iconMissed: {
    backgroundColor: Colors.warning + '30',
  },
  goalContent: {
    flex: 1,
    minWidth: 0,
  },
  goalLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.text,
  },
  goalStatus: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 2,
    lineHeight: 14,
  },
  removeBtn: {
    padding: 6,
  },
  removeBtnPressed: {
    opacity: 0.7,
  },
  removeText: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  addSection: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 10,
    gap: 8,
  },
  upgradeLink: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.primary,
  },
  addRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  typePills: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pillActive: {
    backgroundColor: Colors.primary + '30',
    borderColor: Colors.primary,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '500',
    color: Colors.textSecondary,
  },
  pillTextActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  addInput: {
    width: 56,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 8,
    fontSize: 14,
    color: Colors.text,
  },
  addBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addBtnDisabled: {
    opacity: 0.5,
  },
  addBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: Colors.white,
  },
  scopeTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    backgroundColor: Colors.background,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  scopeTriggerLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textMuted,
  },
  scopeTriggerValue: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: Colors.text,
    minWidth: 0,
  },
  modalOuter: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalBackdropFill: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  modalSheet: {
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 16,
    padding: 16,
    maxHeight: '85%',
    borderWidth: 1,
    borderColor: Colors.border,
    zIndex: 1,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 12,
  },
  modalSection: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.textMuted,
    marginTop: 8,
    marginBottom: 6,
    textTransform: 'uppercase',
  },
  modalScroll: {
    maxHeight: 160,
  },
  modalScrollSmall: {
    maxHeight: 120,
  },
  modalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 10,
  },
  modalRowSelected: {
    backgroundColor: Colors.primary + '18',
  },
  modalRowText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
    minWidth: 0,
  },
  colorDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
});
