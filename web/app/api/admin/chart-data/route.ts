import { createClient } from '@/lib/supabase/server';
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import type { Database } from '@shared/types/supabase';

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email || !ADMIN_EMAILS.includes(user.email.toLowerCase())) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return NextResponse.json({ error: 'Service role not configured' }, { status: 500 });
  }
  const adminClient = createAdminClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    serviceRoleKey
  );

  const windowStart = new Date();
  windowStart.setDate(windowStart.getDate() - 29);
  const since = windowStart.toISOString();

  // User signups per day
  const { data: signupRows, error: signupError } = await adminClient
    .from('user_profiles')
    .select('created_at')
    .gte('created_at', since);
  if (signupError) {
    console.error('chart-data signups error:', signupError);
    return NextResponse.json({ error: 'Failed to fetch signup data' }, { status: 500 });
  }

  // Task completions per day
  const { data: completionRows, error: completionError } = await adminClient
    .from('tasks')
    .select('completed_at')
    .eq('status', 'completed')
    .gte('completed_at', since)
    .not('completed_at', 'is', null);
  if (completionError) {
    console.error('chart-data completions error:', completionError);
    return NextResponse.json({ error: 'Failed to fetch completion data' }, { status: 500 });
  }

  function bucketByDay(rows: Array<Record<string, string | null>>, dateField: string) {
    const map: Record<string, number> = {};
    for (const row of rows ?? []) {
      const val = row[dateField];
      if (!val) continue;
      const day = val.slice(0, 10);
      map[day] = (map[day] ?? 0) + 1;
    }
    const result: Array<{ date: string; count: number }> = [];
    for (let i = 29; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const day = d.toISOString().slice(0, 10);
      result.push({ date: day, count: map[day] ?? 0 });
    }
    return result;
  }

  return NextResponse.json({
    userSignups: bucketByDay(
      (signupRows ?? []) as Array<Record<string, string | null>>,
      'created_at'
    ),
    taskCompletions: bucketByDay(
      (completionRows ?? []) as Array<Record<string, string | null>>,
      'completed_at'
    ),
  });
}
