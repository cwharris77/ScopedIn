import type { SortOption } from '@shared/constants/tasks';

interface TaskLike {
  created_at: string;
  estimated_minutes?: number | null;
}

/**
 * Sort tasks by the given option. Returns a new array (does not mutate).
 */
export function sortTasksByOption<T extends TaskLike>(
  tasks: T[],
  sortOption: SortOption
): T[] {
  return [...tasks].sort((a, b) => {
    switch (sortOption) {
      case 'newest':
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      case 'oldest':
        return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      case 'duration':
        return (b.estimated_minutes || 0) - (a.estimated_minutes || 0);
      default:
        return 0;
    }
  });
}
