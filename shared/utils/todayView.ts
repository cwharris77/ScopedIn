/**
 * Today View utilities — determines if a task should appear in the "Today" view.
 * A task is shown if it's running OR has a due date that is today or overdue.
 *
 * Note: The Calendar | List view uses getEventsForRange from the calendar service.
 * This util remains for potential "today count" badges or other filtering.
 */

export function isTaskInTodayView(task: {
  due_date?: string | null;
  status?: string | null;
}): boolean {
  if (task.status === 'running') return true;
  if (!task.due_date) return false;

  const dueDate = new Date(task.due_date);
  const today = new Date();

  const dueYear = dueDate.getFullYear();
  const dueMonth = dueDate.getMonth();
  const dueDay = dueDate.getDate();

  const todayYear = today.getFullYear();
  const todayMonth = today.getMonth();
  const todayDay = today.getDate();

  if (dueYear < todayYear) return true;
  if (dueYear > todayYear) return false;
  if (dueMonth < todayMonth) return true;
  if (dueMonth > todayMonth) return false;
  return dueDay <= todayDay;
}
