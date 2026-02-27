import { Colors } from '@/constants/colors';
import { Ionicons } from '@expo/vector-icons';
import { useGoals, type UserGoal } from '@shared/hooks/useGoals';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

function formatGoalLabel(goal: UserGoal): string {
  if (goal.type === 'accuracy') {
    return `${goal.target_value}% accuracy`;
  }
  if (goal.type === 'cadence') {
    return `${goal.target_value} tasks/week`;
  }
  return `${goal.target_value} ${goal.target_unit ?? ''}`;
}

export function GoalCards() {
  const { goals, loading, getLatestCheckpoint, getStreakForGoal, deactivateGoal } = useGoals();

  if (loading) {
    return (
      <View style={styles.card}>
        <View style={styles.header}>
          <Ionicons name="flag" size={20} color={Colors.primary} />
          <Text style={styles.title}>Goals</Text>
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
          <Text style={styles.title}>Goals</Text>
        </View>
        <Text style={styles.hint}>
          Add goals in Settings to track progress. E.g. &quot;85% accuracy&quot; or &quot;5
          tasks/week&quot;.
        </Text>
      </View>
    );
  }

  const goalData = useMemo(
    () =>
      goals.map((goal) => ({
        goal,
        latest: getLatestCheckpoint(goal.id),
        streak: getStreakForGoal(goal.id),
      })),
    [goals, getLatestCheckpoint, getStreakForGoal],
  );

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="flag" size={20} color={Colors.primary} />
        <Text style={styles.title}>Goals</Text>
      </View>
      <ScrollView style={styles.goalsScroll} showsVerticalScrollIndicator={false}>
        {goalData.map(({ goal, latest, streak }) => {
          const met = latest?.achieved ?? false;

          return (
            <View key={goal.id} style={styles.goalRow}>
              <View style={[styles.iconWrap, met ? styles.iconMet : styles.iconMissed]}>
                <Ionicons
                  name={met ? 'trophy' : 'flag'}
                  size={20}
                  color={met ? Colors.success : Colors.warning}
                />
              </View>
              <View style={styles.goalContent}>
                <Text style={styles.goalLabel}>{formatGoalLabel(goal)}</Text>
                <Text style={styles.goalStatus}>
                  {latest
                    ? `Last week: ${latest.actual_value ?? '-'}${goal.type === 'accuracy' ? '%' : ''} — ${
                        met ? 'Met' : 'Missed'
                      }`
                    : 'No data yet'}
                  {streak > 0 && ` • ${streak} week streak`}
                </Text>
              </View>
              <Pressable
                onPress={() => deactivateGoal(goal.id)}
                hitSlop={12}
                style={({ pressed }) => [styles.removeBtn, pressed && styles.removeBtnPressed]}>
                <Text style={styles.removeText}>Remove</Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 16,
    padding: 12,
    marginBottom: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  loadingText: {
    fontSize: 14,
    color: Colors.textMuted,
  },
  hint: {
    fontSize: 12,
    color: Colors.textMuted,
    lineHeight: 18,
  },
  goalsScroll: {
    maxHeight: 120,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  iconMet: {
    backgroundColor: Colors.success + '30',
  },
  iconMissed: {
    backgroundColor: Colors.warning + '30',
  },
  goalContent: {
    flex: 1,
  },
  goalLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  goalStatus: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 1,
  },
  removeBtn: {
    padding: 8,
  },
  removeBtnPressed: {
    opacity: 0.7,
  },
  removeText: {
    fontSize: 12,
    color: Colors.textMuted,
  },
});
