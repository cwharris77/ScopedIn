interface TaskLike {
  id?: string;
  name?: string | null;
  description?: string | null;
  [key: string]: unknown;
}

/**
 * Filter tasks by search query. Matches case-insensitively against name and description.
 * Empty or whitespace-only query returns all tasks.
 */
export function filterTasksBySearchQuery<T extends TaskLike>(
  tasks: T[],
  query: string
): T[] {
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) return tasks;

  return tasks.filter((task) => {
    const name = (task.name ?? '').toLowerCase();
    const description = (task.description ?? '').toLowerCase();
    return name.includes(trimmed) || description.includes(trimmed);
  });
}
