import { buildSlimTasks, buildTimeEntries, buildTimeEntriesByTag } from '@shared/utils/advancedAnalytics';
import type { Task } from '@shared/types';
import type { Project } from '@shared/types';
import type { Tag } from '@shared/types';

// Minimal fixture helpers — only the fields each function actually reads
function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    name: 'Test Task',
    estimated_minutes: null,
    actual_seconds: null,
    project_id: null,
    ...overrides,
  } as Task;
}

function makeProject(id: string, name: string): Project {
  return { id, name } as Project;
}

function makeTag(id: string, name: string): Tag {
  return { id, name } as Tag;
}

describe('buildSlimTasks', () => {
  it('returns empty array for empty tasks input', () => {
    const result = buildSlimTasks([], [], new Map());
    expect(result).toEqual([]);
  });

  it('maps basic task fields correctly', () => {
    const task = makeTask({ id: 't1', name: 'My Task', estimated_minutes: 30, actual_seconds: 1800 });
    const result = buildSlimTasks([task], [], new Map());
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('t1');
    expect(result[0].name).toBe('My Task');
    expect(result[0].estimated_minutes).toBe(30);
    expect(result[0].actual_seconds).toBe(1800);
  });

  it('defaults estimated_minutes to 0 when null', () => {
    const task = makeTask({ estimated_minutes: null });
    const result = buildSlimTasks([task], [], new Map());
    expect(result[0].estimated_minutes).toBe(0);
  });

  it('keeps actual_seconds as null when null', () => {
    const task = makeTask({ actual_seconds: null });
    const result = buildSlimTasks([task], [], new Map());
    expect(result[0].actual_seconds).toBeNull();
  });

  it('resolves project name when task has a project_id', () => {
    const project = makeProject('p1', 'Design');
    const task = makeTask({ project_id: 'p1' });
    const result = buildSlimTasks([task], [project], new Map());
    expect(result[0].projectName).toBe('Design');
  });

  it('sets projectName to null when project_id is null', () => {
    const task = makeTask({ project_id: null });
    const result = buildSlimTasks([task], [], new Map());
    expect(result[0].projectName).toBeNull();
  });

  it('sets projectName to null when project_id not found in projects list', () => {
    const task = makeTask({ project_id: 'unknown' });
    const result = buildSlimTasks([task], [], new Map());
    expect(result[0].projectName).toBeNull();
  });

  it('maps tag names from tagsByTaskId', () => {
    const task = makeTask({ id: 't1' });
    const tags = [makeTag('tag-1', 'work'), makeTag('tag-2', 'urgent')];
    const tagsByTaskId = new Map([['t1', tags]]);
    const result = buildSlimTasks([task], [], tagsByTaskId);
    expect(result[0].tagNames).toEqual(['work', 'urgent']);
  });

  it('returns empty tagNames array when task has no tags', () => {
    const task = makeTask({ id: 't1' });
    const result = buildSlimTasks([task], [], new Map());
    expect(result[0].tagNames).toEqual([]);
  });

  it('handles multiple tasks with different projects and tags', () => {
    const p1 = makeProject('p1', 'Alpha');
    const p2 = makeProject('p2', 'Beta');
    const t1 = makeTask({ id: 't1', project_id: 'p1' });
    const t2 = makeTask({ id: 't2', project_id: 'p2' });
    const t3 = makeTask({ id: 't3', project_id: null });
    const tagsByTaskId = new Map([
      ['t1', [makeTag('tag-a', 'frontend')]],
      ['t2', [] as Tag[]],
    ]);
    const result = buildSlimTasks([t1, t2, t3], [p1, p2], tagsByTaskId);
    expect(result).toHaveLength(3);
    expect(result[0].projectName).toBe('Alpha');
    expect(result[0].tagNames).toEqual(['frontend']);
    expect(result[1].projectName).toBe('Beta');
    expect(result[1].tagNames).toEqual([]);
    expect(result[2].projectName).toBeNull();
    expect(result[2].tagNames).toEqual([]);
  });
});

describe('buildTimeEntries', () => {
  it('returns empty array for empty tasks input', () => {
    const result = buildTimeEntries([], []);
    expect(result).toEqual([]);
  });

  it('excludes tasks with null actual_seconds', () => {
    const task = makeTask({ actual_seconds: null });
    const result = buildTimeEntries([task], []);
    expect(result).toEqual([]);
  });

  it('excludes tasks with zero actual_seconds', () => {
    const task = makeTask({ actual_seconds: 0 });
    const result = buildTimeEntries([task], []);
    expect(result).toEqual([]);
  });

  it('excludes tasks with negative actual_seconds', () => {
    const task = makeTask({ actual_seconds: -60 });
    const result = buildTimeEntries([task], []);
    expect(result).toEqual([]);
  });

  it('converts actual_seconds to rounded minutes', () => {
    const task = makeTask({ actual_seconds: 90, project_id: 'p1' });
    const project = makeProject('p1', 'Work');
    const result = buildTimeEntries([task], [project]);
    expect(result).toHaveLength(1);
    expect(result[0].projectName).toBe('Work');
    expect(result[0].actualMinutes).toBe(2); // Math.round(90/60)
  });

  it('uses "No project" when task has no project_id', () => {
    const task = makeTask({ actual_seconds: 120, project_id: null });
    const result = buildTimeEntries([task], []);
    expect(result[0].projectName).toBe('No project');
  });

  it('uses "No project" when project_id is not found in projects list', () => {
    const task = makeTask({ actual_seconds: 120, project_id: 'missing' });
    const result = buildTimeEntries([task], []);
    expect(result[0].projectName).toBe('No project');
  });

  it('accumulates minutes for multiple tasks under the same project', () => {
    const project = makeProject('p1', 'Dev');
    const t1 = makeTask({ id: 't1', actual_seconds: 60, project_id: 'p1' });
    const t2 = makeTask({ id: 't2', actual_seconds: 120, project_id: 'p1' });
    const result = buildTimeEntries([t1, t2], [project]);
    expect(result).toHaveLength(1);
    expect(result[0].projectName).toBe('Dev');
    expect(result[0].actualMinutes).toBe(3); // 1 + 2
  });

  it('produces separate entries for different projects', () => {
    const p1 = makeProject('p1', 'Alpha');
    const p2 = makeProject('p2', 'Beta');
    const t1 = makeTask({ id: 't1', actual_seconds: 60, project_id: 'p1' });
    const t2 = makeTask({ id: 't2', actual_seconds: 120, project_id: 'p2' });
    const result = buildTimeEntries([t1, t2], [p1, p2]);
    expect(result).toHaveLength(2);
    const names = result.map((e) => e.projectName);
    expect(names).toContain('Alpha');
    expect(names).toContain('Beta');
  });

  it('mixes project tasks and no-project tasks independently', () => {
    const project = makeProject('p1', 'Work');
    const t1 = makeTask({ id: 't1', actual_seconds: 60, project_id: 'p1' });
    const t2 = makeTask({ id: 't2', actual_seconds: 180, project_id: null });
    const result = buildTimeEntries([t1, t2], [project]);
    expect(result).toHaveLength(2);
    const work = result.find((e) => e.projectName === 'Work');
    const none = result.find((e) => e.projectName === 'No project');
    expect(work?.actualMinutes).toBe(1);
    expect(none?.actualMinutes).toBe(3);
  });

  it('skips tasks with zero or null actual_seconds while including valid ones', () => {
    const project = makeProject('p1', 'Work');
    const valid = makeTask({ id: 't1', actual_seconds: 60, project_id: 'p1' });
    const nullTask = makeTask({ id: 't2', actual_seconds: null, project_id: 'p1' });
    const zeroTask = makeTask({ id: 't3', actual_seconds: 0, project_id: 'p1' });
    const result = buildTimeEntries([valid, nullTask, zeroTask], [project]);
    expect(result).toHaveLength(1);
    expect(result[0].actualMinutes).toBe(1);
  });
});

describe('buildTimeEntriesByTag', () => {
  it('returns empty array for empty tasks input', () => {
    expect(buildTimeEntriesByTag([], new Map())).toEqual([]);
  });

  it('excludes tasks with null or zero actual_seconds', () => {
    const t1 = makeTask({ id: 't1', actual_seconds: null });
    const t2 = makeTask({ id: 't2', actual_seconds: 0 });
    expect(buildTimeEntriesByTag([t1, t2], new Map())).toEqual([]);
  });

  it('converts actual_seconds to rounded minutes per tag', () => {
    const task = makeTask({ id: 't1', actual_seconds: 90 });
    const tagMap = new Map([['t1', [makeTag('tag-1', 'work')]]]);
    const result = buildTimeEntriesByTag([task], tagMap);
    expect(result).toHaveLength(1);
    expect(result[0].tagName).toBe('work');
    expect(result[0].actualMinutes).toBe(2); // Math.round(90/60)
  });

  it('falls back to "Untagged" when task has no tags', () => {
    const task = makeTask({ id: 't1', actual_seconds: 120 });
    const result = buildTimeEntriesByTag([task], new Map());
    expect(result).toHaveLength(1);
    expect(result[0].tagName).toBe('Untagged');
    expect(result[0].actualMinutes).toBe(2);
  });

  it('accumulates minutes for multiple tasks sharing a tag', () => {
    const t1 = makeTask({ id: 't1', actual_seconds: 60 });
    const t2 = makeTask({ id: 't2', actual_seconds: 120 });
    const tag = makeTag('tag-1', 'work');
    const tagMap = new Map([['t1', [tag]], ['t2', [tag]]]);
    const result = buildTimeEntriesByTag([t1, t2], tagMap);
    expect(result).toHaveLength(1);
    expect(result[0].tagName).toBe('work');
    expect(result[0].actualMinutes).toBe(3); // 1 + 2
  });

  it('splits a multi-tag task proportionally across its tags', () => {
    const task = makeTask({ id: 't1', actual_seconds: 120 });
    const tagMap = new Map([['t1', [makeTag('a', 'alpha'), makeTag('b', 'beta')]]]);
    const result = buildTimeEntriesByTag([task], tagMap);
    expect(result).toHaveLength(2);
    const names = result.map((e) => e.tagName);
    expect(names).toContain('alpha');
    expect(names).toContain('beta');
    // each tag gets half the task time (120s / 2 tags = 60s = 1min)
    result.forEach((e) => expect(e.actualMinutes).toBe(1));
  });

  it('produces separate entries for different tags', () => {
    const t1 = makeTask({ id: 't1', actual_seconds: 60 });
    const t2 = makeTask({ id: 't2', actual_seconds: 180 });
    const tagMap = new Map([
      ['t1', [makeTag('a', 'design')]],
      ['t2', [makeTag('b', 'dev')]],
    ]);
    const result = buildTimeEntriesByTag([t1, t2], tagMap);
    expect(result).toHaveLength(2);
    const design = result.find((e) => e.tagName === 'design');
    const dev = result.find((e) => e.tagName === 'dev');
    expect(design?.actualMinutes).toBe(1);
    expect(dev?.actualMinutes).toBe(3);
  });

  it('mixes tagged and untagged tasks independently', () => {
    const t1 = makeTask({ id: 't1', actual_seconds: 60 });
    const t2 = makeTask({ id: 't2', actual_seconds: 120 });
    const tagMap = new Map([['t1', [makeTag('a', 'work')]]]);
    const result = buildTimeEntriesByTag([t1, t2], tagMap);
    expect(result).toHaveLength(2);
    const work = result.find((e) => e.tagName === 'work');
    const untagged = result.find((e) => e.tagName === 'Untagged');
    expect(work?.actualMinutes).toBe(1);
    expect(untagged?.actualMinutes).toBe(2);
  });
});
