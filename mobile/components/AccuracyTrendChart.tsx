import { Colors } from '@/constants/colors';
import { useCompletedTasksInRange } from '@/hooks/useCompletedTasksInRange';
import { calculatePerTaskAccuracy } from '@/utils/accuracy';
import { getDateRangeForPeriod, type DateRangeOption } from '@shared/utils/dateRange';
import {
  type TrendPoint,
  perTaskAccuracyTrend,
  groupedByDaysTrend,
  monthlyAccuracyTrend,
} from '@shared/utils/trends';
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import Popover from 'react-native-popover-view';
import { SegmentPicker, type SegmentOption } from './SegmentPicker';

interface TaskWithDates {
  estimated_minutes?: number | null;
  actual_seconds?: number | null;
  completed_at?: string | null;
}

interface AccuracyTrendChartProps {
  tasks: TaskWithDates[];
}

const RANGE_OPTIONS: SegmentOption<DateRangeOption>[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

const CHART_HEIGHT = 200;
const DOT_SIZE = 8;
const Y_TICKS = [0, 25, 50, 75, 100];
const Y_LABEL_WIDTH = 32;

const RANGE_TOOLTIPS: Record<DateRangeOption, string> = {
  week: "One point per task. Each point shows that task's scoping accuracy.",
  month: 'Tasks grouped into 3-day buckets. Each point shows accuracy for that period.',
  year: "Tasks grouped by month. Each point shows accuracy for that month's completed tasks.",
};

export function AccuracyTrendChart({ tasks: completedTasks }: AccuracyTrendChartProps) {
  const [range, setRange] = useState<DateRangeOption>('month');
  const [chartWidth, setChartWidth] = useState(0);

  const { tasks, loading: rangeLoading } = useCompletedTasksInRange(completedTasks, range);

  const data: TrendPoint[] = useMemo(() => {
    if (range === 'week') return perTaskAccuracyTrend(tasks);
    if (range === 'month') {
      const { start } = getDateRangeForPeriod('month');
      return groupedByDaysTrend(tasks, start, 3);
    }
    return monthlyAccuracyTrend(tasks);
  }, [tasks, range]);

  const overallAccuracy = useMemo(() => calculatePerTaskAccuracy(tasks), [tasks]);

  const chartData = useMemo(
    () => (rangeLoading && data.length === 0 ? [] : data),
    [rangeLoading, data]
  );
  const lastStableRef = useRef<{ data: TrendPoint[]; overall: number }>({ data: [], overall: 0 });
  useEffect(() => {
    if (chartData.length > 0) lastStableRef.current = { data: chartData, overall: overallAccuracy };
  }, [chartData, overallAccuracy]);
  const useStale = rangeLoading && chartData.length === 0;
  const displayData = useStale ? lastStableRef.current.data : chartData;
  const displayAccuracy = useStale ? lastStableRef.current.overall : overallAccuracy;
  const hasData = displayData.length > 0;

  const maxLabels = 6;
  const labelStep = Math.max(1, Math.floor(displayData.length / maxLabels));

  const handleChartLayout = (e: LayoutChangeEvent) => {
    setChartWidth(e.nativeEvent.layout.width);
  };

  const getX = (i: number) => {
    if (displayData.length <= 1) return chartWidth / 2;
    return (i / (displayData.length - 1)) * chartWidth;
  };

  const getY = (accuracy: number) => {
    return CHART_HEIGHT - (accuracy / 100) * CHART_HEIGHT;
  };

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Ionicons name="trending-up" size={20} color={Colors.primary} />
          <Text style={styles.title}>Accuracy Trend</Text>
        </View>
        <Popover
          from={
            <Pressable style={styles.infoButton} accessibilityLabel="How this chart works">
              <Ionicons name="information-circle-outline" size={20} color={Colors.textMuted} />
            </Pressable>
          }
          popoverStyle={styles.popover}
          backgroundStyle={styles.popoverBackdrop}>
          <Text style={styles.popoverText}>{RANGE_TOOLTIPS[range]}</Text>
        </Popover>
      </View>

      {/* Range selector - full-width at top for easy mobile tap */}
      <View style={styles.rangeRowTop}>
        <SegmentPicker options={RANGE_OPTIONS} value={range} onChange={setRange} />
      </View>
      {rangeLoading ? <Text style={styles.rangeLoadingText}>Loading…</Text> : null}

      {/* Chart or empty state */}
      {!rangeLoading && !hasData ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyStateText}>No data available for this time range</Text>
        </View>
      ) : (
        <View style={styles.chartWrapper}>
          <View style={styles.chartContainer}>
            {/* Y-axis labels */}
            <View style={styles.yAxis}>
              {[...Y_TICKS].reverse().map((tick) => (
                <Text key={tick} style={styles.yLabel}>
                  {tick}%
                </Text>
              ))}
            </View>

            {/* Chart area */}
            <View style={styles.chartArea} onLayout={handleChartLayout}>
              {/* Grid lines */}
              {Y_TICKS.map((tick) => (
                <View key={`grid-${tick}`} style={[styles.gridLine, { top: getY(tick) }]} />
              ))}

              {/* Average reference line */}
              <View style={[styles.referenceLine, { top: getY(displayAccuracy) }]} />

              {/* Average label */}
              <View style={[styles.referenceLabel, { top: getY(displayAccuracy) - 18 }]}>
                <Text style={styles.referenceLabelText}>avg {displayAccuracy}%</Text>
              </View>

              {chartWidth > 0 && (
                <>
                  {/* Line segments between dots */}
                  {displayData.map((point, i) => {
                    if (i === 0) return null;
                    const prev = displayData[i - 1];
                    const x1 = getX(i - 1);
                    const y1 = getY(prev.accuracy);
                    const x2 = getX(i);
                    const y2 = getY(point.accuracy);

                    const dx = x2 - x1;
                    const dy = y2 - y1;
                    const length = Math.sqrt(dx * dx + dy * dy);
                    const angle = Math.atan2(dy, dx) * (180 / Math.PI);

                    return (
                      <View
                        key={`line-${i}`}
                        style={[
                          styles.line,
                          {
                            width: length,
                            left: x1,
                            top: y1,
                            transform: [{ rotate: `${angle}deg` }],
                          },
                        ]}
                      />
                    );
                  })}

                  {/* Data dots */}
                  {displayData.map((point, i) => (
                    <View
                      key={`dot-${i}`}
                      style={[
                        styles.dot,
                        {
                          left: getX(i) - DOT_SIZE / 2,
                          top: getY(point.accuracy) - DOT_SIZE / 2,
                        },
                      ]}
                    />
                  ))}
                </>
              )}
            </View>
          </View>

          {/* X-axis labels */}
          {chartWidth > 0 && (
            <View style={[styles.xAxis, { marginLeft: Y_LABEL_WIDTH }]}>
              {displayData.map((point, i) => {
                if (i % labelStep !== 0 && i !== displayData.length - 1) return null;
                return (
                  <Text
                    key={`x-${i}`}
                    style={[
                      styles.xLabel,
                      {
                        left: getX(i),
                        transform: [{ translateX: -20 }],
                      },
                    ]}>
                    {point.label}
                  </Text>
                );
              })}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'column',
    gap: 20,
    backgroundColor: Colors.backgroundCard,
    marginHorizontal: 16,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  infoButton: {
    padding: 4,
    marginRight: -4,
  },
  popover: {
    backgroundColor: Colors.backgroundCard,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
    maxWidth: 280,
  },
  popoverBackdrop: {
    backgroundColor: 'transparent',
  },
  popoverText: {
    fontSize: 14,
    lineHeight: 20,
    color: Colors.textSecondary,
  },
  chartWrapper: {
    flexDirection: 'column',
  },
  emptyState: {
    height: CHART_HEIGHT,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyStateText: {
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: 'center',
  },
  chartContainer: {
    flexDirection: 'row',
    height: CHART_HEIGHT,
  },
  yAxis: {
    width: Y_LABEL_WIDTH,
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingRight: 6,
  },
  yLabel: {
    fontSize: 9,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  chartArea: {
    flex: 1,
    height: CHART_HEIGHT,
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: Colors.border,
    opacity: 0.4,
  },
  referenceLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    borderWidth: 1,
    borderColor: Colors.textMuted,
    borderStyle: 'dashed',
  },
  referenceLabel: {
    position: 'absolute',
    right: 0,
  },
  referenceLabelText: {
    fontSize: 9,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  line: {
    position: 'absolute',
    height: 2,
    backgroundColor: Colors.primary,
    transformOrigin: 'left center',
  },
  dot: {
    position: 'absolute',
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    backgroundColor: Colors.primary,
  },
  xAxis: {
    height: 20,
    marginTop: 6,
    position: 'relative',
  },
  xLabel: {
    position: 'absolute',
    fontSize: 9,
    color: Colors.textMuted,
    fontWeight: '600',
    width: 40,
    textAlign: 'center',
  },
  rangeRowTop: {},
  rangeLoadingText: {
    fontSize: 11,
    color: Colors.textMuted,
  },
});
