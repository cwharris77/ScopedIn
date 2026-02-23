import { createClient } from '@supabase/supabase-js';
import { createClient as createServerClient } from '@/lib/supabase/server';
import { NextResponse } from 'next/server';
import type { Database } from '@shared/types/supabase';

const ADMIN_EMAILS = (process.env.ADMIN_EMAILS ?? '')
  .split(',')
  .map((e) => e.trim().toLowerCase())
  .filter(Boolean);

export async function GET() {
  const supabase = await createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  const isAdmin = ADMIN_EMAILS.includes(user.email.toLowerCase());
  if (!isAdmin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceRoleKey) {
    return NextResponse.json({ error: 'Service role not configured' }, { status: 500 });
  }

  const adminClient = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, serviceRoleKey);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: metrics, error } = await (adminClient as any).rpc('get_admin_metrics');

  if (error) {
    console.error('Admin metrics error:', error);
    // Fallback to basic counts if RPC not yet deployed
    const [profilesRes, tasksRes] = await Promise.all([
      adminClient.from('user_profiles').select('id', { count: 'exact', head: true }),
      adminClient.from('tasks').select('id', { count: 'exact', head: true }),
    ]);
    return NextResponse.json({
      userCount: profilesRes.count ?? 0,
      taskCount: tasksRes.count ?? 0,
      completedTaskCount: 0,
      newUsers7d: 0,
      newUsers30d: 0,
      tierFree: 0,
      tierPro: 0,
      completedTasks7d: 0,
      completedTasks30d: 0,
      activeUsers7d: 0,
      activeUsers30d: 0,
      avgAccuracy: null,
      projectCount: 0,
      tagCount: 0,
    });
  }

  return NextResponse.json(metrics ?? {});
}
