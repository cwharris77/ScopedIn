import { Colors } from '@/constants/colors';
import { type RatioPattern } from '@shared/utils/aiPatterns';
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

interface PatternSectionProps {
  title: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  patterns: RatioPattern[];
  emptyMessage: string;
}

const CONFIDENCE_LABEL: Record<RatioPattern['confidence'], string> = {
  high: 'High',
  medium: 'Med',
  low: 'Low',
};

const CONFIDENCE_COLOR: Record<RatioPattern['confidence'], string> = {
  high: Colors.success,
  medium: Colors.warning,
  low: Colors.textMuted,
};

function ConfidenceBadge({ confidence }: { confidence: RatioPattern['confidence'] }) {
  const label = CONFIDENCE_LABEL[confidence];
  const color = CONFIDENCE_COLOR[confidence];
  return (
    <View style={[styles.badge, { borderColor: color }]}>
      <Text style={[styles.badgeText, { color }]}>{label}</Text>
    </View>
  );
}

function PatternRow({ pattern }: { pattern: RatioPattern }) {
  const pct = Math.round(Math.abs(pattern.medianRatio - 1) * 100);
  const isOver = pattern.medianRatio > 1;
  const barColor = isOver ? Colors.danger : Colors.success;
  const barWidth = Math.min(100, pct);

  return (
    <View style={styles.patternRow}>
      <View style={styles.patternHeader}>
        <Text style={styles.patternName} numberOfLines={1}>
          {pattern.group}
        </Text>
        <ConfidenceBadge confidence={pattern.confidence} />
      </View>
      <View style={styles.barRow}>
        <View style={styles.barTrack}>
          <View style={[styles.barFill, { width: `${barWidth}%`, backgroundColor: barColor }]} />
        </View>
        <Text style={[styles.barLabel, { color: barColor }]}>
          {isOver ? '+' : '-'}
          {pct}%
        </Text>
      </View>
      <Text style={styles.sampleText}>
        {pattern.sampleN} task{pattern.sampleN !== 1 ? 's' : ''} ·{' '}
        {isOver ? 'takes longer than estimated' : 'faster than estimated'}
      </Text>
    </View>
  );
}

export function PatternSection({ title, icon, patterns, emptyMessage }: PatternSectionProps) {
  const top = patterns.slice(0, 5);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <Ionicons name={icon} size={20} color={Colors.primary} />
        <Text style={styles.title}>{title}</Text>
      </View>
      {top.length === 0 ? (
        <Text style={styles.empty}>{emptyMessage}</Text>
      ) : (
        <View style={styles.list}>
          {top.map((p, i) => (
            <PatternRow key={`${p.groupType}-${p.group}-${i}`} pattern={p} />
          ))}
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
    gap: 16,
  },
  patternRow: {
    gap: 6,
  },
  patternHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  patternName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  badge: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: {
    fontSize: 9,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
    minWidth: 4,
  },
  barLabel: {
    fontSize: 12,
    fontWeight: '700',
    width: 40,
  },
  sampleText: {
    fontSize: 11,
    color: Colors.textMuted,
  },
});
