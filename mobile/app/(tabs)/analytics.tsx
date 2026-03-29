import { AccuracyTrendChart } from '@/components/AccuracyTrendChart';
import { AdvancedAnalytics } from '@/app/(tabs)/_analytics/AdvancedAnalytics';
import { CollapsibleExportPanel } from '@/components/CollapsibleExportPanel';
import { CollapsibleAllTimeStats } from '@/components/CollapsibleAllTimeStats';
import { GoalCards } from '@/components/GoalCards';
import { MilestoneCallouts } from '@/components/MilestoneCallouts';
import { WeeklyDigestCard } from '@/components/WeeklyDigestCard';
import { Colors } from '@/constants/colors';
import { PAGE_BOTTOM_PADDING } from '@/constants/layout';
import { useCompletedTasks } from '@/contexts/taskSelectors';
import { useTasks } from '@/contexts/TasksContext';
import { posthog } from '@/lib/posthog';
import { POSTHOG_EVENTS } from '@shared/constants/posthog';
import { supabase } from '@/lib/supabase-client';
import {
  AI_INSIGHTS_UNLOCK_MESSAGE,
  getAllTimeStats,
  shouldShowAIInsightsUnlock,
} from '@shared/utils';
import { useProfile } from '@shared/hooks/useProfile';
import { getTierLimits } from '@shared/utils/tierGating';
import { Ionicons } from '@expo/vector-icons';
import { AI_INSIGHTS_TASK_MIN } from '@shared/constants';
import {
  AI_ANALYSIS_ERROR_MESSAGES,
  AIAnalysis,
  analyzeTaskPerformance,
  fetchLatestTaskAnalysis,
} from '@shared/services/llm/service';
import React, { useCallback, useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function formatTimeUntil(isoDate: string): string {
  const msLeft = new Date(isoDate).getTime() - Date.now();
  if (msLeft <= 0) return 'now';
  const minutesLeft = Math.ceil(msLeft / 60000);
  if (minutesLeft < 60) return `${minutesLeft}m`;
  return `${Math.ceil(msLeft / 3600000)}h`;
}

async function fetchAIAnalysis(
  forceRegen: boolean,
  completedCount: number,
  onSuccess?: (data: AIAnalysis) => void
): Promise<AIAnalysis> {
  const { data, errorCode } = await analyzeTaskPerformance(supabase, undefined, forceRegen);
  if (data) {
    const hasContent =
      (typeof data.summary === 'string' && data.summary.trim().length > 0) ||
      (Array.isArray(data.insights) &&
        data.insights.some((s) => typeof s === 'string' && s.trim().length > 0)) ||
      (Array.isArray(data.recommendations) &&
        data.recommendations.some((s) => typeof s === 'string' && s.trim().length > 0));
    if (hasContent) {
      onSuccess?.(data);
      return data;
    }
    Toast.show({
      type: 'error',
      text1: 'Analytics',
      text2: AI_ANALYSIS_ERROR_MESSAGES['UNKNOWN'],
    });
  } else {
    Toast.show({
      type: 'error',
      text1: 'Analytics',
      text2: AI_ANALYSIS_ERROR_MESSAGES[errorCode ?? 'UNKNOWN'],
    });
  }
  const fallback = await fetchLatestTaskAnalysis(supabase).catch(() => null);
  if (fallback) return fallback;
  throw new Error('AI_ANALYSIS_FAILED');
}

export default function AnalyticsScreen() {
  const queryClient = useQueryClient();
  const { loading: tasksLoading } = useTasks();
  const completedTasks = useCompletedTasks();
  const { tier } = useProfile();
  const canAdvancedAnalytics = getTierLimits(tier).canAdvancedAnalytics;
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);

  const tasksNeeded = Math.max(0, AI_INSIGHTS_TASK_MIN - completedTasks.length);

  const captureInsightsViewed = useCallback(
    (data: AIAnalysis) => {
      posthog.capture(POSTHOG_EVENTS.AI_INSIGHTS_VIEWED, {
        has_summary: typeof data.summary === 'string' && data.summary.trim().length > 0,
        insights_count: data.insights?.length ?? 0,
        recommendations_count: data.recommendations?.length ?? 0,
        completed_tasks_count: completedTasks.length,
      });
    },
    [completedTasks.length]
  );

  const {
    data: analysis,
    isLoading: loading,
    isError: hasError,
    refetch,
  } = useQuery({
    queryKey: ['ai-analysis', completedTasks.length],
    queryFn: () => fetchAIAnalysis(false, completedTasks.length, captureInsightsViewed),
    enabled: !tasksLoading && completedTasks.length >= AI_INSIGHTS_TASK_MIN,
    retry: false,
  });

  const regenerateMutation = useMutation({
    mutationFn: () => fetchAIAnalysis(true, completedTasks.length, captureInsightsViewed),
    onSuccess: (data) => {
      queryClient.setQueryData(['ai-analysis', completedTasks.length], data);
    },
  });

  const canRegen = useMemo(() => {
    const regenAt = analysis?.regen_available_at;
    if (!regenAt) return true;
    return new Date(regenAt) <= new Date();
  }, [analysis?.regen_available_at]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const stats = useMemo(() => {
    const { completedCount, totalSeconds, accuracy } = getAllTimeStats(completedTasks);
    return { tasksCompleted: completedCount, totalTime: totalSeconds, avgAccuracy: accuracy };
  }, [completedTasks]);

  // Get last 5 tasks for chart display - cap at reasonable max for display
  const maxMinutes = useMemo(
    () =>
      Math.max(
        ...completedTasks
          .slice(0, 5)
          .map((t) => Math.max(t.estimated_minutes || 0, Math.round((t.actual_seconds || 0) / 60))),
        60
      ),
    [completedTasks]
  );
  const chartData = useMemo(
    () =>
      completedTasks.slice(0, 5).map((t) => ({
        name: t.name,
        expected: t.estimated_minutes || 0,
        actual: Math.round((t.actual_seconds || 0) / 60),
      })),
    [completedTasks]
  );

  if (completedTasks.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Analytics</Text>
        </View>
        <View style={styles.emptyState}>
          <View style={styles.emptyIcon}>
            <Ionicons name="trending-up-outline" size={48} color={Colors.textMuted} />
          </View>
          <Text style={styles.emptyTitle}>No data yet</Text>
          <Text style={styles.emptySubtitle}>
            Complete a few tasks to unlock AI-powered insights and scope analysis.
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={Colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Analytics</Text>
        </View>

        <View style={styles.sectionRow}>
          <WeeklyDigestCard />
        </View>
        <View style={styles.sectionRow}>
          <GoalCards />
        </View>

        {/* AI Insights */}
        {shouldShowAIInsightsUnlock(tasksNeeded) ? (
          <View style={styles.insightCard}>
            <View style={styles.insightHeader}>
              <View style={styles.insightTitleRow}>
                <Ionicons name="sparkles" size={24} color={Colors.primary} />
                <Text style={styles.insightTitle}>AI Insights</Text>
              </View>
            </View>
            <Text style={[styles.summaryText, { fontStyle: 'normal' }]}>
              {AI_INSIGHTS_UNLOCK_MESSAGE}
            </Text>
          </View>
        ) : loading && !analysis ? (
          <View style={styles.loadingCard}>
            <Ionicons name="sparkles" size={24} color={Colors.primary} />
            <Text style={styles.loadingText}>Analyzing your scope…</Text>
          </View>
        ) : hasError && !analysis ? (
          <View style={styles.insightCard}>
            <Pressable
              onPress={() => refetch()}
              hitSlop={16}
              accessibilityRole="button"
              accessibilityLabel="Retry analysis">
              <Text style={[styles.recText, { textAlign: 'center', color: Colors.primary }]}>
                Tap to retry
              </Text>
            </Pressable>
          </View>
        ) : analysis ? (
          <View style={styles.insightCard}>
            <View style={styles.insightHeader}>
              <View style={styles.insightTitleRow}>
                <Ionicons name="sparkles" size={24} color={Colors.primary} />
                <Text style={styles.insightTitle}>AI Insight</Text>
                {(loading || regenerateMutation.isPending) && (
                  <ActivityIndicator
                    size="small"
                    color={Colors.textMuted}
                    style={{ marginLeft: 6 }}
                  />
                )}
              </View>
              <View style={styles.insightHeaderBadges}>
                <View style={styles.accuracyBadge}>
                  <Ionicons name="locate" size={14} color={Colors.text} />
                  <Text style={styles.accuracyText}>{stats.avgAccuracy}% Accuracy</Text>
                </View>
              </View>
            </View>
            <Text style={styles.summaryText}>
              {typeof analysis.summary === 'string' && analysis.summary.trim()
                ? `"${analysis.summary}"`
                : 'No summary available.'}
            </Text>

            {(analysis.insights?.length ?? 0) > 0 && (
              <View style={styles.insightSection}>
                <Text style={styles.insightSectionTitle}>KEY INSIGHTS</Text>
                {(analysis.insights ?? []).map((insight, i) => (
                  <View key={i} style={styles.insightItem}>
                    <View style={styles.insightDot} />
                    <Text style={styles.insightItemText}>
                      {typeof insight === 'string' ? insight : String(insight)}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            {(analysis.recommendations?.length ?? 0) > 0 && (
              <View style={styles.insightSection}>
                <Text style={styles.insightSectionTitle}>RECOMMENDATIONS</Text>
                {(analysis.recommendations ?? []).map((rec, i) => (
                  <View key={i} style={styles.recCard}>
                    <Ionicons name="alert-circle" size={16} color={Colors.warning} />
                    <Text style={styles.recText}>
                      {typeof rec === 'string' ? rec : String(rec)}
                    </Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.centerAligned}>
              <Pressable
                style={[
                  styles.regenerateButton,
                  (!canRegen || regenerateMutation.isPending) && styles.regenerateButtonDisabled,
                ]}
                onPress={() => regenerateMutation.mutate()}
                disabled={!canRegen || regenerateMutation.isPending}
                accessibilityRole="button"
                accessibilityLabel="Refresh insights">
                <Text style={styles.regenerateButtonText}>Refresh insights</Text>
                <Ionicons
                  name="refresh-outline"
                  size={16}
                  color={Colors.primary}
                  style={styles.iconSpacing}
                />
              </Pressable>
              {!canRegen && analysis?.regen_available_at && (
                <Text style={styles.regenCooldownText}>
                  Available in {formatTimeUntil(analysis.regen_available_at)}
                </Text>
              )}
            </View>
          </View>
        ) : null}

        <MilestoneCallouts />

        {/* Accuracy Trend */}
        <AccuracyTrendChart tasks={completedTasks} />

        {/* Recent Performance */}
        <View style={styles.chartCard}>
          <View style={styles.chartHeader}>
            <Ionicons name="bar-chart" size={20} color={Colors.primary} />
            <Text style={styles.chartTitle}>Recent Performance (minutes)</Text>
          </View>
          <View style={styles.chartContent}>
            {chartData.map((item, index) => (
              <View key={index} style={styles.chartRow}>
                <Text style={styles.chartLabel} numberOfLines={1}>
                  {item.name}
                </Text>
                <View style={styles.barsContainer}>
                  <View style={styles.barRow}>
                    <View style={styles.barWrapper}>
                      <View
                        style={[
                          styles.bar,
                          styles.barExpected,
                          {
                            width: `${Math.min(100, (item.expected / maxMinutes) * 100)}%`,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.barValue}>{item.expected}</Text>
                  </View>
                  <View style={styles.barRow}>
                    <View style={styles.barWrapper}>
                      <View
                        style={[
                          styles.bar,
                          styles.barActual,
                          {
                            width: `${Math.min(100, (item.actual / maxMinutes) * 100)}%`,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.barValue}>{item.actual}</Text>
                  </View>
                </View>
              </View>
            ))}
            <View style={styles.legend}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, styles.barExpected]} />
                <Text style={styles.legendText}>Expected</Text>
              </View>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, styles.barActual]} />
                <Text style={styles.legendText}>Actual</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Advanced Analytics (Pro) */}
        {canAdvancedAnalytics ? (
          <AdvancedAnalytics tasks={completedTasks} />
        ) : (
          <View style={styles.proUpsellCard}>
            <Ionicons name="analytics" size={24} color={Colors.primary} />
            <Text style={styles.proUpsellTitle}>Advanced Analytics</Text>
            <Text style={styles.proUpsellText}>
              Per-project accuracy, tag patterns, and time distribution.
            </Text>
            <Pressable
              onPress={() =>
                router.push({ pathname: '/(screens)/upgrade', params: { feature: 'analytics' } })
              }
              accessibilityRole="button"
              accessibilityLabel="Upgrade to Pro">
              <Text style={styles.proUpsellLink}>Upgrade to Pro →</Text>
            </Pressable>
          </View>
        )}

        <CollapsibleAllTimeStats />
        <View style={styles.sectionRow}>
          <CollapsibleExportPanel />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    paddingBottom: PAGE_BOTTOM_PADDING,
  },
  sectionRow: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  headerTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 28,
    fontWeight: '900',
    color: Colors.text,
    letterSpacing: -1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexShrink: 0,
  },
  refreshButton: {
    width: 40,
    height: 40,
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.backgroundCard,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.text,
    marginTop: 8,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: Colors.textMuted,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  chartCard: {
    backgroundColor: Colors.backgroundCard,
    marginHorizontal: 16,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  chartContent: {
    gap: 12,
  },
  chartRow: {
    gap: 6,
  },
  chartLabel: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginBottom: 4,
  },
  barsContainer: {
    gap: 4,
  },
  barRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  barWrapper: {
    flex: 1,
    maxWidth: '80%',
  },
  bar: {
    height: 8,
    borderRadius: 4,
    minWidth: 4,
  },
  barExpected: {
    backgroundColor: Colors.textMuted,
  },
  barActual: {
    backgroundColor: Colors.primary,
  },
  barValue: {
    fontSize: 10,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  legend: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    fontSize: 12,
    color: Colors.textSecondary,
  },
  loadingCard: {
    backgroundColor: Colors.backgroundSecondary,
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.text,
    marginTop: 12,
  },
  insightCard: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 24,
    padding: 20,
    backgroundColor: Colors.backgroundSecondary,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  insightHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  insightTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  insightHeaderBadges: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  insightTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: Colors.text,
  },
  accuracyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.backgroundTertiary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 6,
  },
  accuracyText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.text,
  },
  summaryText: {
    fontSize: 14,
    color: Colors.text,
    lineHeight: 22,
    marginBottom: 20,
  },
  insightSection: {
    marginBottom: 16,
  },
  insightSectionTitle: {
    fontSize: 10,
    fontWeight: '900',
    color: Colors.textMuted,
    letterSpacing: 2,
    marginBottom: 10,
  },
  insightItem: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
  },
  insightDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.primary,
    marginTop: 7,
  },
  insightItemText: {
    flex: 1,
    fontSize: 14,
    color: Colors.text,
    lineHeight: 20,
  },
  recCard: {
    flexDirection: 'row',
    backgroundColor: Colors.backgroundTertiary,
    borderRadius: 12,
    padding: 12,
    gap: 10,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  regenerateButton: {
    flexDirection: 'row',
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.primary,
    backgroundColor: Colors.backgroundSecondary,
  },
  regenerateButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.primary,
  },
  regenerateButtonDisabled: {
    opacity: 0.5,
  },
  regenCooldownText: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 6,
    textAlign: 'center',
  },
  recText: {
    flex: 1,
    fontSize: 12,
    color: Colors.text,
  },
  centerAligned: {
    alignItems: 'center' as const,
  },
  iconSpacing: {
    marginLeft: 6,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    backgroundColor: Colors.backgroundSecondary,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: Colors.textMuted,
    textAlign: 'center',
    lineHeight: 22,
  },
  proUpsellCard: {
    backgroundColor: Colors.backgroundCard,
    marginHorizontal: 16,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 16,
    alignItems: 'center',
    gap: 8,
  },
  proUpsellTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.text,
  },
  proUpsellText: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
  },
  proUpsellLink: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.primary,
    marginTop: 4,
  },
});
