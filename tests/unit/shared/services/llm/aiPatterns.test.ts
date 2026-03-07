import { computeRatioPatterns, detectOutliers } from '@shared/utils/aiPatterns';
import { describe, expect, it } from 'vitest';

const task = (
  id: string,
  name: string,
  expectedMin: number,
  actualSec: number | null,
  overrides?: { tagNames?: string[]; projectName?: string | null; category?: string | null }
) => ({
  id,
  name,
  estimated_minutes: expectedMin,
  actual_seconds: actualSec,
  tagNames: overrides?.tagNames ?? [],
  projectName: overrides?.projectName ?? null,
  category: overrides?.category ?? null,
});

describe('detectOutliers', () => {
  it('flags tasks with no time tracked', () => {
    const { flags } = detectOutliers([task('1', 'No timer', 30, null)]);
    expect(flags).toHaveLength(1);
    expect(flags[0]!.reason).toBe('no_time_tracked');
  });

  it('flags tasks with zero seconds', () => {
    const { flags } = detectOutliers([task('1', 'Zero', 30, 0)]);
    expect(flags).toHaveLength(1);
    expect(flags[0]!.reason).toBe('no_time_tracked');
  });

  it('flags tasks over 8 hours', () => {
    const { flags } = detectOutliers([task('1', 'Long task', 30, 29000)]);
    expect(flags).toHaveLength(1);
    expect(flags[0]!.reason).toBe('possible_timer_runaway');
  });

  it('flags statistical outliers (>3x median)', () => {
    const tasks = [
      task('1', 'Normal 1', 30, 1800), // 1x
      task('2', 'Normal 2', 30, 1800), // 1x
      task('3', 'Normal 3', 30, 1800), // 1x
      task('4', 'Outlier', 30, 18000), // 10x — flagged
    ];
    const { cleanTasks, flags } = detectOutliers(tasks);
    expect(cleanTasks).toHaveLength(3);
    expect(flags).toHaveLength(1);
    expect(flags[0]!.reason).toBe('statistical_outlier');
  });

  it('keeps clean tasks', () => {
    const tasks = [task('1', 'A', 30, 1800), task('2', 'B', 60, 3600)];
    const { cleanTasks, flags } = detectOutliers(tasks);
    expect(cleanTasks).toHaveLength(2);
    expect(flags).toHaveLength(0);
  });

  it('keeps tasks with no expected time (cannot compute ratio)', () => {
    const tasks = [
      task('1', 'No estimate', 0, 1800),
      task('2', 'Normal', 30, 1800),
    ];
    const { cleanTasks } = detectOutliers(tasks);
    expect(cleanTasks).toHaveLength(2);
  });
});

describe('computeRatioPatterns', () => {
  it('returns empty when all tasks are within 20% deviation', () => {
    const tasks = [
      { ...task('1', 'A', 30, 1800), tagNames: ['bug'] },
      { ...task('2', 'B', 30, 1800), tagNames: ['bug'] },
    ];
    const patterns = computeRatioPatterns(tasks);
    expect(patterns).toHaveLength(0);
  });

  it('detects a 2x overrun pattern with 3+ samples', () => {
    const tasks = [
      { ...task('1', 'Bug 1', 30, 3600), tagNames: ['bug'] },
      { ...task('2', 'Bug 2', 30, 3600), tagNames: ['bug'] },
      { ...task('3', 'Bug 3', 30, 3600), tagNames: ['bug'] },
    ];
    const patterns = computeRatioPatterns(tasks);
    const bugPattern = patterns.find((p) => p.group === 'bug');
    expect(bugPattern).toBeDefined();
    expect(bugPattern!.medianRatio).toBe(2);
    expect(bugPattern!.sampleN).toBe(3);
    expect(bugPattern!.confidence).toBe('medium');
  });

  it('assigns high confidence at 5+ samples', () => {
    const tasks = Array.from({ length: 5 }, (_, i) => ({
      ...task(String(i), `Task ${i}`, 30, 3600),
      tagNames: ['feature'],
    }));
    const patterns = computeRatioPatterns(tasks);
    const p = patterns.find((p) => p.group === 'feature');
    expect(p).toBeDefined();
    expect(p!.confidence).toBe('high');
  });

  it('assigns low confidence at exactly 2 samples', () => {
    const tasks = [
      { ...task('1', 'A', 30, 3600), tagNames: ['slow'] },
      { ...task('2', 'B', 30, 3600), tagNames: ['slow'] },
    ];
    const patterns = computeRatioPatterns(tasks);
    const p = patterns.find((p) => p.group === 'slow');
    expect(p).toBeDefined();
    expect(p!.confidence).toBe('low');
  });

  it('sorts patterns by most extreme deviation first', () => {
    const tasks = [
      { ...task('1', 'A', 30, 3600), tagNames: ['slow'], projectName: null }, // 2x
      { ...task('2', 'B', 30, 3600), tagNames: ['slow'], projectName: null },
      { ...task('3', 'C', 30, 4500), tagNames: ['slow'], projectName: null },
      { ...task('4', 'D', 30, 900), tagNames: ['fast'], projectName: null }, // 0.5x
      { ...task('5', 'E', 30, 900), tagNames: ['fast'], projectName: null },
      { ...task('6', 'F', 30, 900), tagNames: ['fast'], projectName: null },
    ];
    const patterns = computeRatioPatterns(tasks);
    for (let i = 0; i < patterns.length - 1; i++) {
      expect(Math.abs(patterns[i]!.medianRatio - 1)).toBeGreaterThanOrEqual(
        Math.abs(patterns[i + 1]!.medianRatio - 1)
      );
    }
  });

  it('skips groups with fewer than 2 samples', () => {
    const tasks = [{ ...task('1', 'Solo', 30, 9000), tagNames: ['rare'] }];
    const patterns = computeRatioPatterns(tasks);
    expect(patterns.find((p) => p.group === 'rare')).toBeUndefined();
  });
});
