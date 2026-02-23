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

  const [profilesRes, tasksRes, webCountRes, mobileCountRes] = await Promise.all([
    adminClient.from('user_profiles').select('id', { count: 'exact', head: true }),
    adminClient.from('tasks').select('id', { count: 'exact', head: true }),
    adminClient
      .from('user_profiles')
      .select('id', { count: 'exact', head: true })
      .eq('platform', 'web'),
    adminClient
      .from('user_profiles')
      .select('id', { count: 'exact', head: true })
      .eq('platform', 'mobile'),
  ]);

  const userCount = profilesRes.count ?? 0;
  const taskCount = tasksRes.count ?? 0;
  const webUserCount = webCountRes.count ?? 0;
  const mobileUserCount = mobileCountRes.count ?? 0;

  return NextResponse.json({
    userCount,
    taskCount,
    webUserCount,
    mobileUserCount,
  });
}
