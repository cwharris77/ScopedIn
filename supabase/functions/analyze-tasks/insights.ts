/**
 * Deterministic insights engine — replaces Gemini.
 * Takes pre-computed RicherTaskData and produces { summary, insights, recommendations }.
 */

import type { RicherTaskData, RatioPattern, TaskForAnalysis } from './data.ts';
import { estimateHoursGoalProgress, type UserGoal } from './goals.ts';

export interface InsightsInput {
  data: RicherTaskData;
  activeGoals: UserGoal[];
}

export interface InsightsOutput {
  summary: string;
  insights: string[];
  recommendations: string[];
  /** False when there isn't enough clean task data for pattern detection (< 5 clean tasks). */
  has_patterns: boolean;
}

export function buildInsights({ data, activeGoals }: InsightsInput): InsightsOutput {
  const { tasks, cleanTasks, ratioPatterns, overallAccuracy, accuracyByProject, accuracyByTag, trendSummary } =
    data;

  // ── Early user: not enough clean tasks for pattern detection ──────────────
  if (cleanTasks.length < 5) {
    return buildEarlyUserInsights(data);
  }

  const insights: string[] = [];

  // ── Pattern insights (highest-impact first, already sorted by data.ts) ────
  for (const p of ratioPatterns) {
    insights.push(formatPatternInsight(p));
  }

  // ── Global bias (when no group-level patterns) ─────────────────────────────
  const globalBias = computeGlobalMedianRatio(cleanTasks);
  if (ratioPatterns.length === 0 && globalBias !== null) {
    const biasInsight = formatGlobalBias(globalBias, overallAccuracy);
    if (biasInsight) insights.push(biasInsight);
  }

  // ── Trend ─────────────────────────────────────────────────────────────────
  if (!trendSummary.includes('Not enough') && !trendSummary.includes('No completed')) {
    insights.push(trendSummary);
  }

  // ── Per-project/tag accuracy (when no patterns and fewer than 2 insights) ─
  if (ratioPatterns.length === 0 && insights.length < 2) {
    const accuracyInsights = buildAccuracyInsights(overallAccuracy, accuracyByProject, accuracyByTag);
    for (const ins of accuracyInsights.slice(0, 2 - insights.length)) {
      insights.push(ins);
    }
  }

  // ── Goals gap ─────────────────────────────────────────────────────────────
  for (const goal of activeGoals) {
    if (goal.type === 'accuracy' && goal.target_value != null) {
      const gap = goal.target_value - overallAccuracy;
      if (gap > 0) {
        insights.push(`You are ${Math.round(gap)}% from your ${goal.target_value}% accuracy goal.`);
      } else {
        insights.push(`You are meeting your ${goal.target_value}% accuracy goal (currently ${overallAccuracy}%).`);
      }
    } else if (goal.type === 'hours' && goal.target_value != null) {
      const { hours } = estimateHoursGoalProgress(tasks, goal);
      const tgt = goal.target_value;
      if (hours < tgt) {
        const short = Math.round((tgt - hours) * 10) / 10;
        insights.push(
          `You logged ${hours}h last week — about ${short}h short of your ${tgt}h tracking goal.`,
        );
      } else {
        insights.push(`You met your ${tgt}h weekly tracking goal (${hours}h logged).`);
      }
    }
  }

  // ── Celebrations ──────────────────────────────────────────────────────────
  if (overallAccuracy >= 90 && ratioPatterns.length === 0) {
    insights.push(`Your estimation accuracy is ${overallAccuracy}% — that's excellent.`);
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  const summary = buildSummary(overallAccuracy, ratioPatterns, cleanTasks.length, globalBias);

  // ── Recommendations ───────────────────────────────────────────────────────
  const recommendations = buildRecommendations(ratioPatterns, overallAccuracy, globalBias);

  return { summary, insights, recommendations, has_patterns: true };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function buildEarlyUserInsights(data: RicherTaskData): InsightsOutput {
  const { cleanTasks, overallAccuracy } = data;
  const n = cleanTasks.length;
  const needed = 5 - n;

  const summary = n === 0
    ? 'No completed tasks with time estimates yet. Complete tasks with time tracking enabled to unlock insights.'
    : `You have ${n} completed task${n === 1 ? '' : 's'} with estimates. Complete ${needed} more to unlock pattern detection.`;

  const insights: string[] = [];
  if (n > 0) {
    insights.push(`Overall accuracy so far: ${overallAccuracy}% (${n} task${n === 1 ? '' : 's'}).`);
  }
  insights.push('Pattern detection requires at least 5 tasks with time estimates and 2 tasks in the same project or tag.');

  return {
    summary,
    insights,
    recommendations: ['Complete more tasks with time estimates to build enough data for pattern detection.'],
    has_patterns: false,
  };
}

function formatPatternInsight(p: RatioPattern): string {
  const example = p.exampleTasks[0];
  const exampleStr = example
    ? ` — e.g. '${example.title}' took ${example.actualMin}min vs ${example.expectedMin}min.`
    : '.';
  const confidenceNote = p.confidence === 'low' ? 'early signal' : p.confidence;

  if (p.medianRatio > 1) {
    return `${p.group} tasks take ${p.medianRatio}x longer than estimated (n=${p.sampleN}, ${confidenceNote} confidence)${exampleStr}`;
  } else {
    const pct = Math.round((1 - p.medianRatio) * 100);
    return `${p.group} tasks finish ${pct}% faster than estimated (n=${p.sampleN}, ${confidenceNote} confidence)${exampleStr}`;
  }
}

function computeGlobalMedianRatio(tasks: TaskForAnalysis[]): number | null {
  const ratios = tasks
    .filter((t) => t.estimated_minutes > 0 && (t.actual_seconds ?? 0) > 0)
    .map((t) => (t.actual_seconds! / 60) / t.estimated_minutes);
  if (ratios.length < 3) return null;
  ratios.sort((a, b) => a - b);
  const mid = Math.floor(ratios.length / 2);
  return ratios.length % 2 === 0 ? (ratios[mid - 1]! + ratios[mid]!) / 2 : ratios[mid]!;
}

function formatGlobalBias(ratio: number, accuracy: number): string | null {
  if (ratio < 0.8) {
    const pct = Math.round((1 - ratio) * 100);
    return `Overall, you finish tasks ${pct}% faster than estimated — your estimates may be slightly conservative (${accuracy}% accuracy).`;
  }
  if (ratio > 1.2) {
    const rounded = Math.round(ratio * 10) / 10;
    return `Overall, tasks take ${rounded}x longer than your estimates — your estimates may be too optimistic (${accuracy}% accuracy).`;
  }
  return null;
}

function buildAccuracyInsights(
  overallAccuracy: number,
  accuracyByProject: Record<string, number>,
  accuracyByTag: Record<string, number>,
): string[] {
  const insights: string[] = [];

  const projectInsights = Object.entries(accuracyByProject)
    .filter(([name]) => name !== 'No project')
    .map(([name, acc]) => ({ name, acc, diff: acc - overallAccuracy }))
    .filter(({ diff }) => Math.abs(diff) >= 8)
    .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
    .slice(0, 2);

  for (const { name, acc, diff } of projectInsights) {
    insights.push(
      diff < 0
        ? `${name} tasks are ${Math.abs(diff)}% less accurate than your average (${acc}%) — estimates may need adjustment.`
        : `${name} tasks are ${diff}% more accurate than your average (${acc}%).`,
    );
  }

  if (insights.length < 2) {
    const tagInsights = Object.entries(accuracyByTag)
      .filter(([name]) => name !== 'Untagged')
      .map(([name, acc]) => ({ name, acc, diff: acc - overallAccuracy }))
      .filter(({ diff }) => Math.abs(diff) >= 8)
      .sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff))
      .slice(0, 2 - insights.length);

    for (const { name, acc, diff } of tagInsights) {
      insights.push(
        diff < 0
          ? `${name} tagged tasks are ${Math.abs(diff)}% less accurate than average (${acc}%).`
          : `${name} tagged tasks are ${diff}% more accurate than average (${acc}%).`,
      );
    }
  }

  return insights;
}

function buildSummary(
  overallAccuracy: number,
  ratioPatterns: RatioPattern[],
  cleanTaskCount: number,
  globalBias: number | null,
): string {
  const accuracyStr = `Your overall estimation accuracy is ${overallAccuracy}% (${cleanTaskCount} tasks).`;

  if (ratioPatterns.length > 0) {
    const top = ratioPatterns[0]!;
    if (top.medianRatio > 1) {
      return `${accuracyStr} ${top.group} tasks take ${top.medianRatio}x longer than estimated.`;
    } else {
      const pct = Math.round((1 - top.medianRatio) * 100);
      return `${accuracyStr} ${top.group} tasks finish ${pct}% faster than estimated.`;
    }
  }

  if (globalBias !== null && (globalBias < 0.8 || globalBias > 1.2)) {
    const rounded = Math.round(globalBias * 10) / 10;
    return globalBias > 1.2
      ? `${accuracyStr} Tasks take ${rounded}x longer than estimated on average.`
      : `${accuracyStr} Tasks finish faster than estimated on average.`;
  }

  return `${accuracyStr} No significant estimation bias detected — your estimates are generally within 20% of actuals.`;
}

function buildRecommendations(
  ratioPatterns: RatioPattern[],
  overallAccuracy: number,
  globalBias: number | null,
): string[] {
  if (ratioPatterns.length > 0) {
    const top = ratioPatterns[0]!;
    if (top.medianRatio > 1) {
      return [`When estimating ${top.group} tasks, multiply your estimate by ${top.medianRatio}x.`];
    } else {
      const factor = Math.round(top.medianRatio * 10) / 10;
      return [`${top.group} tasks tend to finish early — you can reduce these estimates by a factor of ${factor}x.`];
    }
  }

  if (globalBias !== null && globalBias > 1.2) {
    const pct = Math.round((globalBias - 1) * 100);
    return [`Add a ${pct}% buffer to all estimates to improve accuracy.`];
  }

  if (overallAccuracy >= 80) {
    return ['Your estimates are on target. Keep tracking to detect long-term patterns.'];
  }

  return ['Complete more tasks with time estimates to surface actionable patterns.'];
}
