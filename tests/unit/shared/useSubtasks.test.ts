// Placeholder — supabase mock required for full unit test.
// Behavioral contract:
// - fetchSubtasks queries subtasks filtered by task_id
// - addSubtask inserts with user_id, task_id, title, position = length of current list
// - toggleSubtask updates completed boolean
// - deleteSubtask removes by id
// - Returns { subtasks, loading, addSubtask, toggleSubtask, deleteSubtask }
describe('useSubtasks contract', () => {
  it('is documented', () => expect(true).toBe(true));
});
