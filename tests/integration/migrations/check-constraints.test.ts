/**
 * Integration tests for 20260301000002_add_check_constraints.sql
 *
 * Tests that CHECK constraints on the tasks table enforce valid values:
 * - status: 'pending', 'running', 'paused', 'completed'
 * - category: 'work', 'coding', 'design', 'meeting', 'personal'
 * - priority: 1, 5, 10
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Database } from '@shared/types';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';

const SUPABASE_URL = process.env.SUPABASE_URL || 'http://localhost:54321';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';

describe('CHECK Constraints Migration (add_check_constraints)', () => {
  let client: SupabaseClient<Database>;
  let userId: string;

  beforeAll(async () => {
    client = createClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY);

    // Create and sign in test user
    const userEmail = `test-constraints-${Date.now()}@example.com`;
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

  describe('tasks.status CHECK constraint', () => {
    it('accepts valid status: pending', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with pending status',
          status: 'pending',
          estimated_minutes: 30,
        })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data?.status).toBe('pending');
    });

    it('accepts valid status: running', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with running status',
          status: 'running',
          estimated_minutes: 30,
        })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data?.status).toBe('running');
    });

    it('accepts valid status: paused', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with paused status',
          status: 'paused',
          estimated_minutes: 30,
        })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data?.status).toBe('paused');
    });

    it('accepts valid status: completed', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with completed status',
          status: 'completed',
          completed_at: new Date().toISOString(),
          estimated_minutes: 30,
        })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data?.status).toBe('completed');
    });

    it('rejects invalid status value', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with invalid status',
          status: 'invalid_status' as any,
          estimated_minutes: 30,
        })
        .select();

      expect(error).toBeDefined();
      expect(error?.message).toContain('tasks_status_check');
      expect(data).toBeNull();
    });

    it('rejects empty string status', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with empty status',
          status: '' as any,
          estimated_minutes: 30,
        })
        .select();

      expect(error).toBeDefined();
      expect(data).toBeNull();
    });

    it('rejects status with incorrect casing', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with uppercase status',
          status: 'PENDING' as any,
          estimated_minutes: 30,
        })
        .select();

      expect(error).toBeDefined();
      expect(data).toBeNull();
    });
  });

  describe('tasks.category CHECK constraint', () => {
    it('accepts valid category: work', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with work category',
          status: 'pending',
          category: 'work',
          estimated_minutes: 30,
        })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data?.category).toBe('work');
    });

    it('accepts valid category: coding', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with coding category',
          status: 'pending',
          category: 'coding',
          estimated_minutes: 30,
        })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data?.category).toBe('coding');
    });

    it('accepts valid category: design', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with design category',
          status: 'pending',
          category: 'design',
          estimated_minutes: 30,
        })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data?.category).toBe('design');
    });

    it('accepts valid category: meeting', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with meeting category',
          status: 'pending',
          category: 'meeting',
          estimated_minutes: 30,
        })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data?.category).toBe('meeting');
    });

    it('accepts valid category: personal', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with personal category',
          status: 'pending',
          category: 'personal',
          estimated_minutes: 30,
        })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data?.category).toBe('personal');
    });

    it('rejects invalid category value', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with invalid category',
          status: 'pending',
          category: 'invalid_category' as any,
          estimated_minutes: 30,
        })
        .select();

      expect(error).toBeDefined();
      expect(error?.message).toContain('tasks_category_check');
      expect(data).toBeNull();
    });

    it('rejects category with incorrect casing', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with uppercase category',
          status: 'pending',
          category: 'WORK' as any,
          estimated_minutes: 30,
        })
        .select();

      expect(error).toBeDefined();
      expect(data).toBeNull();
    });
  });

  describe('tasks.priority CHECK constraint', () => {
    it('accepts valid priority: 1 (low)', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with priority 1',
          status: 'pending',
          priority: 1,
          estimated_minutes: 30,
        })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data?.priority).toBe(1);
    });

    it('accepts valid priority: 5 (medium)', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with priority 5',
          status: 'pending',
          priority: 5,
          estimated_minutes: 30,
        })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data?.priority).toBe(5);
    });

    it('accepts valid priority: 10 (high)', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with priority 10',
          status: 'pending',
          priority: 10,
          estimated_minutes: 30,
        })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data?.priority).toBe(10);
    });

    it('rejects priority value 0', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with priority 0',
          status: 'pending',
          priority: 0,
          estimated_minutes: 30,
        })
        .select();

      expect(error).toBeDefined();
      expect(error?.message).toContain('tasks_priority_check');
      expect(data).toBeNull();
    });

    it('rejects priority value 2', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with priority 2',
          status: 'pending',
          priority: 2,
          estimated_minutes: 30,
        })
        .select();

      expect(error).toBeDefined();
      expect(error?.message).toContain('tasks_priority_check');
      expect(data).toBeNull();
    });

    it('rejects priority value 15', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with priority 15',
          status: 'pending',
          priority: 15,
          estimated_minutes: 30,
        })
        .select();

      expect(error).toBeDefined();
      expect(error?.message).toContain('tasks_priority_check');
      expect(data).toBeNull();
    });

    it('rejects negative priority', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task with negative priority',
          status: 'pending',
          priority: -1,
          estimated_minutes: 30,
        })
        .select();

      expect(error).toBeDefined();
      expect(data).toBeNull();
    });
  });

  describe('Combined constraints', () => {
    it('enforces all constraints simultaneously', async () => {
      const { data, error } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Valid task with all constraints',
          status: 'running',
          category: 'coding',
          priority: 10,
          estimated_minutes: 30,
        })
        .select()
        .single();

      expect(error).toBeNull();
      expect(data?.status).toBe('running');
      expect(data?.category).toBe('coding');
      expect(data?.priority).toBe(10);
    });

    it('can update status to any valid value', async () => {
      // Create a pending task
      const { data: task } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task for status updates',
          status: 'pending',
          estimated_minutes: 30,
        })
        .select()
        .single();

      // Update to running
      const { data: running, error: runningError } = await client
        .from('tasks')
        .update({ status: 'running' })
        .eq('id', task!.id)
        .select()
        .single();

      expect(runningError).toBeNull();
      expect(running?.status).toBe('running');

      // Update to paused
      const { data: paused, error: pausedError } = await client
        .from('tasks')
        .update({ status: 'paused' })
        .eq('id', task!.id)
        .select()
        .single();

      expect(pausedError).toBeNull();
      expect(paused?.status).toBe('paused');

      // Update to completed
      const { data: completed, error: completedError } = await client
        .from('tasks')
        .update({
          status: 'completed',
          completed_at: new Date().toISOString(),
        })
        .eq('id', task!.id)
        .select()
        .single();

      expect(completedError).toBeNull();
      expect(completed?.status).toBe('completed');
    });

    it('rejects update to invalid status', async () => {
      // Create a pending task
      const { data: task } = await client
        .from('tasks')
        .insert({
          user_id: userId,
          name: 'Task for invalid update',
          status: 'pending',
          estimated_minutes: 30,
        })
        .select()
        .single();

      // Try to update to invalid status
      const { data, error } = await client
        .from('tasks')
        .update({ status: 'archived' as any })
        .eq('id', task!.id)
        .select();

      expect(error).toBeDefined();
      expect(error?.message).toContain('tasks_status_check');
      expect(data).toBeNull();
    });
  });
});