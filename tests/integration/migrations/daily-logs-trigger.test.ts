/**
 * Integration tests for 20260301000003_daily_logs_trigger.sql
 *
 * Tests the automatic synchronization of daily_logs table via triggers:
 * - recalc_daily_log() function correctly calculates daily metrics
 * - sync_daily_log_on_task_change() trigger fires on task INSERT/UPDATE/DELETE
 * - Accuracy calculation matches calculatePerTaskAccuracy() formula
 * - Handles edge cases: task reopening, deletion, date changes, no estimates
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@shared/types/supabase';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL || 'http://localhost:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';

describe('Daily Logs Trigger Migration (daily_logs_trigger)', () => {
  let client: SupabaseClient<Database>;
  let userId: string;

  beforeAll(async () => {
    client = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY);

    // Create and sign in test user
    const userEmail = `test-trigger-${Date.now()}@example.com`;
    const password = 'test-password-123';

    const { data: userData, error: signUpError } = await client.auth.signUp({
      email: userEmail,
      password: password,
    });
    if (signUpError) throw signUpError;
    userId = userData.user!.id;

    await client.auth.signInWithPassword({ email: userEmail, password });
  });

  afterAll(async () => {
    await client.auth.signOut();
  });

  beforeEach(async () => {
    // Clean up daily_logs before each test
    await client.from('daily_logs').delete().eq('user_id', userId);
    // Clean up tasks before each test
    await client.from('tasks').delete().eq('user_id', userId);
  });

  describe('Trigger fires on task completion', () => {
    it('creates daily_logs entry when task is completed', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Complete a task
      const { data: task } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Completed task',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 10,
          actual_seconds: 600, // Perfect estimate: 10 minutes
        })
        .select()
        .single();

      expect(task).toBeDefined();

      // Check daily_logs was created
      const { data: log, error } = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .maybeSingle();

      expect(error).toBeNull();
      expect(log).toBeDefined();
      expect(log?.tasks_completed).toBe(1);
      expect(log?.total_estimated_seconds).toBe(600);
      expect(log?.total_actual_seconds).toBe(600);
      expect(log?.accuracy).toBe(100); // Perfect accuracy
    });

    it('updates daily_logs when second task is completed on same day', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Complete first task
      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'First task',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 10,
          actual_seconds: 600,
        })
        .select()
        .single();

      // Complete second task
      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Second task',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 20,
          actual_seconds: 1800, // 30 minutes actual vs 20 estimated
        })
        .select()
        .single();

      // Check daily_logs was updated
      const { data: log } = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .maybeSingle();

      expect(log).toBeDefined();
      expect(log?.tasks_completed).toBe(2);
      expect(log?.total_estimated_seconds).toBe(1800); // 10 + 20 min
      expect(log?.total_actual_seconds).toBe(2400); // 600 + 1800 sec
    });

    it('does not create daily_logs for pending tasks', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Create pending task
      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Pending task',
          status: 'pending',
          estimated_minutes: 10,
        })
        .select()
        .single();

      // Check no daily_logs entry exists
      const { data: log } = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .maybeSingle();

      expect(log).toBeNull();
    });
  });

  describe('Accuracy calculation', () => {
    it('calculates 100% accuracy for perfect estimate', async () => {
      const today = new Date().toISOString().split('T')[0];

      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Perfect estimate',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 10,
          actual_seconds: 600,
        })
        .select()
        .single();

      const { data: log } = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .single();

      expect(log.accuracy).toBe(100);
    });

    it('calculates 50% accuracy for 50% overestimate', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Estimated 10 min, actual 15 min → |900-600|/600 = 0.5 → 50% accuracy
      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Overestimate',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 10,
          actual_seconds: 900,
        })
        .select()
        .single();

      const { data: log } = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .single();

      expect(log.accuracy).toBe(50);
    });

    it('calculates 50% accuracy for 50% underestimate', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Estimated 10 min, actual 5 min → |300-600|/600 = 0.5 → 50% accuracy
      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Underestimate',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 10,
          actual_seconds: 300,
        })
        .select()
        .single();

      const { data: log } = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .single();

      expect(log.accuracy).toBe(50);
    });

    it('clamps accuracy to 0 when way off', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Estimated 1 min, actual 10 min → |600-60|/60 = 9 → clamped to 0
      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Way off estimate',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 1,
          actual_seconds: 600,
        })
        .select()
        .single();

      const { data: log } = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .single();

      expect(log.accuracy).toBe(0);
    });

    it('averages accuracy across multiple tasks', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Task 1: 100% accuracy
      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Perfect task',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 10,
          actual_seconds: 600,
        })
        .select()
        .single();

      // Task 2: 50% accuracy
      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Half accurate task',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 10,
          actual_seconds: 900,
        })
        .select()
        .single();

      const { data: log } = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .single();

      // Average: (100 + 50) / 2 = 75
      expect(log.accuracy).toBe(75);
    });

    it('sets accuracy to NULL when no tasks have estimates', async () => {
      const today = new Date().toISOString().split('T')[0];

      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'No estimate task',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 0,
          actual_seconds: 600,
        })
        .select()
        .single();

      const { data: log } = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .single();

      expect(log.accuracy).toBeNull();
    });

    it('excludes tasks with zero estimates from accuracy calculation', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Task with estimate
      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Task with estimate',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 10,
          actual_seconds: 600,
        })
        .select()
        .single();

      // Task without estimate (should be excluded)
      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Task without estimate',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 0,
          actual_seconds: 300,
        })
        .select()
        .single();

      const { data: log } = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .single();

      expect(log.tasks_completed).toBe(2);
      expect(log.accuracy).toBe(100); // Only the first task counts
    });
  });

  describe('Task status changes', () => {
    it('updates daily_logs when task status changes to completed', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Create pending task
      const { data: task } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Pending task',
          status: 'pending',
          estimated_minutes: 10,
          actual_seconds: 0,
        })
        .select()
        .single();

      // No log yet
      let log = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .maybeSingle();
      expect(log.data).toBeNull();

      // Update to completed
      await client
        .from('tasks')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
          actual_seconds: 600,
        })
        .eq('id', task!.id);

      // Log should now exist
      log = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .maybeSingle();

      expect(log.data).toBeDefined();
      expect(log.data?.tasks_completed).toBe(1);
    });

    it('updates daily_logs when task is reopened (completed → pending)', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Create completed task
      const { data: task } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Completed task',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 10,
          actual_seconds: 600,
        })
        .select()
        .single();

      // Log exists
      let log = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .single();
      expect(log.data.tasks_completed).toBe(1);

      // Reopen task
      await client
        .from('tasks')
        .update({
          status: 'pending',
        })
        .eq('id', task!.id);

      // Log should be removed (no completed tasks)
      log = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .maybeSingle();

      expect(log.data).toBeNull();
    });

    it('recalculates when one of multiple tasks is reopened', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Create two completed tasks
      const { data: task1 } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Task 1',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 10,
          actual_seconds: 600,
        })
        .select()
        .single();

      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Task 2',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 20,
          actual_seconds: 1200,
        })
        .select()
        .single();

      // Log has 2 tasks
      let log = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .single();
      expect(log.data.tasks_completed).toBe(2);

      // Reopen task1
      await client
        .from('tasks')
        .update({ status: 'pending' })
        .eq('id', task1!.id);

      // Log now has 1 task
      log = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .single();
      expect(log.data.tasks_completed).toBe(1);
      expect(log.data.total_estimated_seconds).toBe(1200);
      expect(log.data.total_actual_seconds).toBe(1200);
    });
  });

  describe('Task deletion', () => {
    it('removes daily_logs entry when only completed task is deleted', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Create completed task
      const { data: task } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Task to delete',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 10,
          actual_seconds: 600,
        })
        .select()
        .single();

      // Log exists
      let log = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .maybeSingle();
      expect(log.data).toBeDefined();

      // Delete task
      await client.from('tasks').delete().eq('id', task!.id);

      // Log should be removed
      log = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .maybeSingle();
      expect(log.data).toBeNull();
    });

    it('recalculates daily_logs when one of multiple tasks is deleted', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Create two completed tasks
      const { data: task1 } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Task 1',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 10,
          actual_seconds: 600,
        })
        .select()
        .single();

      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Task 2',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 20,
          actual_seconds: 1200,
        })
        .select()
        .single();

      // Log has 2 tasks
      let log = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .single();
      expect(log.data.tasks_completed).toBe(2);

      // Delete task1
      await client.from('tasks').delete().eq('id', task1!.id);

      // Log now has 1 task
      log = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .single();
      expect(log.data.tasks_completed).toBe(1);
      expect(log.data.total_estimated_seconds).toBe(1200);
      expect(log.data.total_actual_seconds).toBe(1200);
    });
  });

  describe('Completed date changes', () => {
    it('updates both old and new date logs when completed_at changes', async () => {
      const today = new Date();
      const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
      const todayStr = today.toISOString().split('T')[0];
      const yesterdayStr = yesterday.toISOString().split('T')[0];

      // Create task completed yesterday
      const { data: task } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Task completed yesterday',
          status: 'completed',
          completed_at: yesterday.toISOString(),
          estimated_minutes: 10,
          actual_seconds: 600,
        })
        .select()
        .single();

      // Log exists for yesterday
      let yesterdayLog = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', yesterdayStr)
        .maybeSingle();
      expect(yesterdayLog.data?.tasks_completed).toBe(1);

      // Update completed_at to today
      await client
        .from('tasks')
        .update({ completed_at: today.toISOString() })
        .eq('id', task!.id);

      // Yesterday's log should be removed
      yesterdayLog = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', yesterdayStr)
        .maybeSingle();
      expect(yesterdayLog.data).toBeNull();

      // Today's log should exist
      const todayLog = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', todayStr)
        .maybeSingle();
      expect(todayLog.data?.tasks_completed).toBe(1);
    });
  });

  describe('Edge cases', () => {
    it('handles tasks with null completed_at gracefully', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Create task with completed status but null completed_at (invalid but possible)
      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Completed but no timestamp',
          status: 'completed',
          completed_at: null as any,
          estimated_minutes: 10,
          actual_seconds: 600,
        })
        .select()
        .single();

      // Should not create a log entry
      const log = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .maybeSingle();

      expect(log.data).toBeNull();
    });

    it('rounds accuracy to 2 decimal places', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Create tasks that result in non-integer average
      // Task 1: estimated 10 min (600s), actual 620s → |620-600|/600 = 0.0333 → 96.67%
      await client
        .from('tasks')
        .insert({
          user_id: userId,
          title: 'Task 1',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 10,
          actual_seconds: 620,
        })
        .select()
        .single();

      const { data: log } = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .single();

      // Should be rounded to 2 decimal places
      expect(log.accuracy).toBeCloseTo(96.67, 2);
    });

    it('handles large numbers of tasks on same day', async () => {
      const today = new Date().toISOString().split('T')[0];

      // Create 100 completed tasks
      const tasks = Array.from({ length: 100 }, (_, i) => ({
        user_id: userId,
        title: `Bulk task ${i}`,
        status: 'completed' as const,
        completed_at: new Date().toISOString(),
        estimated_minutes: 5,
        actual_seconds: 300,
      }));

      await client.from('tasks').insert(tasks);

      const { data: log } = await client
        .from('daily_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('date', today)
        .single();

      expect(log.tasks_completed).toBe(100);
      expect(log.total_estimated_seconds).toBe(30000); // 100 * 5 * 60
      expect(log.total_actual_seconds).toBe(30000); // 100 * 300
      expect(log.accuracy).toBe(100);
    });
  });
});