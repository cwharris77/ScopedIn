// shared/utils/milestones.ts
export function formatMilestoneType(type: string): string {
  const m = type.match(/first_(\d+)_accuracy/);
  if (m) return `First time you hit ${m[1]}% accuracy!`;
  const m2 = type.match(/first_(\d+)_tasks_week/);
  if (m2) return `First time you completed ${m2[1]} tasks in a week!`;
  const m3 = type.match(/^first_([\dp]+)h_week$/);
  if (m3) return `First time you logged ${m3[1]!.replace(/p/g, '.')}h in a week!`;
  return type.replace(/_/g, ' ');
}
