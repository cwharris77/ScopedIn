import { Colors } from '@/constants/colors';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export interface ProjectTimeEntry {
  projectName: string;
  actualMinutes: number;
}

interface TimeDistributionSectionProps {
  entries: ProjectTimeEntry[];
}

export function TimeDistributionSection({ entries }: TimeDistributionSectionProps) {
  const total = entries.reduce((s, e) => s + e.actualMinutes, 0);
  const sorted = [...entries].sort((a, b) => b.actualMinutes - a.actualMinutes).slice(0, 6);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name="pie-chart" size={20} color={Colors.primary} />
        <Text style={styles.title}>Time by Project</Text>
      </View>
      {sorted.length === 0 ? (
        <Text style={styles.empty}>No time data available</Text>
      ) : (
        <View style={styles.list}>
          {sorted.map((entry) => {
            const pct = total > 0 ? Math.round((entry.actualMinutes / total) * 100) : 0;
            const hrs = Math.floor(entry.actualMinutes / 60);
            const mins = entry.actualMinutes % 60;
            const timeLabel = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
            return (
              <View key={entry.projectName} style={styles.entryRow}>
                <View style={styles.entryHeader}>
                  <Text style={styles.entryName} numberOfLines={1}>
                    {entry.projectName}
                  </Text>
                  <Text style={styles.entryTime}>{timeLabel}</Text>
                </View>
                <View style={styles.barRow}>
                  <View style={styles.barTrack}>
                    <View style={[styles.barFill, { width: `${pct}%` }]} />
                  </View>
                  <Text style={styles.pctLabel}>{pct}%</Text>
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.backgroundCard,
    marginHorizontal: 16,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  empty: {
    fontSize: 13,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
  list: {
    gap: 14,
  },
  entryRow: {
    gap: 6,
  },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  entryName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  entryTime: {
    fontSize: 12,
    color: Colors.textSecondary,
    fontWeight: '600',
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.border,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: Colors.primary,
    minWidth: 4,
  },
  pctLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
    width: 36,
  },
});
