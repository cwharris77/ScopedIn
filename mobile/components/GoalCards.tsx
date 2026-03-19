import { Colors } from '@/constants/colors';
import { posthog } from '@/lib/posthog';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import { GOALS_UI_COPY } from '@shared/constants/goalsUi';
import { useGoals } from '@shared/hooks/useGoals';
import { useProfile } from '@shared/hooks/useProfile';
import { formatGoalLabel } from '@shared/utils/goals';
import { getTierLimits } from '@shared/utils/tierGating';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

export function GoalCards() {
  const router = useRouter();
  const { goals, loading, getLatestCheckpoint, getStreakForGoal, deactivateGoal, addGoal } =
    useGoals();
  const { tier } = useProfile();
  const tierLimits = getTierLimits(tier);
  const goalsAtLimit = goals.length >= tierLimits.maxActiveGoals;
  const isFree = tier !== 'pro';

  const [newGoalType, setNewGoalType] = useState<'accuracy' | 'cadence'>('accuracy');
  const [newGoalValue, setNewGoalValue] = useState('85');
  const [addingGoal, setAddingGoal] = useState(false);

  let addGoalLabel = 'Add';
  if (goalsAtLimit) addGoalLabel = 'Upgrade';
  else if (addingGoal) addGoalLabel = '…';

  const goalData = useMemo(
    () =>
      goals.map((goal) => ({
        goal,
        latest: getLatestCheckpoint(goal.id),
        streak: getStreakForGoal(goal.id),
      })),
    [goals, getLatestCheckpoint, getStreakForGoal]
  );

  const handleRemove = (goalId: string, goalType: string) => {
    posthog.capture(POSTHOG_EVENTS.GOAL_REMOVED, { goal_type: goalType });
    deactivateGoal(goalId);
  };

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
          <View style={styles.addRow}>
            <View style={styles.typePills}>
              <Pressable
                style={[styles.pill, newGoalType === 'accuracy' && styles.pillActive]}
                onPress={() => setNewGoalType('accuracy')}
                accessibilityRole="button"
                accessibilityState={{ selected: newGoalType === 'accuracy' }}>
                <Text
                  style={[styles.pillText, newGoalType === 'accuracy' && styles.pillTextActive]}>
                  Accuracy
                </Text>
              </Pressable>
              <Pressable
                style={[styles.pill, newGoalType === 'cadence' && styles.pillActive]}
                onPress={() => setNewGoalType('cadence')}
                accessibilityRole="button"
                accessibilityState={{ selected: newGoalType === 'cadence' }}>
                <Text style={[styles.pillText, newGoalType === 'cadence' && styles.pillTextActive]}>
                  Tasks/wk
                </Text>
              </Pressable>
            </View>
            <TextInput
              value={newGoalValue}
              onChangeText={setNewGoalValue}
              keyboardType="numeric"
              placeholder={newGoalType === 'accuracy' ? '85' : '5'}
              placeholderTextColor={Colors.textMuted}
              style={styles.addInput}
              accessibilityLabel="Goal target value"
            />
            <Pressable
              style={[
                styles.addBtn,
                (addingGoal || goals.some((g) => g.type === newGoalType)) && styles.addBtnDisabled,
              ]}
              onPress={async () => {
                if (goalsAtLimit) {
                  router.push('/(screens)/upgrade');
                  return;
                }
                const val = parseInt(newGoalValue, 10);
                if (isNaN(val) || val < 1) return;
                if (goals.some((g) => g.type === newGoalType)) return;
                setAddingGoal(true);
                await addGoal({
                  type: newGoalType,
                  target_value: val,
                  target_unit: newGoalType === 'accuracy' ? 'percent' : 'tasks_per_week',
                });
                posthog.capture(POSTHOG_EVENTS.GOAL_ADDED, {
                  goal_type: newGoalType,
                  target_value: val,
                });
                setAddingGoal(false);
              }}
              disabled={addingGoal || goals.some((g) => g.type === newGoalType)}
              accessibilityRole="button"
              accessibilityLabel={goalsAtLimit ? 'Upgrade' : 'Add goal'}>
              <Text style={styles.addBtnText}>{addGoalLabel}</Text>
            </Pressable>
          </View>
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
                <Text style={styles.goalLabel}>{formatGoalLabel(goal)}</Text>
                <Text style={styles.goalStatus}>
                  {latest
                    ? `Last wk: ${latest.actual_value ?? '-'}${goal.type === 'accuracy' ? '%' : ''} · ${met ? 'Met' : 'Missed'}`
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
    maxHeight: 320,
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
    maxHeight: 140,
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
    width: 48,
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
});
