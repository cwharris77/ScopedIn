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

const ON_TARGET_THRESHOLD = 0.1;
// Center of track = 100% of estimate. Each half = 1.0 ratio unit.
const HALF_WIDTH_PCT = 50;

function PatternRow({ pattern }: { pattern: RatioPattern }) {
  const isOnTarget = Math.abs(pattern.medianRatio - 1) <= ON_TARGET_THRESHOLD;
  const isOver = pattern.medianRatio > 1;

  const baseRatio = Math.min(pattern.medianRatio, 1);
  const baseWidthPct = baseRatio * HALF_WIDTH_PCT;

  const overflowRatio = Math.max(0, pattern.medianRatio - 1);
  const overflowWidthPct = Math.min(overflowRatio * HALF_WIDTH_PCT, HALF_WIDTH_PCT);

  const overMultiplier = pattern.medianRatio.toFixed(1);
  const underMultiplier = (1 / pattern.medianRatio).toFixed(1);

  let label: string;
  let labelColor: string;
  let description: string;
  if (isOnTarget) {
    label = 'on target';
    labelColor = Colors.success;
    description = 'estimates accurate';
  } else if (isOver) {
    label = `${overMultiplier}× longer`;
    labelColor = Colors.danger;
    description = `takes ${overMultiplier}× longer than estimated`;
  } else {
    label = `${underMultiplier}× faster`;
    labelColor = Colors.success;
    description = `finishes ${underMultiplier}× faster than estimated`;
  }

  return (
    <View style={styles.patternRow}>
      <View style={styles.nameRow}>
        <Text style={styles.patternName} numberOfLines={1}>
          {pattern.group}
        </Text>
        <Text style={[styles.barLabel, { color: labelColor }]}>{label}</Text>
      </View>
      {/* Bar: full width, overflow:visible (RN default) so tick can protrude */}
      <View style={styles.barRow}>
        <View style={styles.barOuter}>
          {/* Inner clipping container for the colored bars only */}
          <View style={styles.barClip}>
            {/* Green base bar */}
            <View
              style={[
                styles.barSegment,
                { width: `${baseWidthPct}%`, backgroundColor: Colors.success },
              ]}
            />
            {/* Red overflow bar */}
            {isOver && <View style={[styles.overflowBar, { width: `${overflowWidthPct}%` }]} />}
          </View>
          {/* Center tick — sibling of barClip, not inside it, so it can extend above/below */}
          <View style={styles.centerTick} />
        </View>
      </View>
      <Text style={styles.sampleText}>
        {pattern.sampleN} task{pattern.sampleN !== 1 ? 's' : ''} · {description}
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
      <Text style={styles.subtitle}>
        How actual time spent compares to your estimates, across completed tasks.
      </Text>
      {top.length === 0 ? (
        <Text style={styles.empty}>{emptyMessage}</Text>
      ) : (
        <>
          {/* Axis labels */}
          <View style={styles.axisRow}>
            <View style={{ flex: 1 }} />
            <Text style={styles.axisLabel}>estimate</Text>
            <Text style={[styles.axisLabel, styles.axisRight]}>over →</Text>
          </View>
          <View style={styles.list}>
            {top.map((p, i) => (
              <PatternRow key={`${p.groupType}-${p.group}-${i}`} pattern={p} />
            ))}
          </View>
          <View style={styles.footnoteRow}>
            <Text style={styles.footnote}>
              The line marks 100% of your estimate. Red = went over.
            </Text>
          </View>
        </>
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
    marginBottom: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  subtitle: {
    fontSize: 12,
    color: Colors.textMuted,
    marginBottom: 12,
  },
  empty: {
    fontSize: 13,
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
  axisRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  axisLabel: {
    fontSize: 10,
    color: Colors.textMuted,
  },
  axisRight: {
    flex: 1,
    textAlign: 'right',
  },
  list: {
    gap: 16,
  },
  patternRow: {
    gap: 4,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  patternName: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
  },
  barRow: {
    // full width — no inline label
  },
  // Outer wrapper: overflow visible (RN default) so tick can protrude above/below
  barOuter: {
    flex: 1,
    height: 8,
    justifyContent: 'center',
    position: 'relative',
  },
  // Inner clipping container — clips the colored bars, sits on top of the bg
  barClip: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: Colors.border,
    borderRadius: 4,
    overflow: 'hidden',
  },
  // Colored bar segment — left-anchored inside the clip
  barSegment: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 4,
  },
  // Red overflow bar — starts at 50% (left: '50%')
  overflowBar: {
    position: 'absolute',
    left: '50%',
    top: 0,
    bottom: 0,
    backgroundColor: Colors.danger,
    borderRadius: 4,
  },
  // Center tick — sibling of barClip so it protrudes above/below barOuter bounds
  centerTick: {
    position: 'absolute',
    left: '50%',
    top: -4,
    bottom: -4,
    width: 2,
    marginLeft: -1,
    backgroundColor: 'rgba(255,255,255,0.7)',
    borderRadius: 1,
  },
  barLabel: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'right',
  },
  sampleText: {
    fontSize: 11,
    color: Colors.textMuted,
  },
  footnoteRow: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  footnote: {
    fontSize: 10,
    color: Colors.textMuted,
  },
});
