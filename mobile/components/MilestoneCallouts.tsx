import { Colors } from '@/constants/colors';
import { Ionicons } from '@expo/vector-icons';
import { useGoals } from '@shared/hooks/useGoals';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

function formatMilestoneType(type: string): string {
  const m = type.match(/first_(\d+)_accuracy/);
  if (m) return `First time you hit ${m[1]}% accuracy!`;
  const m2 = type.match(/first_(\d+)_tasks_week/);
  if (m2) return `First time you completed ${m2[1]} tasks in a week!`;
  return type.replace(/_/g, ' ');
}

export function MilestoneCallouts() {
  const { milestones, loading } = useGoals();

  if (loading || milestones.length === 0) return null;

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="star" size={20} color={Colors.primary} />
        <Text style={styles.title}>Milestones</Text>
      </View>
      {milestones.slice(0, 3).map((m) => (
        <View key={m.id} style={styles.row}>
          <Text style={styles.star}>★</Text>
          <Text style={styles.text}>
            {formatMilestoneType(m.milestone_type)}
            {m.achieved_at && (
              <Text style={styles.date}> ({new Date(m.achieved_at).toLocaleDateString()})</Text>
            )}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.primary + '20',
    marginHorizontal: 16,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.primary + '50',
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  star: {
    color: Colors.primary,
  },
  text: {
    flex: 1,
    fontSize: 14,
    color: Colors.text,
  },
  date: {
    color: Colors.textMuted,
    fontSize: 12,
  },
});
