import type { Task } from '@shared/types/task';

export type LocalTask = Task & { synced: number };
export type RemoteTask = Task;

export type MergeResult = {
  toUpsertLocally: LocalTask[];
};

export function mergeTasks(localTasks: LocalTask[], remoteTasks: RemoteTask[]): MergeResult {
  const localMap = new Map(localTasks.map((t) => [t.id, t]));
  const toUpsertLocally: LocalTask[] = [];

  for (const remote of remoteTasks) {
    const local = localMap.get(remote.id);
    if (!local || local.updated_at < remote.updated_at) {
      toUpsertLocally.push({ ...remote, synced: 1 });
    }
  }

  return { toUpsertLocally };
}
